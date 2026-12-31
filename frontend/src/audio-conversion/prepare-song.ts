import {
	ConversionError,
	failingAs,
	type ConversionPhase,
	type ConversionProgress,
	type KeepReason,
	type PreparedSong
} from './domain';
import { prepareCover } from './metadata/cover';
import { sha256Of } from './metadata/fingerprint';
import { readEmbeddedMetadata } from './metadata/tags';
import { encodeSource } from './opus/encode-source';
import { opusMuxer } from './opus/mp4-muxer';
import type { ConversionRequest } from './protocol';
import { uploadFile } from './source/containers';
import { decodeBlocks } from './source/decode';
import type { SourceAudio } from './source/domain';
import { openSource } from './source/open-source';
import { stripTags, type StrippedFile } from './stripping';
import { assertSourceComplete, verifyConverted, verifyKept } from './verification';

type AudioOutcome = Pick<PreparedSong, 'file' | 'duration' | 'outcome' | 'verification'>;

type PhaseReporter = (phase: ConversionPhase) => (phaseFraction: number) => void;

const smallEnoughBitrate = 165_000;
const playableEverywhere = new Set(['mp3', 'aac', 'flac']);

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

const keep = async (
	{ file }: ConversionRequest,
	{ container }: SourceAudio,
	stripped: StrippedFile,
	reason: KeepReason,
	phase: PhaseReporter
): Promise<AudioOutcome> => ({
	file: uploadFile(file, stripped.blob, container),
	outcome: { kind: 'kept', reason, tagStripping: stripped.tagStripping },
	...(await verifyKept(stripped.blob, phase('verifying')))
});

const convert = async (
	{ file, codecs }: ConversionRequest,
	source: SourceAudio,
	stripped: StrippedFile,
	phase: PhaseReporter
): Promise<AudioOutcome | null> => {
	const onFraction = phase('converting');
	const encoded = await encodeSource(decodeBlocks(source, source.duration), codecs, (position) =>
		onFraction(position / source.duration)
	);
	if (!encoded) throw new ConversionError('corrupt-audio', 'No audio could be decoded');
	assertSourceComplete(source, encoded.sourceDuration);
	const output = await opusMuxer.mux(encoded.stream);
	if (output.size >= stripped.blob.size) return null;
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

const prepareAudio = async (request: ConversionRequest, phase: PhaseReporter): Promise<AudioOutcome> => {
	const source = await openSource(request.file);
	try {
		if (!source.canDecode && !playableEverywhere.has(source.codec)) {
			throw new ConversionError('unsupported-format', `This browser cannot decode ${source.codec}`);
		}
		const stripped = await failingAs('corrupt-audio', () => stripTags(request.file, source.container));
		const bitrate = (stripped.blob.size * 8) / source.duration;
		if (bitrate <= smallEnoughBitrate) return await keep(request, source, stripped, 'already-small', phase);
		if (!source.canDecode) return await keep(request, source, stripped, 'no-native-decoder', phase);
		return (
			(await convert(request, source, stripped, phase)) ??
			(await keep(request, source, stripped, 'conversion-not-smaller', phase))
		);
	} finally {
		source.dispose();
	}
};

export const prepareSong = async (
	request: ConversionRequest,
	report: (progress: ConversionProgress) => void
): Promise<PreparedSong> => {
	const { file } = request;
	const phase = phaseReporter(report);
	const originalSha256 = await sha256Of(file, phase('reading'));
	const { tags, picture } = await readEmbeddedMetadata(file);
	const cover = await prepareCover(picture);
	const audio = await prepareAudio(request, phase);
	phase('verifying')(1);
	return {
		...audio,
		contentType: audio.file.type,
		originalSize: file.size,
		size: audio.file.size,
		originalSha256,
		tags,
		cover
	};
};
