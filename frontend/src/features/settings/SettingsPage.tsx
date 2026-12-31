import { useTranslation } from 'react-i18next';
import { PageSection } from '../../components/PageSection';
import { useSignOut } from '../../layout/useSignOut';
import { useChangePreferenceMutation, type PreferenceChange } from '../../queries/preferences';
import { useSessionQuery } from '../../queries/session';
import { useLockScreenLyrics } from '../../stores/player/lock-screen-lyrics';
import page from '../../styles/page.module.css';
import { Button, ButtonLink, Switch } from '../../ui';
import { ChoiceRow } from './ChoiceRow';
import { SettingRow } from './SettingRow';
import styles from './settings.module.css';

export function SettingsPage() {
	const { t } = useTranslation();
	const preferences = useSessionQuery().data?.preferences;
	const change = useChangePreferenceMutation();
	const signOut = useSignOut();
	const [lockScreenLyrics, setLockScreenLyrics] = useLockScreenLyrics();
	if (!preferences) return null;
	const save = (next: PreferenceChange) => change.mutate(next);
	const errorOf = (name: keyof PreferenceChange) => (change.isError && name in change.variables ? t('share_failed') : null);

	return (
		<div className={styles.page}>
			<div className={page.header}>
				<h1 className={page.title}>{t('settings_title')}</h1>
			</div>
			<PageSection title={t('settings_appearance')}>
				<div className={styles.rows}>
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
				</div>
			</PageSection>
			<PageSection title={t('settings_playback')}>
				<div className={styles.rows}>
					<SettingRow error={errorOf('autoPlayNext')}>
						<Switch label={t('settings_auto_play_next')} checked={preferences.autoPlayNext} onCheckedChange={(autoPlayNext) => save({ autoPlayNext })} />
					</SettingRow>
					<SettingRow>
						<Switch label={t('settings_lock_screen_lyrics')} checked={lockScreenLyrics} onCheckedChange={setLockScreenLyrics} />
					</SettingRow>
				</div>
			</PageSection>
			<PageSection title={t('songs_title')}>
				<div className={styles.rows}>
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
				</div>
			</PageSection>
			<PageSection title={t('settings_account')}>
				<div className={styles.actions}>
					<ButtonLink to="/settings/change-password">{t('settings_change_password')}</ButtonLink>
					<Button pending={signOut.pending} onClick={signOut.start}>
						{t('auth_sign_out')}
					</Button>
				</div>
			</PageSection>
		</div>
	);
}
