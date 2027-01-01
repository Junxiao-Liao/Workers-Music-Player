import { toFailure } from './domain';
import { identifySource, prepareSong } from './prepare-song';
import type { ConversionMessage, WorkerRequest } from './protocol';

const post = (message: ConversionMessage): void => {
	self.postMessage(message);
};

const attempt = <Song>(work: Promise<Song>) =>
	work.then(
		(song) => ({ ok: true as const, song }),
		(cause: unknown) => ({ ok: false as const, failure: toFailure(cause) })
	);

const answer = async (request: WorkerRequest): Promise<ConversionMessage> =>
	request.task === 'identify'
		? { type: 'identified', result: await attempt(identifySource(request.file)) }
		: { type: 'settled', result: await attempt(prepareSong(request, (progress) => post({ type: 'progress', progress }))) };

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
	void answer(event.data).then(post);
});
