import type { ReactNode } from 'react';
import { ErrorLine } from '../../ui';
import styles from './settings.module.css';

export function SettingRow({ error, children }: { error?: string | null; children: ReactNode }) {
	return (
		<div className={styles.row}>
			{children}
			{error ? <ErrorLine message={error} /> : null}
		</div>
	);
}
