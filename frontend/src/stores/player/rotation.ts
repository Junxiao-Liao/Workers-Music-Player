import type { PlayerQueueItem } from './types';

export function rotated<T>(entries: readonly T[], steps: number): T[] {
	if (entries.length === 0) return [];
	const start = ((steps % entries.length) + entries.length) % entries.length;
	return [...entries.slice(start), ...entries.slice(0, start)];
}

export const rotatedTo = (queue: readonly PlayerQueueItem[], itemId: string | null): PlayerQueueItem[] =>
	rotated(queue, Math.max(0, queue.findIndex((item) => item.id === itemId)));
