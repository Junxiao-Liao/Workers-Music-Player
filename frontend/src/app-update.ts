const storageKey = 'workers-music-player-update-reload';
const retryAfterMs = 60_000;
const longestInstallMs = 15_000;

const reloadedRecently = () => Date.now() - Number(window.sessionStorage.getItem(storageKey) ?? 0) < retryAfterMs;

const activated = (worker: ServiceWorker) =>
	new Promise<void>((resolve) => {
		const check = () => {
			if (worker.state === 'activated' || worker.state === 'redundant') resolve();
		};
		worker.addEventListener('statechange', check);
		window.setTimeout(resolve, longestInstallMs);
		check();
	});

async function installLatest(): Promise<void> {
	const registration = await navigator.serviceWorker?.getRegistration();
	await registration?.update();
	const next = registration?.installing ?? registration?.waiting;
	if (next) await activated(next);
}

export async function reloadLatest(isWelcome: () => boolean = () => true): Promise<void> {
	await installLatest().catch(() => undefined);
	if (!isWelcome()) return;
	window.sessionStorage.setItem(storageKey, String(Date.now()));
	window.location.reload();
}

export async function reloadLatestOnce(isWelcome: () => boolean): Promise<void> {
	if (!reloadedRecently() && isWelcome()) await reloadLatest(isWelcome);
}
