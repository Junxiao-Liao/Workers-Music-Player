import { useState } from 'react';
import styles from './artwork.module.css';
import type { SleeveCut } from './sleeve/choose-design';
import { Sleeve } from './sleeve/Sleeve';

export type Cover = {
	src?: string | null | undefined;
	name: string;
	artist?: string | null | undefined;
};

type ArtworkSize = number | 'fill';

type ArtworkProps = Cover & {
	alt?: string;
	size?: ArtworkSize;
	cut?: SleeveCut | undefined;
};

const largestMini = 100;

function MissingCover({ name, artist, size, cut }: Omit<Cover, 'src'> & { size: ArtworkSize; cut: SleeveCut | undefined }) {
	if (cut) return <Sleeve title={name} artist={artist} cut={cut} />;
	if (size !== 'fill') return <Sleeve title={name} artist={artist} cut={size <= largestMini ? 'mini' : 'full'} />;
	return (
		<>
			<Sleeve title={name} artist={artist} cut="full" className={styles.whenLarge} />
			<Sleeve title={name} artist={artist} cut="mini" className={styles.whenSmall} />
		</>
	);
}

export function Artwork({ src, name, artist, alt = '', size = 40, cut }: ArtworkProps) {
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const image = src && src !== failedSrc ? src : null;
	return (
		<span
			className={styles.artwork}
			style={{ width: size === 'fill' ? '100%' : size }}
			{...(!image && alt ? { role: 'img', 'aria-label': alt } : {})}
		>
			{image ? (
				<img src={image} alt={alt} loading="lazy" decoding="async" className={styles.image} onError={() => setFailedSrc(image)} />
			) : (
				<MissingCover name={name} artist={artist} size={size} cut={cut} />
			)}
		</span>
	);
}
