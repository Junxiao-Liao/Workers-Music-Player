import { useTranslation } from '../../i18n/useTranslation';
import { Skeleton } from '../../ui';
import styles from './playlist-tiles.module.css';

export function PlaylistTilesSkeleton() {
	const { t } = useTranslation();
	return (
		<div role="status" aria-label={t('state_loading')} className={styles.tiles}>
			{Array.from({ length: 6 }, (_, index) => (
				<div key={index}>
					<div className={styles.coverSkeleton}>
						<Skeleton height="100%" />
					</div>
					<Skeleton width="64%" height={12} />
				</div>
			))}
		</div>
	);
}
