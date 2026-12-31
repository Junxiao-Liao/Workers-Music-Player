import { useTranslation } from 'react-i18next';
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
					<Skeleton width={32} height={32} />
					<Skeleton width={`${28 + ((index * 17) % 30)}%`} />
				</div>
			))}
		</div>
	);
}
