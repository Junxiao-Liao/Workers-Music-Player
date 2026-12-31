import {
	opusBitrate,
	opusFrameSize,
	opusSampleRate,
	preSkipFrom,
	type OpusChannels,
	type OpusEncoder
} from './domain';

const maximumQueue = 64;
const microsecondsPerFrame = (opusFrameSize / opusSampleRate) * 1e6;

const configFor = (channels: OpusChannels) =>
	({
		codec: 'opus',
		sampleRate: opusSampleRate,
		numberOfChannels: channels,
		bitrate: opusBitrate,
		bitrateMode: 'variable',
		opus: { format: 'opus', application: 'audio', signal: 'music', complexity: 10, frameDuration: microsecondsPerFrame }
	}) as const;

export const supportsNativeOpus = async (channels: OpusChannels): Promise<boolean> =>
	typeof AudioEncoder === 'function' &&
	typeof AudioDecoder === 'function' &&
	(await AudioEncoder.isConfigSupported(configFor(channels))).supported === true;

export const createNativeEncoder = (channels: OpusChannels): OpusEncoder => {
	const packets: Uint8Array[] = [];
	let preSkip: number | null = null;
	let failure: DOMException | null = null;
	let submitted = 0;
	const encoder = new AudioEncoder({
		output: (chunk, metadata) => {
			const packet = new Uint8Array(chunk.byteLength);
			chunk.copyTo(packet);
			packets.push(packet);
			const description = metadata?.decoderConfig?.description;
			if (description) preSkip ??= preSkipFrom(description);
		},
		error: (error) => {
			failure = error;
		}
	});
	encoder.configure(configFor(channels));
	const assertHealthy = (): void => {
		if (failure) throw failure;
	};
	const drained = async (): Promise<void> => {
		while (!failure && encoder.encodeQueueSize > maximumQueue) {
			await new Promise((resolve) => setTimeout(resolve, 1));
		}
		assertHealthy();
	};
	return {
		kind: 'native',
		encode: async (frame) => {
			assertHealthy();
			const audio = new AudioData({
				format: 'f32',
				sampleRate: opusSampleRate,
				numberOfChannels: channels,
				numberOfFrames: opusFrameSize,
				timestamp: submitted * microsecondsPerFrame,
				data: frame
			});
			submitted += 1;
			encoder.encode(audio);
			audio.close();
			await drained();
		},
		finish: async () => {
			await encoder.flush();
			assertHealthy();
			if (preSkip === null) throw new Error('The encoder did not report its delay');
			return { packets, preSkip };
		},
		dispose: () => {
			if (encoder.state !== 'closed') encoder.close();
		}
	};
};
