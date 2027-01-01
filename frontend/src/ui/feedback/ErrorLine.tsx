import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { WarningGlyph } from '../icon/glyphs';
import styles from './feedback.module.css';

export function ErrorLine({ message, onRetry }: { message: string; onRetry?: () => void }) {
	const { t } = useTranslation();
	return (
		<div role="alert" className={styles.error}>
			<Icon glyph={WarningGlyph} size={18} />
			<p className={styles.message}>{message}</p>
			{onRetry ? (
				<Button size="small" onClick={onRetry}>
					{t('state_retry')}
				</Button>
			) : null}
		</div>
	);
}
