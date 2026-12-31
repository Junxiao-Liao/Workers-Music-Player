import type { CodecPreference, ConversionFailure, ConversionProgress, ConversionResult } from './domain';
import type { ConversionMessage, ConversionRequest } from './protocol';

export type {
	CodecPreference,
	ConversionFailure,
	ConversionFailureKind,
	ConversionOutcome,
	ConversionPhase,
	ConversionProgress,
	ConversionResult,
	CoverImage,
	KeepReason,
	PreparedSong,
	SongTags,
	TagStripping,
	Verification
} from './domain';

export type ConversionOptions = {
	onProgress?: (progress: ConversionProgress) => void;
	signal?: AbortSignal;
	codecs?: CodecPreference;
};

const failed = (kind: ConversionFailure['kind'], detail: string): ConversionResult => ({
	ok: false,
	failure: { kind, detail }
});

export const convertSong = (file: File, options: ConversionOptions = {}): Promise<ConversionResult> =>
	new Promise((resolve) => {
		const { onProgress, signal, codecs = 'auto' } = options;
		if (signal?.aborted) {
			resolve(failed('cancelled', 'Conversion was cancelled'));
			return;
		}
		const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
		const settle = (result: ConversionResult): void => {
			signal?.removeEventListener('abort', cancel);
			worker.terminate();
			resolve(result);
		};
		const cancel = (): void => settle(failed('cancelled', 'Conversion was cancelled'));
		signal?.addEventListener('abort', cancel, { once: true });
		worker.addEventListener('error', (event) => settle(failed('unexpected', event.message || 'Worker failed')));
		worker.addEventListener('messageerror', () => settle(failed('unexpected', 'Worker message was unreadable')));
		worker.addEventListener('message', ({ data }: MessageEvent<ConversionMessage>) => {
			if (data.type === 'progress') onProgress?.(data.progress);
			else settle(data.result);
		});
		const request: ConversionRequest = { file, codecs };
		worker.postMessage(request);
	});
