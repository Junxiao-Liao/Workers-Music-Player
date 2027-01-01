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
	item: PlayerQueueItem;
	index: number;
	count: number;
	artSize: number;
	current: boolean;
	playing: boolean;
	handleProps: ComponentProps<'button'>;
	onPlay: () => void;
	onRemove: () => void;
	onStep: (step: 1 | -1) => void;
};

export function QueueRow({ item, index, count, artSize, current, playing, handleProps, onPlay, onRemove, onStep }: QueueRowProps) {
	const { t } = useTranslation();
	const song = item.track;
	return (
		<div role="listitem" className={styles.row} aria-setsize={count} aria-posinset={index + 1} aria-current={current || undefined}>
			<button type="button" className={styles.song} onClick={onPlay}>
				<SongArtwork song={song} size={artSize} current={current} playing={playing} />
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
		</div>
	);
}
