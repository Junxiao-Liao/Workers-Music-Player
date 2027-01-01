import type { AudioCodec } from 'mediabunny';
import {
	ConversionError,
	failingAs,
	type ByteCount,
	type ConversionOutcome,
	type ConversionPhase,
	type ConversionProgress,
	type KeepReason,
	type PreparedSong,
	type SongIdentity
} from './domain';
import { prepareCover } from './metadata/cover';
import { sha256Of } from './metadata/fingerprint';
import { pictureBlob, readEmbeddedMetadata } from './metadata/tags';
import { encodeSource } from './opus/encode-source';
import { opusMuxer } from './opus/mp4-muxer';
import { remuxOpus } from './opus/remux';
import type { ConversionRequest } from './protocol';
import { uploadFile } from './source/containers';
import { decodeBlocks } from './source/decode';
import type { SourceAudio, SourceContainer } from './source/domain';
import { openSource } from './source/open-source';
import { stripTags } from './stripping';
import { assertSameLength, assertSourceComplete, verifyConverted, verifyKept } from './verification';

type AudioOutcome = Pick<PreparedSong, 'file' | 'duration' | 'outcome' | 'verification'>;

type PhaseReporter = (phase: ConversionPhase) => (phaseFraction: number) => void;

const smallEnoughBitrate = 165_000;
const playableCodecs = new Set<AudioCodec>(['mp3', 'aac', 'flac', 'opus']);
const playableContainers = new Set<SourceContainer>(['mp3', 'adts', 'flac', 'mp4']);

const phaseRanges: Record<ConversionPhase, readonly [start: number, end: number]> = {
	reading: [0, 0.1],
	converting: [0.1, 0.9],
	verifying: [0.9, 1]
};

const phaseReporter = (report: (progress: ConversionProgress) => void): PhaseReporter => {
	let reported = -1;
	return (phase) => (phaseFraction) => {
		const [start, end] = phaseRanges[phase];
		const fraction = start + (end - start) * Math.min(1, Math.max(0, phaseFraction));
		if (fraction - reported < 0.005 && fraction < 1) return;
		if (fraction <= reported) return;
		reported = fraction;
		report({ phase, fraction });
	};
};

type Deliverable = {
	blob: Blob;
	container: SourceContainer;
	outcome: (reason: KeepReason) => ConversionOutcome;
};

const keep = async (
	{ file }: ConversionRequest,
	source: SourceAudio,
	{ blob, container, outcome }: Deliverable,
	reason: KeepReason,
	phase: PhaseReporter
): Promise<AudioOutcome> => {
	const verified = await verifyKept(blob, phase('verifying'));
	assertSameLength(source, verified.duration);
	return { file: uploadFile(file, blob, container), outcome: outcome(reason), ...verified };
};

const isPlayable = ({ codec, container }: SourceAudio): boolean =>
	container === 'wav' ? codec.startsWith('pcm') : playableContainers.has(container) && playableCodecs.has(codec);

const deliverableFrom = async ({ file }: ConversionRequest, source: SourceAudio): Promise<Deliverable | null> => {
	if (isPlayable(source)) {
		const { blob, tagStripping } = await failingAs('corrupt-audio', () => stripTags(file, source.container));
		return { blob, container: source.container, outcome: (reason) => ({ kind: 'kept', reason, tagStripping }) };
	}
	const remuxed = source.codec === 'opus' ? await remuxOpus(source) : null;
	return remuxed && { blob: remuxed, container: opusMuxer.container, outcome: (reason) => ({ kind: 'remuxed', reason }) };
};

const convert = async (
	{ file, codecs }: ConversionRequest,
	source: SourceAudio,
	sizeToBeat: ByteCount,
	phase: PhaseReporter
): Promise<AudioOutcome | null> => {
	const onFraction = phase('converting');
	const encoded = await encodeSource(decodeBlocks(source, source.duration), codecs, (position) =>
		onFraction(position / source.duration)
	);
	if (!encoded) throw new ConversionError('corrupt-audio', 'No audio could be decoded');
	assertSourceComplete(source, encoded.sourceDuration);
	const output = await opusMuxer.mux(encoded.stream);
	if (output.size >= sizeToBeat) return null;
	const { frameCount } = encoded.stream;
	const duration = await verifyConverted(
		output,
		{ frameCount, rootMeanSquare: encoded.rootMeanSquare },
		codecs,
		phase('verifying')
	);
	return {
		file: uploadFile(file, output, opusMuxer.container),
		duration,
		outcome: { kind: 'converted', encoder: encoded.encoder },
		verification: 'decoded'
	};
};

const convertAlways = async (request: ConversionRequest, source: SourceAudio, phase: PhaseReporter): Promise<AudioOutcome> => {
	const converted = await convert(request, source, Infinity, phase);
	if (!converted) throw new ConversionError('unexpected', 'The conversion produced nothing');
	return converted;
};

const prepareAudio = async (request: ConversionRequest, phase: PhaseReporter): Promise<AudioOutcome> => {
	const source = await openSource(request.file);
	try {
		const deliverable = await deliverableFrom(request, source);
		if (!source.canDecode && !deliverable) {
			throw new ConversionError('unsupported-format', `This browser cannot decode ${source.codec}`);
		}
		if (!deliverable) return await convertAlways(request, source, phase);
		const bitrate = (deliverable.blob.size * 8) / source.duration;
		if (bitrate <= smallEnoughBitrate) return await keep(request, source, deliverable, 'already-small', phase);
		if (!source.canDecode) return await keep(request, source, deliverable, 'no-native-decoder', phase);
		return (
			(await convert(request, source, deliverable.blob.size, phase)) ??
			(await keep(request, source, deliverable, 'conversion-not-smaller', phase))
		);
	} finally {
		source.dispose();
	}
};

export const identifySource = async (file: File, onFraction: (fraction: number) => void = () => undefined): Promise<SongIdentity> => {
	const originalSha256 = await sha256Of(file, onFraction);
	const { tags, picture } = await readEmbeddedMetadata(file);
	return { originalSha256, tags, cover: picture && (await prepareCover(pictureBlob(picture))) };
};

export const prepareSong = async (
	request: ConversionRequest,
	report: (progress: ConversionProgress) => void
): Promise<PreparedSong> => {
	const { file } = request;
	const phase = phaseReporter(report);
	const identity = await identifySource(file, phase('reading'));
	const audio = await prepareAudio(request, phase);
	phase('verifying')(1);
	return {
		...identity,
		...audio,
		sha256: await sha256Of(audio.file),
		contentType: audio.file.type,
		originalSize: file.size,
		size: audio.file.size
	};
};
