import type { PlayerQueueItem, PlayerState } from '../../stores/player/types';

export type QueueLook = 'panel' | 'stage';

export type QueueSlice = { items: readonly PlayerQueueItem[]; start: number };

const playingCount = (currentItemId: string | null): number => (currentItemId === null ? 0 : 1);

export const hasUpcoming = ({ queue, currentItemId }: Pick<PlayerState, 'queue' | 'currentItemId'>): boolean => queue.length > playingCount(currentItemId);

export function queueSlice(look: QueueLook, queue: readonly PlayerQueueItem[], currentItemId: string | null): QueueSlice {
	const start = look === 'stage' ? playingCount(currentItemId) : 0;
	return { items: start === 0 ? queue : queue.slice(start), start };
}
