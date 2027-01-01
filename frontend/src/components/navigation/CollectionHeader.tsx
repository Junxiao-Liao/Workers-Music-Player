import type { ReactNode } from 'react';
import styles from './collection-header.module.css';

type CollectionHeaderProps = {
	cover: ReactNode;
	title: string;
	description?: string | null;
	facts: ReactNode;
	actions: ReactNode;
};

export function CollectionHeader({ cover, title, description, facts, actions }: CollectionHeaderProps) {
	return (
		<header className={styles.header}>
			<div aria-hidden className={styles.cover}>
				{cover}
			</div>
			<div className={styles.text}>
				<h1 className={styles.title}>{title}</h1>
				{description ? <p className={styles.description}>{description}</p> : null}
				<div className={styles.facts}>{facts}</div>
			</div>
			<div className={styles.actions}>{actions}</div>
		</header>
	);
}
