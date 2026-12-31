import { useEffect, useRef } from 'react';
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import { useTranslation } from 'react-i18next';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { Button, EmptyState, IconButton, Numeric, useUndoToast } from '../../ui';
import { CloseGlyph } from '../../ui/icon/glyphs';
import { isPlayingOf } from './playback';
import { QueueRow } from './QueueRow';
import styles from './queue.module.css';
import { rowOffset, useQueueReorder } from './useQueueReorder';

const rowHeight = 56;

const rangeKeeping = (kept: number | undefined) => (range: Range) => {
	const visible = defaultRangeExtractor(range);
	return kept === undefined || visible.includes(kept) ? visible : [...visible, kept].sort((a, b) => a - b);
};

function QueueList({ queue }: { queue: readonly PlayerQueueItem[] }) {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const currentItemId = usePlayerStore((state) => state.currentItemId);
	const playing = usePlayerStore(isPlayingOf);
	const { playItem, togglePlay, removeItem, insertTrack, moveItem } = usePlayerStore.getState();
	const scroller = useRef<HTMLDivElement>(null);
	const { drag, handleProps } = useQueueReorder({ scroller, count: queue.length, rowHeight, onMove: moveItem });
	const currentIndex = queue.findIndex((item) => item.id === currentItemId);
	const virtualizer = useVirtualizer({
		count: queue.length,
		getScrollElement: () => scroller.current,
		getItemKey: (index) => queue[index]?.id ?? index,
		estimateSize: () => rowHeight,
		initialOffset: Math.max(0, currentIndex) * rowHeight,
		overscan: 6,
		rangeExtractor: rangeKeeping(drag?.from)
	});

	useEffect(() => {
		scroller.current?.scrollTo({ top: Math.max(0, currentIndex) * rowHeight });
	}, []);

	const remove = (item: PlayerQueueItem, index: number) => {
		removeItem(item.id);
		undoable(t('queue_removed'), () => insertTrack(item.track, index));
	};
	const step = (item: PlayerQueueItem, index: number) => (offset: 1 | -1) => {
		const target = index + offset;
		if (target < 0 || target >= queue.length) return;
		moveItem(item.id, target);
		virtualizer.scrollToIndex(target);
	};

	return (
		<div ref={scroller} className={styles.scroller}>
			<ul aria-label={t('queue_title')} className={styles.rows} style={{ height: virtualizer.getTotalSize() }}>
				{virtualizer.getVirtualItems().map(({ index, key }) => {
					const item = queue[index];
					if (!item) return null;
					const current = item.id === currentItemId;
					return (
						<QueueRow
							key={key}
							item={item}
							index={index}
							count={queue.length}
							offset={rowOffset(index, drag, rowHeight)}
							current={current}
							playing={playing}
							dragging={drag?.id === item.id}
							settling={drag !== null && drag.id !== item.id}
							handleProps={handleProps(item.id, index)}
							onPlay={() => (current ? togglePlay() : playItem(item.id))}
							onRemove={() => remove(item, index)}
							onStep={step(item, index)}
						/>
					);
				})}
			</ul>
		</div>
	);
}

function useClearQueue() {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	return () => {
		const { queue, currentItemId, positionMs, status, clearQueue, setQueue } = usePlayerStore.getState();
		const songs = queue.map((item) => item.track);
		const index = Math.max(
			0,
			queue.findIndex((item) => item.id === currentItemId)
		);
		clearQueue();
		undoable(t('queue_cleared'), () => setQueue(songs, index, status === 'playing', positionMs));
	};
}

export function QueueView({ onClose }: { onClose?: () => void }) {
	const { t } = useTranslation();
	const queue = usePlayerStore((state) => state.queue);
	const clear = useClearQueue();
	return (
		<div className={styles.view}>
			<div className={styles.header}>
				<h2 className={styles.heading}>{t('queue_title')}</h2>
				{queue.length > 0 ? (
					<>
						<span className={styles.count}>
							<Numeric>{queue.length}</Numeric>
						</span>
						<Button size="small" variant="ghost" onClick={clear}>
							{t('queue_clear')}
						</Button>
					</>
				) : null}
				{onClose ? <IconButton label={t('ui_close')} icon={CloseGlyph} onClick={onClose} /> : null}
			</div>
			{queue.length > 0 ? <QueueList queue={queue} /> : <EmptyState message={t('queue_empty')} />}
		</div>
	);
}
