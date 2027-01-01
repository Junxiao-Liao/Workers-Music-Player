import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { useRowReorder, useUndoToast } from '../../ui';
import type { Scroller } from '../../ui/reorder/scroller';
import { isPlayingOf } from './playback';
import type { QueueSlice } from './queue-view';

type QueueRowsInput = QueueSlice & {
	rowHeight: number;
	scroller: Scroller;
	onStepped?: (index: number) => void;
};

export function useQueueRows({ items, start, rowHeight, scroller, onStepped }: QueueRowsInput) {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const currentItemId = usePlayerStore((state) => state.currentItemId);
	const playing = usePlayerStore(isPlayingOf);
	const { playItem, togglePlay, removeItem, restoreItems, moveItem } = usePlayerStore.getState();
	const firstMovable = items[0]?.id === currentItemId ? 1 : 0;
	const { drag, handleProps } = useRowReorder({
		scroller,
		first: firstMovable,
		count: items.length,
		rowHeight,
		onMove: (itemId, to) => moveItem(itemId, start + to)
	});

	const remove = ({ id }: PlayerQueueItem) => {
		const before = usePlayerStore.getState().queue;
		removeItem(id);
		undoable(t('queue_removed'), () => restoreItems(before, before.filter((item) => item.id === id)));
	};

	const step = ({ id }: PlayerQueueItem, index: number, offset: 1 | -1) => {
		const target = index + offset;
		if (target < firstMovable || target >= items.length) return;
		moveItem(id, start + target);
		onStepped?.(target);
	};

	const rowProps = (item: PlayerQueueItem, index: number) => {
		const current = item.id === currentItemId;
		return {
			item,
			index,
			count: items.length,
			current,
			playing,
			handleProps: handleProps(item.id, index),
			onPlay: () => (current ? togglePlay() : playItem(item.id)),
			onRemove: () => remove(item),
			onStep: (offset: 1 | -1) => step(item, index, offset)
		};
	};

	return { currentItemId, drag, rowProps };
}
