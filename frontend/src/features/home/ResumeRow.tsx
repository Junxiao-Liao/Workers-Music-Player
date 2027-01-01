import { useTranslation } from '../../i18n/useTranslation';
import { Numeric } from '../../ui';
import { SongArtwork } from '../songs/SongArtwork';
import { artistNames } from '../songs/song-text';
import type { ResumeEntry } from './ContinueListening';
import styles from './resume.module.css';
import { useResume } from './useResume';

export function ResumeRow(entry: ResumeEntry) {
	const { track } = entry;
	const { t } = useTranslation();
	const { current, playing, toggle, minutesLeft } = useResume(entry);
	return (
		<button type="button" data-song data-current={current || undefined} className={styles.row} onClick={toggle}>
			<span className={styles.rowCover}>
				<SongArtwork song={track} size="fill" look="veil" current={current} playing={playing} />
			</span>
			<span className={styles.rowText}>
				<span className={styles.rowTitle}>{track.title}</span>
				<span className={styles.rowArtist}>{artistNames(track)}</span>
			</span>
			{minutesLeft ? (
				<span className={styles.rowRemaining}>
					<Numeric>{t('home_minutes_left', { count: minutesLeft })}</Numeric>
				</span>
			) : null}
		</button>
	);
}
