import type { ComponentProps, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SongArtwork } from '../../features/songs/SongArtwork';
import { artistNames } from '../../features/songs/song-text';
import type { PlayerQueueItem } from '../../stores/player/types';
import { Icon, IconButton } from '../../ui';
import { CloseGlyph, DragGlyph } from '../../ui/icon/glyphs';
import { formatDuration } from './format';
import styles from './queue.module.css';

type QueueRowProps = {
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

const keySteps: Readonly<Record<string, 1 | -1>> = { ArrowUp: -1, ArrowDown: 1 };

export function QueueRow({ item, index, count, offset, current, playing, dragging, settling, handleProps, onPlay, onRemove, onStep }: QueueRowProps) {
	const { t } = useTranslation();
	const song = item.track;
	const stepWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
		const step = keySteps[event.key];
		if (!step) return;
		event.preventDefault();
		event.stopPropagation();
		onStep(step);
		const handle = event.currentTarget;
		requestAnimationFrame(() => handle.focus());
	};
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
			<button
				type="button"
				className={styles.handle}
				aria-label={t('queue_move', { title: song.title })}
				data-base-ui-swipe-ignore=""
				onKeyDown={stepWithKeys}
				{...handleProps}
			>
				<Icon glyph={DragGlyph} size={16} />
			</button>
			<button type="button" className={styles.song} onClick={onPlay}>
				<SongArtwork song={song} size={40} current={current} playing={playing} />
				<span className={styles.names}>
					<span className={styles.title}>{song.title}</span>
					<span className={styles.artists}>{artistNames(song)}</span>
				</span>
				<span className={styles.duration}>{formatDuration(song.durationMs)}</span>
			</button>
			<IconButton size="small" label={t('queue_remove')} icon={CloseGlyph} onClick={onRemove} />
		</li>
	);
}
