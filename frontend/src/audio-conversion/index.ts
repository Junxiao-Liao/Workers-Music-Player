import type { CodecPreference, ConversionFailure, ConversionProgress, ConversionResult, IdentityResult } from './domain';
import type { ConversionMessage, WorkerRequest } from './protocol';
import { isConverterMissing, workerUrl } from './worker-asset';

export type {
	CodecPreference,
	ConversionFailure,
	ConversionFailureKind,
	ConversionOutcome,
	ConversionPhase,
	ConversionProgress,
	ConversionResult,
	CoverImage,
	IdentityResult,
	KeepReason,
	PreparedSong,
	SongIdentity,
	SongTags,
	TagStripping,
	Verification
} from './domain';

export type ConversionOptions = {
	onProgress?: (progress: ConversionProgress) => void;
	signal?: AbortSignal;
	codecs?: CodecPreference;
};

type Settlement<Result> = {
	accept: (message: ConversionMessage) => Result | null;
	signal: AbortSignal | undefined;
};

const failed = (kind: ConversionFailure['kind'], detail: string) => ({
	ok: false as const,
	failure: { kind, detail }
});

const runWorker = <Result>(
	request: WorkerRequest,
	{ accept, signal }: Settlement<Result>
): Promise<Result | ReturnType<typeof failed>> =>
	new Promise((resolve) => {
		if (signal?.aborted) {
			resolve(failed('cancelled', 'Conversion was cancelled'));
			return;
		}
		const worker = new Worker(workerUrl, { type: 'module' });
		const settle = (result: Result | ReturnType<typeof failed>): void => {
			signal?.removeEventListener('abort', cancel);
			worker.terminate();
			resolve(result);
		};
		const cancel = (): void => settle(failed('cancelled', 'Conversion was cancelled'));
		signal?.addEventListener('abort', cancel, { once: true });
		worker.addEventListener('error', (event) => {
			void isConverterMissing().then((missing) => settle(failed(missing ? 'outdated' : 'unexpected', event.message || 'Worker failed')));
		});
		worker.addEventListener('messageerror', () => settle(failed('unexpected', 'Worker message was unreadable')));
		worker.addEventListener('message', ({ data }: MessageEvent<ConversionMessage>) => {
			const result = accept(data);
			if (result) settle(result);
		});
		worker.postMessage(request);
	});

export const convertSong = (file: File, { onProgress, signal, codecs = 'auto' }: ConversionOptions = {}): Promise<ConversionResult> =>
	runWorker<ConversionResult>(
		{ task: 'convert', file, codecs },
		{
			signal,
			accept: (message) => {
				if (message.type === 'progress') onProgress?.(message.progress);
				return message.type === 'settled' ? message.result : null;
			}
		}
	);

export const identifySong = (file: File, { signal }: Pick<ConversionOptions, 'signal'> = {}): Promise<IdentityResult> =>
	runWorker<IdentityResult>(
		{ task: 'identify', file },
		{ signal, accept: (message) => (message.type === 'identified' ? message.result : null) }
	);
