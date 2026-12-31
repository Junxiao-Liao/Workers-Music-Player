import { Application, createEncoder, Signal } from 'libopus-wasm';
import { opusBitrate, opusFrameSize, opusSampleRate, type OpusChannels, type OpusEncoder } from './domain';

export const createBundledEncoder = async (channels: OpusChannels): Promise<OpusEncoder> => {
	const encoder = await createEncoder({
		channels,
		sampleRate: opusSampleRate,
		frameSize: opusFrameSize,
		application: Application.Audio,
		signal: Signal.Music,
		bitrate: opusBitrate,
		complexity: 10,
		vbr: true,
		vbrConstraint: false
	});
	const packets: Uint8Array[] = [];
	return {
		kind: 'bundled',
		encode: async (frame) => {
			packets.push(encoder.encodeFloat(frame).slice());
		},
		finish: async () => ({ packets, preSkip: encoder.getLookahead() }),
		dispose: () => encoder.free()
	};
};
