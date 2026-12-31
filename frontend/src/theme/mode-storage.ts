import type { StorageManager } from '@mui/system/cssVars';
import { getThemePreference, isThemePreference, setThemePreference, subscribeThemePreference } from '../ui/theme/theme-mode';

export const muiModeKey = 'mode';

const fixedScheme: ReturnType<StorageManager> = {
	get: (defaultValue) => defaultValue,
	set: () => undefined,
	subscribe: () => () => undefined
};

const sharedPreference: ReturnType<StorageManager> = {
	get: getThemePreference,
	set: (value) => {
		if (isThemePreference(value)) queueMicrotask(() => setThemePreference(value));
	},
	subscribe: (handler) => subscribeThemePreference(() => handler(getThemePreference()))
};

export const modeStorageManager: StorageManager = ({ key }) => (key === muiModeKey ? sharedPreference : fixedScheme);
