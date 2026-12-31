import type { OpusChannels } from './domain';

const minusThreeDecibels = Math.SQRT1_2;
const centre = 2;
const lowFrequency = 3;

const stereoGain = (channel: number, side: 0 | 1, channelCount: number): number => {
	if (channel < 2) return channel === side ? 1 : 0;
	if (channelCount === 4) return channel % 2 === side ? minusThreeDecibels : 0;
	if (channel === centre) return minusThreeDecibels;
	if (channel === lowFrequency && channelCount >= 6) return 0;
	const surroundIndex = channelCount >= 6 ? channel : channel + 1;
	return surroundIndex % 2 === side ? minusThreeDecibels : 0;
};

const mixSide = (channels: Float32Array[], side: 0 | 1): Float32Array => {
	const gains = channels.map((_, channel) => stereoGain(channel, side, channels.length));
	const total = gains.reduce((sum, gain) => sum + gain, 0);
	return Float32Array.from({ length: channels[0]?.length ?? 0 }, (_, frame) =>
		channels.reduce((sum, channel, index) => sum + ((channel[frame] ?? 0) * (gains[index] ?? 0)) / total, 0)
	);
};

export const outputChannels = (channelCount: number): OpusChannels => (channelCount === 1 ? 1 : 2);

export const mixToOutput = (channels: Float32Array[]): Float32Array[] =>
	channels.length <= 2 ? channels : [mixSide(channels, 0), mixSide(channels, 1)];
