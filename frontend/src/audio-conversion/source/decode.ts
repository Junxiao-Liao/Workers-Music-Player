import { AudioSampleSink, type AudioSample } from 'mediabunny';
import { failingAs, type Seconds } from '../domain';
import type { PlanarBlock, SourceAudio } from './domain';

const channelsOf = (sample: AudioSample, start: number, end: number): Float32Array[] =>
	Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
		const channel = new Float32Array(end - start);
		sample.copyTo(channel, { planeIndex, format: 'f32-planar', frameOffset: start, frameCount: end - start });
		return channel;
	});

export async function* decodeBlocks(
	{ track }: Pick<SourceAudio, 'track'>,
	end: Seconds
): AsyncGenerator<PlanarBlock, void, void> {
	const samples = new AudioSampleSink(track).samples(-Infinity);
	let position: number | null = null;
	try {
		for (;;) {
			const next = await failingAs('corrupt-audio', () => samples.next());
			if (next.done) return;
			const { value: sample } = next;
			try {
				const { sampleRate, numberOfFrames } = sample;
				const blockStart: number = position ?? Math.min(0, Math.round(sample.timestamp * sampleRate));
				position = blockStart + numberOfFrames;
				const first = Math.min(numberOfFrames, Math.max(0, -blockStart));
				const last = Math.min(numberOfFrames, Math.round(end * sampleRate) - blockStart);
				if (last > first) yield { channels: channelsOf(sample, first, last), sampleRate };
			} finally {
				sample.close();
			}
		}
	} finally {
		await samples.return();
	}
}
