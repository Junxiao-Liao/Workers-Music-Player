import { useMemo } from 'react';
import { parseLyrics, type LyricCue } from '../../domain/lyrics';
import { useTranslation } from '../../i18n/useTranslation';
import page from '../../styles/page.module.css';
import styles from './song-details.module.css';

function CueText({ cue, spaced }: { cue: LyricCue; spaced: boolean }) {
	if (cue.kind === 'rest') return null;
	return (
		<p className={styles.verse} data-spaced={spaced || undefined}>
			<span>{cue.text}</span>
			{cue.translation ? <span className={styles.translation}>{cue.translation}</span> : null}
		</p>
	);
}

export function SongLyrics({ source }: { source: string | null }) {
	const { t } = useTranslation();
	const lyrics = useMemo(() => parseLyrics(source), [source]);
	if (lyrics.kind === 'none') return null;
	return (
		<section className={page.section}>
			<h2 className={page.heading}>{t('lyrics_title')}</h2>
			{lyrics.kind === 'plain' ? (
				<p className={styles.lyrics}>{lyrics.text}</p>
			) : (
				<div className={styles.lyrics}>
					{lyrics.cues.map((cue, index) => (
						<CueText key={`${cue.timeMs}-${cue.kind}`} cue={cue} spaced={lyrics.cues[index - 1]?.kind === 'rest'} />
					))}
				</div>
			)}
		</section>
	);
}
