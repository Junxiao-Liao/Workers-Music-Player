import { useTranslation } from '../../i18n/useTranslation';
import { Skeleton } from '../../ui';
import styles from './song-details.module.css';

export function SongSkeleton() {
	const { t } = useTranslation();
	return (
		<div role="status" aria-label={t('state_loading')} className={styles.header}>
			<div className={styles.cover}>
				<Skeleton height="100%" />
			</div>
			<div className={styles.loadingText}>
				<Skeleton width="70%" height={32} />
				<Skeleton width="45%" />
				<Skeleton width="35%" height={12} />
			</div>
		</div>
	);
}
