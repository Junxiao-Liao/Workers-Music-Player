import { BufferTarget, EncodedAudioPacketSource, EncodedPacket, Mp4OutputFormat, Output } from 'mediabunny';
import type { SourceContainer } from '../source/domain';
import { opusFrameSize, opusHead, opusSampleRate, type OpusStream } from './domain';

export type OpusMuxer = {
	container: SourceContainer;
	mux: (stream: OpusStream) => Promise<Blob>;
};

const muxMp4 = async (stream: OpusStream): Promise<Blob> => {
	const target = new BufferTarget();
	const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
	const source = new EncodedAudioPacketSource('opus');
	output.addAudioTrack(source);
	await output.start();
	const decoderConfig = {
		codec: 'opus',
		sampleRate: opusSampleRate,
		numberOfChannels: stream.channels,
		description: opusHead(stream)
	};
	for (const [index, data] of stream.packets.entries()) {
		const start = index * opusFrameSize - stream.preSkip;
		const end = Math.min(start + opusFrameSize, stream.frameCount);
		const packet = new EncodedPacket(data, 'key', start / opusSampleRate, (end - start) / opusSampleRate);
		await source.add(packet, { decoderConfig });
	}
	await output.finalize();
	if (!target.buffer) throw new Error('The muxer produced no data');
	return new Blob([target.buffer]);
};

export const opusMuxer: OpusMuxer = { container: 'mp4', mux: muxMp4 };
