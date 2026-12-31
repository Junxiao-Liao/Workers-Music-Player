import { createDecoder } from 'libopus-wasm';
import { EncodedPacketSink, type InputAudioTrack } from 'mediabunny';
import type { Seconds } from '../domain';
import type { PlanarBlock } from '../source/domain';
import { opusSampleRate, preSkipFrom, type OpusChannels } from './domain';

const deinterleave = (pcm: Float32Array, channels: OpusChannels, start: number, end: number): Float32Array[] =>
	Array.from({ length: channels }, (_, channel) =>
		Float32Array.from({ length: end - start }, (_, index) => pcm[(start + index) * channels + channel] ?? 0)
	);

export async function* decodeOpusBundled(track: InputAudioTrack, end: Seconds): AsyncGenerator<PlanarBlock, void, void> {
	const channels: OpusChannels = (await track.getNumberOfChannels()) === 1 ? 1 : 2;
	const description = (await track.getDecoderConfig())?.description;
	const decoder = await createDecoder({ channels, sampleRate: opusSampleRate });
	let position = -(description ? (preSkipFrom(description) ?? 0) : 0);
	try {
		for await (const packet of new EncodedPacketSink(track).packets()) {
			const pcm = decoder.decodeFloat(packet.data);
			const length = pcm.length / channels;
			const first = Math.min(length, Math.max(0, -position));
			const last = Math.min(length, Math.round(end * opusSampleRate) - position);
			if (last > first) {
				yield { channels: deinterleave(pcm, channels, first, last), sampleRate: opusSampleRate };
			}
			position += length;
		}
	} finally {
		decoder.free();
	}
}
