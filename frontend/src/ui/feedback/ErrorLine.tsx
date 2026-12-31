import { useTranslation } from 'react-i18next';
import { Button } from '../button/Button';
import styles from './feedback.module.css';

export function ErrorLine({ message, onRetry }: { message: string; onRetry?: () => void }) {
	const { t } = useTranslation();
	return (
		<div role="alert" className={styles.error}>
			<p className={styles.message}>{message}</p>
			{onRetry ? (
				<Button size="small" onClick={onRetry}>
					{t('state_retry')}
				</Button>
			) : null}
		</div>
	);
}
