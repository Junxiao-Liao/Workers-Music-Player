import { useTranslation } from '../../i18n/useTranslation';
import { Skeleton } from '../../ui';
import styles from './home-skeleton.module.css';

export function HomeSkeleton() {
	const { t } = useTranslation();
	return (
		<div role="status" aria-label={t('state_loading')} className={styles.home}>
			<Skeleton width={210} height={24} />
			<div className={styles.lead}>
				<div className={styles.leadCover}>
					<Skeleton height="100%" />
				</div>
				<div className={styles.lines}>
					<Skeleton width="min(260px, 90%)" height={30} />
					<Skeleton width="min(140px, 60%)" />
				</div>
			</div>
			<Skeleton width={140} height={18} />
			<div className={styles.tiles}>
				{Array.from({ length: 6 }, (_, index) => (
					<div key={index} className={styles.tile}>
						<Skeleton height="100%" />
					</div>
				))}
			</div>
		</div>
	);
}
