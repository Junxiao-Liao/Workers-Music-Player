import { useState } from 'react';
import { cx } from '../lib/cx';
import styles from './artwork.module.css';

type ArtworkProps = {
	src?: string | null | undefined;
	name: string;
	alt?: string;
	size?: number | 'fill';
};

const initialOf = (name: string): string => (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? '').toLocaleUpperCase();

export function Artwork({ src, name, alt = '', size = 32 }: ArtworkProps) {
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const width = size === 'fill' ? '100%' : size;
	const image = src && src !== failedSrc ? src : null;
	return (
		<span
			className={cx(styles.artwork, (size === 'fill' || size > 80) && styles.large)}
			style={{ width }}
			{...(!image && alt ? { role: 'img', 'aria-label': alt } : {})}
		>
			{image ? (
				<img src={image} alt={alt} loading="lazy" decoding="async" className={styles.image} onError={() => setFailedSrc(image)} />
			) : (
				<span aria-hidden data-initial={initialOf(name)} className={styles.sleeve} />
			)}
		</span>
	);
}
