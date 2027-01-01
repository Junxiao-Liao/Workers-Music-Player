import type { PlayerQueueItem } from './types';

const syncDelayMs = 250;
export const syncedSongLimit = 200;

export type ServerSync = ReturnType<typeof createServerSync>;

export const isCutCopy = (serverQueue: readonly PlayerQueueItem[], localQueue: readonly PlayerQueueItem[]): boolean =>
	serverQueue.length === syncedSongLimit &&
	localQueue.length > syncedSongLimit &&
	serverQueue.every((item, index) => item.id === localQueue[index]?.id);

export function createServerSync() {
	let send: (() => Promise<unknown>) | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let enabled = false;
	let locallyControlled = false;
	let sending = false;
	let changedMeanwhile = false;

	async function sendLatest() {
		if (sending) {
			changedMeanwhile = true;
			return;
		}
		sending = true;
		try {
			do {
				changedMeanwhile = false;
				await send?.();
			} while (changedMeanwhile);
		} finally {
			sending = false;
		}
	}

	function schedule() {
		if (!send || !enabled) return;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			void sendLatest();
		}, syncDelayMs);
	}

	return {
		schedule,
		configure: (sync: () => Promise<unknown>) => {
			send = sync;
		},
		takeLocalControl: () => {
			if (!enabled) locallyControlled = true;
			enabled = true;
		},
		acceptsServerQueue: () => {
			enabled = true;
			if (locallyControlled) schedule();
			return !locallyControlled;
		}
	};
}
