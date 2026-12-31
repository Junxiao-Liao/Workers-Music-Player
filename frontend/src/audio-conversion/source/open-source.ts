import { BlobSource, Input } from 'mediabunny';
import { ConversionError, failingAs } from '../domain';
import { containerOf, readableFormats } from './containers';
import type { SourceAudio } from './domain';
import { gaplessEnd } from './gapless-end';
import { declaredWavDuration } from './wav-length';

const describeInput = async (input: Input, file: Blob): Promise<SourceAudio> => {
	const format = await failingAs('unsupported-format', () => input.getFormat());
	return failingAs('corrupt-audio', async () => {
		const track = await input.getPrimaryAudioTrack();
		const codec = await track?.getCodec();
		if (!track || !codec) throw new ConversionError('unsupported-format', 'No readable audio track');
		const container = containerOf(format);
		const exactEnd = await gaplessEnd(file, container);
		const duration = exactEnd ?? (await track.computeDuration());
		if (!(duration > 0)) throw new ConversionError('corrupt-audio', 'The file contains no audio');
		const headerDuration = container === 'wav' ? await declaredWavDuration(file) : null;
		return {
			track,
			codec,
			container,
			duration,
			declaredDuration: exactEnd ?? headerDuration ?? (await track.getDurationFromMetadata()),
			canDecode: await track.canDecode(),
			dispose: () => input.dispose()
		};
	});
};

export const openSource = async (file: Blob): Promise<SourceAudio> => {
	const input = new Input({ source: new BlobSource(file), formats: readableFormats });
	try {
		return await describeInput(input, file);
	} catch (cause) {
		input.dispose();
		throw cause;
	}
};
