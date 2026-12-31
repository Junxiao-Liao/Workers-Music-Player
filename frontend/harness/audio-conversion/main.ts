import type { ConversionOptions, ConversionProgress, ConversionResult } from '../../src/audio-conversion';

export type HarnessRun = {
	result: ConversionResult;
	progress: ConversionProgress[];
	elapsed: number;
};

export type Harness = {
	convert: (options?: Pick<ConversionOptions, 'codecs'> & { cancelAt?: number }) => Promise<HarnessRun>;
};

const selectedFile = (): File => {
	const file = document.querySelector('input')?.files?.[0];
	if (!file) throw new Error('Choose a file first');
	return file;
};

const harness: Harness = {
	convert: async ({ codecs = 'auto', cancelAt = Infinity } = {}) => {
		const { convertSong } = await import('../../src/audio-conversion');
		const controller = new AbortController();
		const progress: ConversionProgress[] = [];
		const started = performance.now();
		const result = await convertSong(selectedFile(), {
			codecs,
			signal: controller.signal,
			onProgress: (update) => {
				progress.push(update);
				if (update.fraction >= cancelAt) controller.abort();
			}
		});
		return { result, progress, elapsed: performance.now() - started };
	}
};

Object.assign(window, { harness });
