import { Link } from 'react-router';
import { useTranslation } from '../i18n/useTranslation';
import styles from './shell.module.css';

export function Brand() {
	const { t } = useTranslation();
	return (
		<Link to="/" className={styles.brand}>
			<img src="/brand.svg" alt="" width={26} height={26} />
			<span className={styles.brandName}>{t('signin_title')}</span>
		</Link>
	);
}
