import type { ComponentProps } from 'react';
import { SongArtwork } from '../../features/songs/SongArtwork';
import { artistNames } from '../../features/songs/song-text';
import { useTranslation } from '../../i18n/useTranslation';
import type { PlayerQueueItem } from '../../stores/player/types';
import { IconButton, ReorderHandle } from '../../ui';
import { CloseGlyph } from '../../ui/icon/glyphs';
import { formatDuration } from './format';
import styles from './queue.module.css';

type QueueRowProps = {
	look: 'panel' | 'stage';
	item: PlayerQueueItem;
	index: number;
	count: number;
	offset: number;
	current: boolean;
	playing: boolean;
	dragging: boolean;
	settling: boolean;
	handleProps: ComponentProps<'button'>;
	onPlay: () => void;
	onRemove: () => void;
	onStep: (step: 1 | -1) => void;
};

export function QueueRow({ look, item, index, count, offset, current, playing, dragging, settling, handleProps, onPlay, onRemove, onStep }: QueueRowProps) {
	const { t } = useTranslation();
	const song = item.track;
	return (
		<li
			className={styles.row}
			aria-setsize={count}
			aria-posinset={index + 1}
			aria-current={current || undefined}
			data-dragging={dragging || undefined}
			data-settling={settling || undefined}
			style={{ transform: `translateY(${offset}px)` }}
		>
			<button type="button" className={styles.song} onClick={onPlay}>
				<SongArtwork song={song} size={look === 'stage' ? 44 : 40} current={current} playing={playing} />
				<span className={styles.names}>
					<span className={styles.title}>{song.title}</span>
					<span className={styles.artists}>{artistNames(song)}</span>
				</span>
			</button>
			<div className={styles.actions}>
				<IconButton size="small" label={t('queue_remove')} icon={CloseGlyph} onClick={onRemove} />
				{current ? null : <ReorderHandle label={t('queue_move', { title: song.title })} onStep={onStep} {...handleProps} />}
			</div>
			<span className={styles.duration}>{formatDuration(song.durationMs)}</span>
		</li>
	);
}
