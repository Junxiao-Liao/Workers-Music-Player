import { useId, type ReactNode } from 'react';
import page from '../../styles/page.module.css';
import styles from './settings.module.css';

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
	const id = useId();
	return (
		<section aria-labelledby={id} className={styles.group}>
			<h2 id={id} className={page.heading}>
				{title}
			</h2>
			<div className={styles.plate}>{children}</div>
		</section>
	);
}
