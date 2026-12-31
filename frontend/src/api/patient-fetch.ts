const attempts = 4;
const longestWaitMs = 65_000;

const retryDelay = (response: Response): number | null => {
	const seconds = Number(response.headers.get('Retry-After') ?? Number.NaN);
	return response.status === 429 && seconds >= 0 ? Math.min(longestWaitMs, seconds * 1000 + 500) : null;
};

const pause = (duration: number, signal: AbortSignal | null | undefined) =>
	new Promise<void>((resolve, reject) => {
		const timer = setTimeout(() => {
			signal?.removeEventListener('abort', cancel);
			resolve();
		}, duration);
		const cancel = () => {
			clearTimeout(timer);
			reject(signal?.reason);
		};
		if (signal?.aborted) cancel();
		else signal?.addEventListener('abort', cancel, { once: true });
	});

export const patientFetch: typeof fetch = async (input, init) => {
	for (let attempt = 1; ; attempt += 1) {
		const response = await fetch(input, init);
		const delay = attempt < attempts ? retryDelay(response) : null;
		if (delay === null) return response;
		await pause(delay, init?.signal);
	}
};
