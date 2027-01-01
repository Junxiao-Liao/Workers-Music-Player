import { useEffect, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { Button, elementScroller, EmptyState, IconButton, rangeKeeping, rowShift, useRowReorder, useUndoToast } from '../../ui';
import { CloseGlyph } from '../../ui/icon/glyphs';
import { isPlayingOf } from './playback';
import { queueSlice, type QueueLook } from './queue-view';
import { QueueRow } from './QueueRow';
import styles from './queue.module.css';
import { useClearQueue } from './useClearQueue';

const rowHeights: Readonly<Record<QueueLook, number>> = { panel: 56, stage: 62 };
const fadedEnd = 40;

type QueueListProps = { items: readonly PlayerQueueItem[]; start: number; look: QueueLook };

function QueueList({ items, start, look }: QueueListProps) {
	const rowHeight = rowHeights[look];
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const currentItemId = usePlayerStore((state) => state.currentItemId);
	const playing = usePlayerStore(isPlayingOf);
	const { playItem, togglePlay, removeItem, insertTrack, moveItem } = usePlayerStore.getState();
	const scroller = useRef<HTMLDivElement>(null);
	const queueScroller = useMemo(() => elementScroller(scroller), []);
	const { drag, handleProps } = useRowReorder({ scroller: queueScroller, count: items.length, rowHeight, onMove: (itemId, to) => moveItem(itemId, start + to) });
	const firstShown = Math.max(0, items.findIndex((item) => item.id === currentItemId));
	const virtualizer = useVirtualizer({
		count: items.length,
		getScrollElement: () => scroller.current,
		getItemKey: (index) => items[index]?.id ?? index,
		estimateSize: () => rowHeight,
		initialOffset: firstShown * rowHeight,
		overscan: 6,
		paddingEnd: fadedEnd,
		rangeExtractor: rangeKeeping(drag?.from)
	});

	useEffect(() => {
		scroller.current?.scrollTo({ top: firstShown * rowHeight });
	}, [currentItemId]);

	const remove = (item: PlayerQueueItem, index: number) => {
		removeItem(item.id);
		undoable(t('queue_removed'), () => insertTrack(item.track, start + index));
	};
	const step = (item: PlayerQueueItem, index: number) => (offset: 1 | -1) => {
		const target = index + offset;
		if (target < 0 || target >= items.length) return;
		moveItem(item.id, start + target);
		virtualizer.scrollToIndex(target);
	};

	return (
		<div ref={scroller} className={styles.scroller}>
			<ul aria-label={t('queue_title')} className={styles.rows} style={{ height: virtualizer.getTotalSize(), minHeight: `calc(100% + ${firstShown * rowHeight}px)` }}>
				{virtualizer.getVirtualItems().map(({ index, key }) => {
					const item = items[index];
					if (!item) return null;
					const current = item.id === currentItemId;
					return (
						<QueueRow
							key={key}
							look={look}
							item={item}
							index={index}
							count={items.length}
							offset={index * rowHeight + rowShift(index, drag, rowHeight)}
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

type QueueViewProps = { look: 'stage'; onClose?: never } | { look: 'panel'; onClose: () => void };

export function QueueView({ look, onClose }: QueueViewProps) {
	const { t } = useTranslation();
	const queue = usePlayerStore((state) => state.queue);
	const currentItemId = usePlayerStore((state) => state.currentItemId);
	const slice = queueSlice(look, queue, currentItemId);
	const clear = useClearQueue();
	return (
		<div className={styles.view} data-look={look}>
			<div className={styles.header}>
				<h2 className={styles.heading}>{t(look === 'stage' ? 'queue_up_next' : 'queue_title')}</h2>
				{slice.items.length > 0 ? (
					<Button size="small" variant="ghost" onClick={clear}>
						{t('queue_clear')}
					</Button>
				) : null}
				{onClose ? <IconButton size="small" label={t('ui_close')} icon={CloseGlyph} onClick={onClose} /> : null}
			</div>
			{slice.items.length > 0 ? <QueueList {...slice} look={look} /> : <EmptyState message={t('queue_empty')} />}
		</div>
	);
}
