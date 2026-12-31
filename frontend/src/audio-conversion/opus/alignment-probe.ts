import { opusFrameSize, opusHead, opusSampleRate, type EncodedPackets, type OpusChannels, type OpusEncoder } from './domain';

const probeFrames = 12;
const burstStart = 5 * opusFrameSize;
const burstLength = 2 * opusFrameSize;
const searchRadius = 1500;
const maximumDrift = 1;

const burstSample = (index: number): number => {
	const time = index / opusSampleRate;
	const sweep = Math.sin(2 * Math.PI * (300 * time + 60_000 * time * time));
	return 0.5 * sweep * Math.sin((Math.PI * index) / burstLength) ** 2;
};

const reference = Float32Array.from({ length: burstLength }, (_, index) => burstSample(index));

const probeSignal = (channels: OpusChannels, frame: number): Float32Array<ArrayBuffer> =>
	Float32Array.from({ length: opusFrameSize * channels }, (_, index) => {
		const position = frame * opusFrameSize + Math.floor(index / channels) - burstStart;
		return reference[position] ?? 0;
	});

const decodeFirstChannel = async (encoded: EncodedPackets, channels: OpusChannels): Promise<Float32Array> => {
	const blocks: Float32Array[] = [];
	const failures: DOMException[] = [];
	const decoder = new AudioDecoder({
		output: (audio) => {
			const block = new Float32Array(audio.numberOfFrames);
			audio.copyTo(block, { planeIndex: 0, format: 'f32-planar' });
			blocks.push(block);
			audio.close();
		},
		error: (error) => failures.push(error)
	});
	decoder.configure({
		codec: 'opus',
		sampleRate: opusSampleRate,
		numberOfChannels: channels,
		description: opusHead({ channels, preSkip: encoded.preSkip })
	});
	encoded.packets.forEach((data, index) =>
		decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: index * 20_000, data: data.slice() }))
	);
	await decoder.flush();
	decoder.close();
	if (failures[0]) throw failures[0];
	const joined = new Float32Array(blocks.reduce((total, block) => total + block.length, 0));
	blocks.reduce((offset, block) => {
		joined.set(block, offset);
		return offset + block.length;
	}, 0);
	return joined;
};

const correlationAt = (signal: Float32Array, start: number): number =>
	reference.reduce((sum, value, index) => sum + value * (signal[start + index] ?? 0), 0);

const measureDrift = (signal: Float32Array): number => {
	const lags = Array.from({ length: 2 * searchRadius + 1 }, (_, index) => index - searchRadius);
	return lags.reduce(
		(best, lag) => {
			const score = correlationAt(signal, burstStart + lag);
			return score > best.score ? { lag, score } : best;
		},
		{ lag: Infinity, score: 0 }
	).lag;
};

export const isSampleAligned = async (encoder: OpusEncoder, channels: OpusChannels): Promise<boolean> => {
	try {
		for (let frame = 0; frame < probeFrames; frame += 1) await encoder.encode(probeSignal(channels, frame));
		const encoded = await encoder.finish();
		if (encoded.packets.length < probeFrames) return false;
		return Math.abs(measureDrift(await decodeFirstChannel(encoded, channels))) <= maximumDrift;
	} catch {
		return false;
	} finally {
		encoder.dispose();
	}
};
