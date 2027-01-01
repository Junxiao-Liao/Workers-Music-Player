import type { ReactNode } from 'react';
import styles from './design-gallery.module.css';

export function GallerySection({ name, children }: { name: string; children: ReactNode }) {
	return (
		<section className={styles.section} aria-label={name}>
			<h2>{name}</h2>
			<div className={styles.content}>{children}</div>
		</section>
	);
}
