import { useLayoutEffect, type PropsWithChildren } from 'react';
import { connectThemeMode } from './theme-mode';

export function ThemeModeProvider({ children }: PropsWithChildren) {
	useLayoutEffect(connectThemeMode, []);
	return children;
}
