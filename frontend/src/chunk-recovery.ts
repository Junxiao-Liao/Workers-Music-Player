const storageKey = 'workers-music-player-chunk-reload';
const retryAfterMs = 60_000;
const idleFallbackMs = 2_000;

type Load<Loaded> = () => Promise<Loaded>;

const chunks: Load<unknown>[] = [];

const never = new Promise<never>(() => undefined);

const reloadedRecently = () => Date.now() - Number(window.sessionStorage.getItem(storageKey) ?? 0) < retryAfterMs;

const quietly = (load: Load<unknown>) => load().catch(() => undefined);

const preloadChunks = () => chunks.reduce<Promise<unknown>>((loaded, load) => loaded.then(() => quietly(load)), Promise.resolve());

export function chunk<Loaded>(load: Load<Loaded>): Load<Loaded> {
	chunks.push(load);
	return load;
}

export function openingAfresh<Loaded>(load: Load<Loaded>, destination: () => string): Load<Loaded> {
	return () =>
		load().catch((error: unknown) => {
			if (!navigator.onLine || reloadedRecently()) throw error;
			window.sessionStorage.setItem(storageKey, String(Date.now()));
			window.location.assign(destination());
			return never;
		});
}

export function whenIdle(run: () => void): () => void {
	if (!('requestIdleCallback' in window)) {
		const timer = globalThis.setTimeout(run, idleFallbackMs);
		return () => globalThis.clearTimeout(timer);
	}
	const request = window.requestIdleCallback(run);
	return () => window.cancelIdleCallback(request);
}

export function preloadChunksWhenIdle() {
	window.addEventListener('load', () => whenIdle(() => void preloadChunks()), { once: true });
}
