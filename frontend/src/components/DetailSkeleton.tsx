import { useTranslation } from 'react-i18next';
import { Skeleton } from '../ui';
import styles from './detail-skeleton.module.css';

export function DetailSkeleton({ artwork }: { artwork: number }) {
	const { t } = useTranslation();
	return (
		<div role="status" aria-label={t('state_loading')} className={styles.header}>
			<Skeleton width={artwork} height={artwork} />
			<div className={styles.text}>
				<Skeleton width="60%" height={24} />
				<Skeleton width="35%" />
				<Skeleton width="25%" />
			</div>
		</div>
	);
}
