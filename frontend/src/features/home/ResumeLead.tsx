import { songCover } from '../../domain/song-cover';
import { useTranslation } from '../../i18n/useTranslation';
import { Artwork, Button, Numeric } from '../../ui';
import { PauseGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { artistNames } from '../songs/song-text';
import type { ResumeEntry } from './ContinueListening';
import styles from './resume.module.css';
import { useResume } from './useResume';

export function ResumeLead(entry: ResumeEntry) {
	const { track } = entry;
	const { t } = useTranslation();
	const { current, playing, toggle, share, minutesLeft } = useResume(entry);
	const active = current && playing;
	const action = t(active ? 'player_pause' : 'home_resume');
	return (
		<article className={styles.lead} data-current={current || undefined}>
			<div aria-hidden className={styles.leadCover}>
				<Artwork {...songCover(track)} size="fill" />
			</div>
			<div className={styles.leadText}>
				<h3 className={styles.leadTitle}>{track.title}</h3>
				<p className={styles.leadArtist}>{artistNames(track)}</p>
				<p className={styles.leadAlbum}>{track.album}</p>
				<div className={styles.leadAction}>
					<Button
						variant="primary"
						icon={active ? PauseGlyph : PlayGlyph}
						aria-label={`${action} ${track.title}`}
						onClick={toggle}
					>
						{action}
					</Button>
					{minutesLeft ? <Numeric>{t('home_minutes_left', { count: minutesLeft })}</Numeric> : null}
				</div>
				<span className={styles.rail}>
					<span style={{ width: share }} />
				</span>
			</div>
		</article>
	);
}
