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

const isApp = (page: string) => page.includes('id="root"');

const runningEntry = () => document.querySelector('script[type="module"][src^="/"]')?.getAttribute('src');

export async function isOutdated(): Promise<boolean> {
	await installLatest().catch(() => undefined);
	const entry = runningEntry();
	const page = await fetch('/', { cache: 'no-cache' }).then(
		(response) => (response.ok ? response.text() : ''),
		() => ''
	);
	return entry !== undefined && entry !== null && isApp(page) && !page.includes(entry);
}

function reload() {
	window.sessionStorage.setItem(storageKey, String(Date.now()));
	window.location.reload();
}

export function reloadOnce() {
	if (!reloadedRecently()) reload();
}

export async function reloadLatest(isWelcome: () => boolean = () => true): Promise<void> {
	await installLatest().catch(() => undefined);
	if (isWelcome()) reload();
}

export async function reloadLatestOnce(isWelcome: () => boolean): Promise<void> {
	if (!reloadedRecently() && isWelcome()) await reloadLatest(isWelcome);
}
