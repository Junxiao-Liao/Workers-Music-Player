import type { Ref } from 'react';
import { Link } from 'react-router';
import { useTranslation } from '../../i18n/useTranslation';
import { songCover, type CoverSong } from '../../domain/song-cover';
import { Artwork } from '../../ui';
import styles from './artists.module.css';

type ListedArtist = { id: string; name: string; coverSong: CoverSong | null };

type ArtistGridProps = {
	artists: readonly ListedArtist[];
	ref?: Ref<HTMLUListElement>;
};

export function ArtistGrid({ artists, ref }: ArtistGridProps) {
	const { t } = useTranslation();
	return (
		<ul ref={ref} aria-label={t('artists_title')} className={styles.artists}>
			{artists.map((artist) => (
				<li key={artist.id} className={styles.item}>
					<Link to={`/artists/${artist.id}`} className={styles.artist}>
						<Artwork {...(artist.coverSong ? songCover(artist.coverSong) : { name: artist.name })} size={56} />
						<span className={styles.name}>{artist.name}</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
