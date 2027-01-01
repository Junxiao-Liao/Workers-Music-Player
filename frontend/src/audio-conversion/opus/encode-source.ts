import type { CodecPreference, Seconds } from '../domain';
import { measureSignal } from '../signal-level';
import type { PlanarBlock } from '../source/domain';
import { mixToOutput, outputChannels } from './channel-mix';
import { opusFrameSize, opusSampleRate, type OpusChannels, type OpusEncoder, type OpusStream } from './domain';
import { createFramer } from './framer';
import { createResampler } from './resampler';
import { selectEncoder } from './select-encoder';

export type EncodedSource = {
	stream: OpusStream;
	encoder: OpusEncoder['kind'];
	rootMeanSquare: number;
	sourceDuration: Seconds;
};

const trailingFrames = 6;

type Stage = {
	channels: OpusChannels;
	sampleRate: number;
	encoder: OpusEncoder;
	accept: (channels: Float32Array[]) => Promise<void>;
	finish: () => Promise<Pick<EncodedSource, 'stream' | 'rootMeanSquare'>>;
};

const createStage = async (preference: CodecPreference, first: PlanarBlock): Promise<Stage> => {
	const channels = outputChannels(first.channels.length);
	const encoder = await selectEncoder(preference, channels);
	const resampler = createResampler(first.sampleRate, opusSampleRate, channels);
	const framer = createFramer(channels);
	const signal = measureSignal();
	const encodeAll = async (frames: Float32Array<ArrayBuffer>[]): Promise<void> => {
		for (const frame of frames) await encoder.encode(frame);
	};
	const submit = async (resampled: Float32Array[]): Promise<void> => {
		signal.add(resampled);
		await encodeAll(framer.push(resampled));
	};
	return {
		channels,
		sampleRate: first.sampleRate,
		encoder,
		accept: (block) => submit(resampler.push(mixToOutput(block))),
		finish: async () => {
			await submit(resampler.flush());
			await encodeAll(framer.flush());
			await encodeAll(
				Array.from({ length: trailingFrames }, () => new Float32Array(opusFrameSize * channels))
			);
			const { packets, preSkip } = await encoder.finish();
			const frameCount = signal.frameCount();
			const needed = Math.ceil((frameCount + preSkip) / opusFrameSize);
			if (packets.length < needed) throw new Error('The encoder dropped audio');
			return {
				stream: { packets: packets.slice(0, needed), preSkip, channels, frameCount },
				rootMeanSquare: signal.rootMeanSquare()
			};
		}
	};
};

export const encodeSource = async (
	blocks: AsyncIterable<PlanarBlock>,
	preference: CodecPreference,
	onPosition: (position: Seconds) => void
): Promise<EncodedSource | null> => {
	let stage: Stage | null = null;
	let sourceDuration = 0;
	try {
		for await (const block of blocks) {
			stage ??= await createStage(preference, block);
			await stage.accept(block.channels);
			sourceDuration += (block.channels[0]?.length ?? 0) / stage.sampleRate;
			onPosition(sourceDuration);
		}
		return stage && { ...(await stage.finish()), encoder: stage.encoder.kind, sourceDuration };
	} finally {
		stage?.encoder.dispose();
	}
};
