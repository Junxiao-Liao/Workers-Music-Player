import { rotatedTo } from './rotation';
import type { PlayerQueueItem } from './types';

export const inserted = <T>(entries: readonly T[], index: number, additions: readonly T[]): T[] => [
	...entries.slice(0, index),
	...additions,
	...entries.slice(index)
];

export function moved(queue: readonly PlayerQueueItem[], itemId: string, targetIndex: number): PlayerQueueItem[] {
	const item = queue.find((entry) => entry.id === itemId);
	if (!item) return [...queue];
	const others = queue.filter((entry) => entry !== item);
	return inserted(others, Math.min(targetIndex, others.length), [item]);
}

function putBack(queue: readonly PlayerQueueItem[], before: readonly PlayerQueueItem[], item: PlayerQueueItem): PlayerQueueItem[] {
	const present = new Set(queue.map(({ id }) => id));
	if (present.has(item.id)) return [...queue];
	const neighbour = rotatedTo(before, item.id).reverse().find(({ id }) => present.has(id));
	const index = neighbour ? queue.findIndex(({ id }) => id === neighbour.id) + 1 : queue.length;
	return inserted(queue, index, [item]);
}

export const withPutBack = (
	queue: readonly PlayerQueueItem[],
	before: readonly PlayerQueueItem[],
	removed: readonly PlayerQueueItem[]
): PlayerQueueItem[] => removed.reduce<PlayerQueueItem[]>((restored, item) => putBack(restored, before, item), [...queue]);
