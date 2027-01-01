import { useEffect } from 'react';
import { setLanguage } from '../i18n';
import { isLanguage } from '../i18n/language';
import { useSessionQuery } from '../queries/session';
import { usePlayerStore } from '../stores/player/player-store';
import { useThemeMode } from '../ui';

export function useSessionPreferences() {
	const preferences = useSessionQuery().data?.preferences;
	const { setPreference } = useThemeMode();
	const language = preferences?.language;
	const theme = preferences?.theme;
	const autoPlayNext = preferences?.autoPlayNext;

	useEffect(() => {
		if (isLanguage(language)) setLanguage(language).catch(() => undefined);
	}, [language]);

	useEffect(() => {
		if (theme) setPreference(theme);
	}, [theme, setPreference]);

	useEffect(() => {
		if (autoPlayNext !== undefined) usePlayerStore.getState().setAutoPlayNext(autoPlayNext);
	}, [autoPlayNext]);
}
