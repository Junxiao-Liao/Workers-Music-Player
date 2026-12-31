import { useEffect } from 'react';
import { setLanguage } from '../i18n';
import { isLanguage } from '../i18n/language';
import { useSessionQuery } from '../queries/session';
import { useThemeMode } from '../ui';

export function useSessionPreferences() {
	const preferences = useSessionQuery().data?.preferences;
	const { setPreference } = useThemeMode();
	const language = preferences?.language;
	const theme = preferences?.theme;

	useEffect(() => {
		if (isLanguage(language)) setLanguage(language);
	}, [language]);

	useEffect(() => {
		if (theme) setPreference(theme);
	}, [theme, setPreference]);
}
