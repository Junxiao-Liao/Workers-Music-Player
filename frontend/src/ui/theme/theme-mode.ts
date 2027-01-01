export type ThemePreference = 'system' | 'light' | 'dark';
export type ThemeMode = 'light' | 'dark';

const storageKey = 'workers-music-player-mui-mode';
const darkQuery = '(prefers-color-scheme: dark)';
const pageColors: Record<ThemeMode, string> = { dark: '#0e0f10', light: '#fbfaf8' };
const listeners = new Set<() => void>();

export function isThemePreference(value: unknown): value is ThemePreference {
	return value === 'system' || value === 'light' || value === 'dark';
}

function readStored(): ThemePreference {
	try {
		const stored = window.localStorage.getItem(storageKey);
		return isThemePreference(stored) ? stored : 'system';
	} catch {
		return 'system';
	}
}

function writeStored(value: ThemePreference) {
	try {
		window.localStorage.setItem(storageKey, value);
	} catch {
		return;
	}
}

let preference = readStored();

function resolveMode(value: ThemePreference): ThemeMode {
	if (value !== 'system') return value;
	return window.matchMedia(darkQuery).matches ? 'dark' : 'light';
}

function applyMode() {
	const mode = resolveMode(preference);
	document.documentElement.dataset.theme = mode;
	document.documentElement.style.colorScheme = mode;
	document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pageColors[mode]);
}

function update(value: ThemePreference) {
	if (value === preference) return;
	preference = value;
	applyMode();
	listeners.forEach((notify) => notify());
}

export function getThemePreference(): ThemePreference {
	return preference;
}

export function getThemeMode(): ThemeMode {
	return resolveMode(preference);
}

export function setThemePreference(value: ThemePreference) {
	if (value === preference) return;
	writeStored(value);
	update(value);
}

export function subscribeThemePreference(notify: () => void): () => void {
	listeners.add(notify);
	return () => listeners.delete(notify);
}

export function subscribeThemeMode(notify: () => void): () => void {
	const system = window.matchMedia(darkQuery);
	system.addEventListener('change', notify);
	const unsubscribe = subscribeThemePreference(notify);
	return () => {
		system.removeEventListener('change', notify);
		unsubscribe();
	};
}

export function connectThemeMode(): () => void {
	const system = window.matchMedia(darkQuery);
	const syncTabs = (event: StorageEvent) => {
		if (event.key === storageKey) update(readStored());
	};
	applyMode();
	system.addEventListener('change', applyMode);
	window.addEventListener('storage', syncTabs);
	return () => {
		system.removeEventListener('change', applyMode);
		window.removeEventListener('storage', syncTabs);
	};
}
