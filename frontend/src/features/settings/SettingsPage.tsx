import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Box, Button, Card, CardContent, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, Typography } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { errorKeyOf } from '../../domain/error-key';
import type { PreferencesDto } from '../../api/client';
import { useSessionQuery, useSignoutMutation } from '../../queries/session';
import { useUpdatePreferencesMutation } from '../../queries/preferences';

type EditablePreferences = Pick<PreferencesDto, 'language' | 'theme' | 'autoPlayNext' | 'showMiniPlayer' | 'preferSyncedLyrics' | 'defaultLibrarySort'>;

export function SettingsPage() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const session = useSessionQuery();
	const update = useUpdatePreferencesMutation();
	const signout = useSignoutMutation();
	const { setMode } = useColorScheme();
	const [draft, setDraft] = useState<EditablePreferences | null>(null);

	useEffect(() => {
		if (session.data && !draft) {
			const { language, theme, autoPlayNext, showMiniPlayer, preferSyncedLyrics, defaultLibrarySort } = session.data.preferences;
			setDraft({ language, theme, autoPlayNext, showMiniPlayer, preferSyncedLyrics, defaultLibrarySort });
		}
	}, [session.data, draft]);

	async function save() {
		if (!draft) return;
		await update.mutateAsync(draft);
		setMode(draft.theme);
		await i18n.changeLanguage(draft.language);
	}

	if (!session.data || !draft) return null;
	const booleanSettings = [
		['autoPlayNext', t('settings_auto_play_next')],
		['showMiniPlayer', t('settings_show_mini_player')],
		['preferSyncedLyrics', t('settings_prefer_synced_lyrics')]
	] as const;

	return (
		<Stack spacing={3} sx={{ maxWidth: 760 }}>
			<Typography variant="h4" component="h1">{t('settings_title')}</Typography>
			{update.isError ? <Alert severity="error">{t(errorKeyOf(update.error))}</Alert> : null}
			{update.isSuccess ? <Alert severity="success">{t('settings_saved')}</Alert> : null}
			<Card variant="outlined">
				<CardContent>
					<Typography variant="h6" sx={{ mb: 2 }}>{t('settings_appearance')}</Typography>
					<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
						<FormControl fullWidth>
							<InputLabel id="settings-language-label">{t('settings_language')}</InputLabel>
							<Select labelId="settings-language-label" id="settings-language" label={t('settings_language')} value={draft.language} onChange={(event) => setDraft({ ...draft, language: event.target.value as EditablePreferences['language'] })}>
								<MenuItem value="en">{t('settings_language_en')}</MenuItem>
								<MenuItem value="zh">{t('settings_language_zh')}</MenuItem>
							</Select>
						</FormControl>
						<FormControl fullWidth>
							<InputLabel id="settings-theme-label">{t('settings_theme')}</InputLabel>
							<Select labelId="settings-theme-label" id="settings-theme" label={t('settings_theme')} value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as EditablePreferences['theme'] })}>
								<MenuItem value="system">{t('settings_theme_system')}</MenuItem>
								<MenuItem value="light">{t('settings_theme_light')}</MenuItem>
								<MenuItem value="dark">{t('settings_theme_dark')}</MenuItem>
							</Select>
						</FormControl>
					</Stack>
				</CardContent>
			</Card>
			<Card variant="outlined">
				<CardContent>
					<Typography variant="h6" sx={{ mb: 1 }}>{t('settings_playback')}</Typography>
					{booleanSettings.map((setting) => (
						<FormControlLabel
							key={setting[0]}
							label={setting[1]}
							labelPlacement="start"
							sx={{ display: 'flex', justifyContent: 'space-between', mx: 0, py: 0.75 }}
							control={<Switch checked={draft[setting[0]]} onChange={(event) => setDraft({ ...draft, [setting[0]]: event.target.checked })} />}
						/>
					))}
				</CardContent>
			</Card>
			<Card variant="outlined">
				<CardContent>
					<Typography variant="h6" sx={{ mb: 2 }}>{t('settings_library')}</Typography>
					<FormControl fullWidth>
						<InputLabel id="settings-sort-label">{t('settings_default_sort')}</InputLabel>
						<Select labelId="settings-sort-label" id="settings-sort" label={t('settings_default_sort')} value={draft.defaultLibrarySort} onChange={(event) => setDraft({ ...draft, defaultLibrarySort: event.target.value as EditablePreferences['defaultLibrarySort'] })}>
							<MenuItem value="createdAt:desc">{t('settings_sort_recent')}</MenuItem>
							<MenuItem value="title:asc">{t('settings_sort_title')}</MenuItem>
							<MenuItem value="album:asc">{t('settings_sort_album')}</MenuItem>
						</Select>
					</FormControl>
				</CardContent>
			</Card>
			<Card variant="outlined">
				<CardContent>
					<Typography variant="h6" sx={{ mb: 2 }}>{t('settings_account')}</Typography>
					<Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
						<Button variant="outlined" onClick={() => navigate('/settings/change-password')}>{t('settings_change_password')}</Button>
						<Button color="error" variant="outlined" disabled={signout.isPending} onClick={() => void signout.mutateAsync().then(() => navigate('/signin'))}>{t('settings_sign_out')}</Button>
					</Stack>
				</CardContent>
			</Card>
			<Box>
				<Button variant="contained" disabled={update.isPending} onClick={() => void save()}>{t('settings_save')}</Button>
			</Box>
		</Stack>
	);
}
