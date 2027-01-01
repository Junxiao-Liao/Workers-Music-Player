import { Link } from 'react-router';
import { useTranslation } from '../../i18n/useTranslation';
import { useSignOut } from '../../layout/useSignOut';
import { Avatar, Icon } from '../../ui';
import { ChevronRightGlyph } from '../../ui/icon/glyphs';
import styles from './settings.module.css';

export function AccountRows({ username }: { username: string }) {
	const { t } = useTranslation();
	const signOut = useSignOut();
	return (
		<>
			<div className={styles.account}>
				<Avatar name={username} size={40} />
				<span className={styles.username}>{username}</span>
			</div>
			<Link to="/settings/change-password" className={styles.action}>
				{t('settings_change_password')}
				<Icon glyph={ChevronRightGlyph} size={16} />
			</Link>
			<button type="button" className={styles.action} disabled={signOut.pending} aria-busy={signOut.pending || undefined} onClick={signOut.start}>
				{t('auth_sign_out')}
			</button>
		</>
	);
}
