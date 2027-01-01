import { useState } from 'react';
import { useTranslation } from '../../../i18n/useTranslation';
import { Button, showToast } from '../../../ui';
import { CheckGlyph, CopyGlyph } from '../../../ui/icon/glyphs';
import styles from './account-card.module.css';

export function AccountCard({ username, password }: { username: string; password: string }) {
	const { t } = useTranslation();
	const [copied, setCopied] = useState(false);
	const copy = () =>
		navigator.clipboard.writeText(password).then(
			() => setCopied(true),
			() => showToast(t('admin_copy_failed'), { tone: 'error' })
		);
	return (
		<>
			<dl className={styles.account}>
				<dt>{t('auth_username')}</dt>
				<dd>{username}</dd>
				<dt>{t('admin_temporary_password')}</dt>
				<dd>{password}</dd>
			</dl>
			<Button variant="primary" icon={copied ? CheckGlyph : CopyGlyph} onClick={() => void copy()}>
				{t(copied ? 'admin_copied' : 'admin_copy_password')}
			</Button>
		</>
	);
}
