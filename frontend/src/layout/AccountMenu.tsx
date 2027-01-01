import type { ReactElement } from 'react';
import { canAdminister } from '../domain/permissions';
import { useLibraryAccess } from '../hooks/useLibraryAccess';
import { useTranslation } from '../i18n/useTranslation';
import { useSessionQuery } from '../queries/session';
import { Avatar, Menu } from '../ui';
import { AdminGlyph, SettingsGlyph, SignOutGlyph } from '../ui/icon/glyphs';
import { useSignOut } from './useSignOut';
import styles from './shell.module.css';

export function AccountMenu({ compact = false }: { compact?: boolean }): ReactElement {
	const { t } = useTranslation();
	const username = useSessionQuery().data?.user.username ?? '';
	const access = useLibraryAccess();
	const signOut = useSignOut();
	return (
		<Menu
			align={compact ? 'end' : 'start'}
			trigger={
				<button type="button" aria-label={`${t('settings_account')}: ${username}`} className={compact ? styles.accountIcon : styles.account}>
					<Avatar name={username} size={compact ? 32 : 28} />
					{compact ? null : <span className={styles.accountName}>{username}</span>}
				</button>
			}
			groups={[
				[
					{ label: t('nav_settings'), icon: SettingsGlyph, to: '/settings' },
					...(canAdminister(access) ? [{ label: t('admin_dashboard_title'), icon: AdminGlyph, to: '/admin' }] : [])
				],
				[{ label: t('auth_sign_out'), icon: SignOutGlyph, onSelect: signOut.start, disabled: signOut.pending }]
			]}
		/>
	);
}
