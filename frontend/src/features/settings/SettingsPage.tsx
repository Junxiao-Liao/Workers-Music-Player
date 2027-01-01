import { useTranslation } from '../../i18n/useTranslation';
import { useChangePreferenceMutation, type PreferenceChange } from '../../queries/preferences';
import { useSessionQuery } from '../../queries/session';
import { useLockScreenLyrics } from '../../stores/player/lock-screen-lyrics';
import page from '../../styles/page.module.css';
import { Switch } from '../../ui';
import { AccountRows } from './AccountRows';
import { ChoiceRow } from './ChoiceRow';
import { SettingRow } from './SettingRow';
import { SettingsGroup } from './SettingsGroup';
import styles from './settings.module.css';

export function SettingsPage() {
	const { t } = useTranslation();
	const session = useSessionQuery().data;
	const change = useChangePreferenceMutation();
	const [lockScreenLyrics, setLockScreenLyrics] = useLockScreenLyrics();
	if (!session) return null;
	const { preferences, user } = session;
	const save = (next: PreferenceChange) => change.mutate(next);
	const errorOf = (name: keyof PreferenceChange) => (change.isError && name in change.variables ? t('share_failed') : null);

	return (
		<div className={styles.page}>
			<div className={page.header}>
				<h1 className={page.title}>{t('settings_title')}</h1>
			</div>
			<SettingsGroup title={t('settings_appearance')}>
				<ChoiceRow
					label={t('settings_language')}
					options={[
						{ value: 'en', label: t('settings_language_en') },
						{ value: 'zh', label: t('settings_language_zh') }
					]}
					value={preferences.language}
					onValueChange={(language) => save({ language })}
					error={errorOf('language')}
				/>
				<ChoiceRow
					label={t('settings_theme')}
					options={[
						{ value: 'system', label: t('settings_theme_system') },
						{ value: 'light', label: t('settings_theme_light') },
						{ value: 'dark', label: t('settings_theme_dark') }
					]}
					value={preferences.theme}
					onValueChange={(theme) => save({ theme })}
					error={errorOf('theme')}
				/>
			</SettingsGroup>
			<SettingsGroup title={t('settings_playback')}>
				<SettingRow error={errorOf('autoPlayNext')}>
					<Switch label={t('settings_auto_play_next')} checked={preferences.autoPlayNext} onCheckedChange={(autoPlayNext) => save({ autoPlayNext })} />
				</SettingRow>
				<SettingRow>
					<Switch label={t('settings_lock_screen_lyrics')} checked={lockScreenLyrics} onCheckedChange={setLockScreenLyrics} />
				</SettingRow>
			</SettingsGroup>
			<SettingsGroup title={t('songs_title')}>
				<ChoiceRow
					label={t('settings_default_sort')}
					options={[
						{ value: 'createdAt:desc', label: t('settings_sort_recent') },
						{ value: 'title:asc', label: t('settings_sort_title') },
						{ value: 'album:asc', label: t('settings_sort_album') }
					]}
					value={preferences.defaultLibrarySort}
					onValueChange={(defaultLibrarySort) => save({ defaultLibrarySort })}
					error={errorOf('defaultLibrarySort')}
				/>
			</SettingsGroup>
			<SettingsGroup title={t('settings_account')}>
				<AccountRows username={user.username} />
			</SettingsGroup>
		</div>
	);
}
