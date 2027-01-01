import { useLayoutEffect, useRef } from 'react';
import type { TrackDto } from '../../api/client';
import { SongArtwork } from './SongArtwork';
import { artistNames } from './song-text';
import styles from './song-tiles.module.css';
import { useSongPlayback } from './useSongPlayback';

export function SongTiles({ songs }: { songs: readonly TrackDto[] }) {
	const { isCurrent, playing, toggle } = useSongPlayback();
	const row = useRef<HTMLUListElement>(null);
	const atStart = useRef(true);
	const firstId = songs[0]?.id;

	useLayoutEffect(() => {
		if (atStart.current) row.current?.scrollTo({ left: 0, behavior: 'instant' });
	}, [firstId]);

	return (
		<div className={styles.shelf}>
			<ul
				ref={row}
				className={styles.tiles}
				onScroll={({ currentTarget }) => {
					atStart.current = currentTarget.scrollLeft < 8;
				}}
			>
				{songs.map((song, index) => {
					const current = isCurrent(song.id);
					return (
						<li key={song.id}>
							<button type="button" data-song data-current={current || undefined} className={styles.tile} onClick={() => toggle(songs, index)}>
								<span className={styles.cover}>
									<SongArtwork song={song} size="fill" current={current} playing={playing} />
								</span>
								<span className={styles.title}>{song.title}</span>
								<span className={styles.detail}>{artistNames(song)}</span>
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
