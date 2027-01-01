import type { PlayerQueueItem } from './types';

export type FailedSongs = ReturnType<typeof createFailedSongs>;

export function createFailedSongs() {
	const failedItems = new Set<string>();
	return {
		add: (item: PlayerQueueItem) => {
			failedItems.add(item.id);
		},
		includeAll: (queue: readonly PlayerQueueItem[]) => queue.every((item) => failedItems.has(item.id)),
		forget: () => failedItems.clear()
	};
}
