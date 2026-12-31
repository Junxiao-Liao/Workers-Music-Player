import { prepareSong } from './prepare-song';
import { toFailure, type ConversionResult } from './domain';
import type { ConversionMessage, ConversionRequest } from './protocol';

const post = (message: ConversionMessage): void => {
	self.postMessage(message);
};

const settle = (request: ConversionRequest): Promise<ConversionResult> =>
	prepareSong(request, (progress) => post({ type: 'progress', progress })).then(
		(song) => ({ ok: true, song }),
		(cause: unknown) => ({ ok: false, failure: toFailure(cause) })
	);

self.addEventListener('message', (event: MessageEvent<ConversionRequest>) => {
	void settle(event.data).then((result) => post({ type: 'settled', result }));
});
