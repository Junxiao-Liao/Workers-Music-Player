import { EncodedPacketSink } from 'mediabunny';
import type { SourceAudio } from '../source/domain';
import { opusSampleRate, packetFrames, preSkipFrom, type OpusStream } from './domain';
import { opusMuxer } from './mp4-muxer';

const gapLimit = 0.1;

const headOf = (description: AllowSharedBufferSource): Uint8Array<ArrayBuffer> => {
	const bytes = ArrayBuffer.isView(description)
		? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
		: new Uint8Array(description);
	return new Uint8Array(bytes);
};

const readStream = async ({ track, duration }: SourceAudio): Promise<OpusStream | null> => {
	const config = await track.getDecoderConfig();
	const preSkip = config?.description ? preSkipFrom(config.description) : null;
	const channels = config?.numberOfChannels;
	if (!config?.description || preSkip === null || (channels !== 1 && channels !== 2)) return null;
	const declaredFrames = Math.round(duration * opusSampleRate);
	const packets: Uint8Array[] = [];
	let position = -preSkip;
	let shift: number | null = null;
	for await (const { data, timestamp } of new EncodedPacketSink(track).packets()) {
		if (position >= declaredFrames) break;
		const drift: number = timestamp - position / opusSampleRate;
		shift ??= drift;
		if (Math.abs(drift - shift) > gapLimit) return null;
		packets.push(data);
		position += packetFrames(data);
	}
	const frameCount = Math.min(declaredFrames, position);
	return declaredFrames - frameCount <= gapLimit * opusSampleRate ? { packets, preSkip, channels, frameCount, head: headOf(config.description) } : null;
};

export const remuxOpus = async (source: SourceAudio): Promise<Blob | null> => {
	try {
		const stream = await readStream(source);
		return stream && (await opusMuxer.mux(stream));
	} catch {
		return null;
	}
};
