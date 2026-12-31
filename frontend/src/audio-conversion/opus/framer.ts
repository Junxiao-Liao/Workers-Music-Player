import { opusFrameSize, type OpusChannels } from './domain';

export type Framer = {
	push: (channels: Float32Array[]) => Float32Array<ArrayBuffer>[];
	flush: () => Float32Array<ArrayBuffer>[];
};

export const createFramer = (channelCount: OpusChannels): Framer => {
	let frame = new Float32Array(opusFrameSize * channelCount);
	let filled = 0;
	const takeFrame = (): Float32Array<ArrayBuffer> => {
		const complete = frame;
		frame = new Float32Array(opusFrameSize * channelCount);
		filled = 0;
		return complete;
	};
	return {
		push: (channels) => {
			const complete: Float32Array<ArrayBuffer>[] = [];
			const length = channels[0]?.length ?? 0;
			for (let index = 0; index < length; index += 1) {
				for (let channel = 0; channel < channelCount; channel += 1) {
					frame[filled * channelCount + channel] = channels[channel]?.[index] ?? 0;
				}
				filled += 1;
				if (filled === opusFrameSize) complete.push(takeFrame());
			}
			return complete;
		},
		flush: () => (filled > 0 ? [takeFrame()] : [])
	};
};
