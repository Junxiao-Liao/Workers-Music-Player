import { prepareAudioStream } from './prepared-audio';
import { loadSongLyrics } from './song-lyrics';
import { currentItemOf, type PlayerAccess } from './types';

export type UpNext = ReturnType<typeof createUpNext>;
export type QueueDirection = 1 | -1;

export function createUpNext({ getState }: PlayerAccess) {
	let shuffled: { currentItemId: string; nextItemId: string } | null = null;

	function shuffledIndex(current: number) {
		const { queue, currentItemId } = getState();
		if (shuffled?.currentItemId === currentItemId) {
			const preparedIndex = queue.findIndex((item) => item.id === shuffled?.nextItemId);
			if (preparedIndex >= 0 && preparedIndex !== current) return preparedIndex;
		}
		const choices = queue.map((_, index) => index).filter((index) => index !== current);
		const next = choices[Math.floor(Math.random() * choices.length)] ?? -1;
		const item = queue[next];
		shuffled = currentItemId && item ? { currentItemId, nextItemId: item.id } : null;
		return next;
	}

	function peekIndex(direction: QueueDirection, wrap: boolean) {
		const { queue, currentItemId, shuffle } = getState();
		if (queue.length === 0) return -1;
		const current = queue.findIndex((item) => item.id === currentItemId);
		if (shuffle && direction === 1 && queue.length > 1) return shuffledIndex(current);
		const next = current + direction;
		if (next >= 0 && next < queue.length) return next;
		return wrap ? (next + queue.length) % queue.length : -1;
	}

	function prepare() {
		const state = getState();
		const current = currentItemOf(state);
		if (current) loadSongLyrics(current.track);
		if (!state.autoPlayNext || state.repeatMode === 'one') return;
		const next = state.queue[peekIndex(1, state.repeatMode === 'all')];
		if (!next) return;
		prepareAudioStream(next.track);
		loadSongLyrics(next.track);
	}

	return {
		peekIndex,
		prepare,
		refresh: () => {
			const { status, pendingPlay } = getState();
			if (status === 'playing' || status === 'loading' || pendingPlay) prepare();
		},
		reshuffle: () => {
			shuffled = null;
		}
	};
}
