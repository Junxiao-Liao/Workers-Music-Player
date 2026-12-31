import type { PropsWithChildren } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { Outlet } from 'react-router';
import { theme } from './theme';
import { modeStorageManager, muiModeKey } from './mode-storage';

export function AppThemeProvider({ children }: PropsWithChildren) {
	return (
		<ThemeProvider
			theme={theme}
			defaultMode="system"
			modeStorageKey={muiModeKey}
			storageManager={modeStorageManager}
			disableTransitionOnChange
		>
			{children}
		</ThemeProvider>
	);
}

export function MaterialRoutes() {
	return (
		<AppThemeProvider>
			<Outlet />
		</AppThemeProvider>
	);
}
