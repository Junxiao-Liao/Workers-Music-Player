import { Skeleton, SkeletonRows } from '../../../ui';
import styles from './storage.module.css';

export function StorageSkeleton() {
	return (
		<>
			<div className={styles.meterSkeleton}>
				<Skeleton width={220} height={30} />
				<Skeleton height={6} />
			</div>
			<SkeletonRows count={6} />
		</>
	);
}
