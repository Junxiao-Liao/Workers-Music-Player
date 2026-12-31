import type { ReactNode } from 'react';
import styles from './feedback.module.css';

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
	return (
		<div className={styles.empty}>
			<p className={styles.message}>{message}</p>
			{action}
		</div>
	);
}
