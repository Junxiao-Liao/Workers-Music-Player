import type { PlayerQueueItem, PlayerState } from '../../stores/player/types';

export type QueueLook = 'panel' | 'stage';

type QueueSlice = { items: readonly PlayerQueueItem[]; start: number };

export const currentIndexOf = ({ queue, currentItemId }: Pick<PlayerState, 'queue' | 'currentItemId'>): number =>
	queue.findIndex((item) => item.id === currentItemId);

export const hasUpcoming = (state: Pick<PlayerState, 'queue' | 'currentItemId'>): boolean => currentIndexOf(state) < state.queue.length - 1;

export function queueSlice(look: QueueLook, queue: readonly PlayerQueueItem[], currentItemId: string | null): QueueSlice {
	const start = look === 'stage' ? queue.findIndex((item) => item.id === currentItemId) + 1 : 0;
	return { items: start === 0 ? queue : queue.slice(start), start };
}
