import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TrackDto } from '../../api/client';
import { useTrackQuery } from '../../queries/tracks';
import { usePlayerStore } from '../../stores/player/player-store';
import { EmptyState, ErrorLine, SkeletonRows } from '../../ui';
import { activeLineIndex, parseSyncedLrc, type LrcLine } from './lyrics';
import styles from './lyrics.module.css';
import { useFollowedLine } from './useFollowedLine';

function SyncedLyrics({ lines }: { lines: readonly LrcLine[] }) {
	const activeIndex = usePlayerStore((state) => activeLineIndex(lines, state.positionMs));
	const { scroller, holdFollowing, resumeFollowing } = useFollowedLine(activeIndex);
	const jump = (timeMs: number) => {
		const { seek, status, play } = usePlayerStore.getState();
		resumeFollowing();
		seek(timeMs);
		if (status !== 'playing') play();
	};
	return (
		<div ref={scroller} className={styles.synced} onWheel={holdFollowing} onTouchMove={holdFollowing}>
			{lines.map((line, index) =>
				line.text.trim() ? (
					<button
						key={`${line.timeMs}-${index}`}
						type="button"
						className={styles.line}
						data-line={index}
						aria-current={index === activeIndex || undefined}
						onClick={() => jump(line.timeMs)}
					>
						{line.text}
					</button>
				) : (
					<span key={`${line.timeMs}-${index}`} aria-hidden className={styles.gap} data-line={index} />
				)
			)}
		</div>
	);
}

export function LyricsView({ song }: { song: TrackDto }) {
	const { t } = useTranslation();
	const missing = !song.lyricsLrc && song.lyricsStatus !== 'none';
	const detail = useTrackQuery(song.id, missing);
	const { lyricsLrc, lyricsStatus } = song.lyricsLrc ? song : (detail.data ?? song);
	const lines = useMemo(() => (lyricsStatus === 'synced' && lyricsLrc ? parseSyncedLrc(lyricsLrc) : []), [lyricsStatus, lyricsLrc]);

	if (missing && detail.isPending) return <SkeletonRows count={5} />;
	if (missing && detail.isError) return <ErrorLine message={t('state_error')} onRetry={() => void detail.refetch()} />;
	if (!lyricsLrc) return <EmptyState message={t('lyrics_status_none')} />;
	if (lines.length > 0) return <SyncedLyrics lines={lines} />;
	return <p className={styles.plain}>{lyricsLrc}</p>;
}
