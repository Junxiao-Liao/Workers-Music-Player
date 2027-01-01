import type { ReactNode } from 'react';
import styles from './screen-header.module.css';

export function ScreenHeader({ title, children }: { title: string; children?: ReactNode }) {
	return (
		<header className={styles.header}>
			<h1 className={styles.title}>{title}</h1>
			{children ? <div className={styles.tools}>{children}</div> : null}
		</header>
	);
}
