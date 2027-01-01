import { useTranslation } from '../../i18n/useTranslation';
import styles from './feedback.module.css';

type SkeletonProps = { width?: number | string; height?: number | string };

export function Skeleton({ width = '100%', height = 14 }: SkeletonProps) {
	return <span aria-hidden className={styles.skeleton} style={{ width, height }} />;
}

export function SkeletonRows({ count = 8 }: { count?: number }) {
	const { t } = useTranslation();
	return (
		<div role="status" aria-label={t('state_loading')} className={styles.rows}>
			{Array.from({ length: count }, (_, index) => (
				<div key={index} className={styles.row}>
					<Skeleton width="var(--ui-row-art)" height="var(--ui-row-art)" />
					<div className={styles.lines}>
						<Skeleton width={`${22 + ((index * 17) % 24)}%`} height={12} />
						<Skeleton width={`${12 + ((index * 11) % 14)}%`} height={10} />
					</div>
				</div>
			))}
		</div>
	);
}
