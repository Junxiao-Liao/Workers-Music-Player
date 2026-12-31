import type { TrackDto } from '../../api/client';
import { SongArtwork } from '../songs/SongArtwork';
import { artistNames } from '../songs/song-text';
import { useSongPlayback } from '../songs/useSongPlayback';
import styles from './home.module.css';

export function SongTiles({ songs }: { songs: readonly TrackDto[] }) {
	const { isCurrent, playing, toggle } = useSongPlayback();
	return (
		<ul className={styles.tiles}>
			{songs.map((song, index) => {
				const current = isCurrent(song.id);
				return (
					<li key={song.id}>
						<button type="button" data-song data-current={current || undefined} className={styles.tile} onClick={() => toggle(songs, index)}>
							<SongArtwork song={song} size="fill" current={current} playing={playing} />
							<span className={styles.title}>{song.title}</span>
							<span className={styles.detail}>{artistNames(song)}</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}
