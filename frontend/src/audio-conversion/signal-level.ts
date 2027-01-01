export type SignalLevel = {
	add: (channels: Float32Array[]) => void;
	frameCount: () => number;
	rootMeanSquare: () => number;
};

export const measureSignal = (): SignalLevel => {
	let frames = 0;
	let energy = 0;
	let samples = 0;
	return {
		add: (channels) => {
			frames += channels[0]?.length ?? 0;
			for (const channel of channels) {
				samples += channel.length;
				for (const value of channel) energy += value * value;
			}
		},
		frameCount: () => frames,
		rootMeanSquare: () => (samples === 0 ? 0 : Math.sqrt(energy / samples))
	};
};
