import { coverIdentity, songCover, type CoverSong, type SongCover } from '../../domain/song-cover';
import { Artwork } from '../../ui';
import styles from './cover-mosaic.module.css';

const quarters = 4;

function distinctCovers(songs: readonly CoverSong[]): readonly SongCover[] {
	return Array.from(new Map(songs.map(songCover).map((cover) => [coverIdentity(cover), cover])).values());
}

export function CoverMosaic({ name, songs }: { name: string; songs: readonly CoverSong[] | null }) {
	if (!songs) return <span className={styles.pending} />;
	const covers = distinctCovers(songs);
	if (covers.length < quarters) return <Artwork {...(covers.find(({ src }) => src) ?? covers[0] ?? { name })} size="fill" />;
	return (
		<span className={styles.mosaic}>
			{covers.slice(0, quarters).map((cover) => (
				<Artwork key={coverIdentity(cover)} {...cover} size="fill" cut="mini" />
			))}
		</span>
	);
}
