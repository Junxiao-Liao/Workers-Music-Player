import type { HomeDto } from '../../api/client';
import { SongArtwork } from '../songs/SongArtwork';
import { artistNames } from '../songs/song-text';
import { useSongPlayback } from '../songs/useSongPlayback';
import styles from './home.module.css';

function playedShare(positionMs: number, durationMs: number | null): string {
	return durationMs ? `${Math.min(100, (positionMs / durationMs) * 100)}%` : '0%';
}

export function ContinueListening({ entries }: { entries: HomeDto['continueListening'] }) {
	const { isCurrent, playing, toggle } = useSongPlayback();
	return (
		<ul className={styles.resumes}>
			{entries.map(({ track, lastPositionMs }) => {
				const current = isCurrent(track.id);
				return (
					<li key={track.id}>
						<button type="button" data-song data-current={current || undefined} className={styles.resume} onClick={() => toggle([track], 0, lastPositionMs)}>
							<SongArtwork song={track} size={56} current={current} playing={playing} />
							<span className={styles.resumeText}>
								<span className={styles.title}>{track.title}</span>
								<span className={styles.detail}>{artistNames(track)}</span>
								<span className={styles.progress}>
									<span className={styles.played} style={{ width: playedShare(lastPositionMs, track.durationMs) }} />
								</span>
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}
