import { useEffect } from 'react';
import type { TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { loadSongLyrics, useSongLyricsStore } from '../../stores/player/song-lyrics';
import { Button, EmptyState, SkeletonRows } from '../../ui';
import styles from './lyrics.module.css';
import { SyncedLyrics } from './SyncedLyrics';

function useSongLyrics(song: TrackDto) {
	const entry = useSongLyricsStore((entries) => entries[song.id]);
	const missing = entry === undefined;
	useEffect(() => {
		if (missing) loadSongLyrics(song);
	}, [missing, song]);
	return entry;
}

export function LyricsView({ song }: { song: TrackDto }) {
	const { t } = useTranslation();
	const entry = useSongLyrics(song);
	if (!entry || entry.phase === 'loading') return <SkeletonRows count={5} />;
	if (entry.phase === 'failed') {
		return (
			<div role="alert" className={styles.failed}>
				<EmptyState message={t('lyrics_failed')} action={<Button onClick={() => loadSongLyrics(song)}>{t('state_retry')}</Button>} />
			</div>
		);
	}
	switch (entry.lyrics.kind) {
		case 'none':
			return <EmptyState message={t('lyrics_status_none')} />;
		case 'plain':
			return (
				<div className={styles.plain} tabIndex={0} role="region" aria-label={t('lyrics_title')}>
					<p className={styles.verses}>{entry.lyrics.text}</p>
				</div>
			);
		case 'synced':
			return <SyncedLyrics cues={entry.lyrics.cues} />;
	}
}
