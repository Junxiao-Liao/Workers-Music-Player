import { useSyncExternalStore } from 'react';
import { getThemeMode, getThemePreference, setThemePreference, subscribeThemeMode } from './theme-mode';

export function useThemeMode() {
	const preference = useSyncExternalStore(subscribeThemeMode, getThemePreference);
	const mode = useSyncExternalStore(subscribeThemeMode, getThemeMode);
	return { preference, mode, setPreference: setThemePreference };
}
