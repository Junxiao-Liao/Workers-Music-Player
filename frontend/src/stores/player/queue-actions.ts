import type { TrackDto } from '../../api/client';
import type { AudioEngine } from './audio-engine';
import { createQueueItemId } from './id';
import type { NowPlaying } from './now-playing';
import { inserted, moved, withPutBack } from './queue-edits';
import { rotated, rotatedTo } from './rotation';
import { isCutCopy, type ServerSync } from './server-sync';
import { withWaitingMixed } from './shuffled-order';
import { forgetSongLyrics } from './song-lyrics';
import type { SongStart } from './song-start';
import type { PlayerAccess, PlayerQueueItem, PlayerState, QueueActions } from './types';
import type { UpNext } from './up-next';

type QueueParts = { engine: AudioEngine; nowPlaying: NowPlaying; startWith: SongStart; upNext: UpNext; sync: ServerSync };

const emptyPlayback: Partial<PlayerState> = { queue: [], currentItemId: null, status: 'idle', positionMs: 0, durationMs: 0, pendingPlay: false };

const makeItems = (tracks: readonly TrackDto[]): PlayerQueueItem[] =>
	tracks.map((track) => ({ id: createQueueItemId(), track, addedAt: new Date().toISOString() }));

const clampIndex = (index: number, length: number) => Math.max(0, Math.min(index, length - 1));

export function createQueueActions({ getState, setState }: PlayerAccess, { engine, nowPlaying, startWith, upNext, sync }: QueueParts): QueueActions {
	const startChosen: SongStart = (queue, options) => {
		sync.takeLocalControl();
		startWith(queue, options);
	};

	const changeWaiting = (queue: PlayerQueueItem[]) => {
		sync.takeLocalControl();
		setState({ queue });
		upNext.refresh();
		sync.schedule();
	};

	const changeQueue = (queue: PlayerQueueItem[]) => {
		if (getState().currentItemId) changeWaiting(queue);
		else startChosen(queue, { autoplay: false });
	};

	const clearQueue = () => {
		sync.takeLocalControl();
		engine.stop();
		setState(emptyPlayback);
		sync.schedule();
	};

	const keepOnly = (kept: (item: PlayerQueueItem) => boolean) => {
		const { queue, currentItemId, status } = getState();
		const rest = queue.filter(kept);
		if (rest.length === queue.length) return;
		if (rest.length === 0) clearQueue();
		else if (rest.some((item) => item.id === currentItemId)) changeWaiting(rest);
		else startChosen(rest, { autoplay: status === 'playing' || status === 'loading' });
	};

	return {
		playTracks: (tracks, startIndex = 0, startPositionMs) => getState().setQueue(tracks, startIndex, true, startPositionMs),

		setQueue: (tracks, startIndex = 0, autoplay = true, startPositionMs) => {
			if (tracks.length === 0) return;
			const queue = rotated(makeItems(tracks), clampIndex(startIndex, tracks.length));
			const { shuffle } = getState();
			setState({ orderBeforeShuffle: shuffle ? queue.map((item) => item.id) : [] });
			startChosen(shuffle ? withWaitingMixed(queue) : queue, { autoplay, positionMs: startPositionMs });
		},

		enqueueTracks: (tracks, position = 'end') => {
			if (tracks.length === 0) return;
			const { queue } = getState();
			changeQueue(inserted(queue, position === 'next' ? 1 : queue.length, makeItems(tracks)));
		},

		playItem: (itemId) => {
			const { queue } = getState();
			if (queue.some((item) => item.id === itemId)) startChosen(rotatedTo(queue, itemId), { autoplay: true });
		},

		removeItem: (itemId) => keepOnly((item) => item.id !== itemId),

		removeTracks: (trackIds) => {
			const removed = new Set(trackIds);
			keepOnly((item) => !removed.has(item.track.id));
		},

		restoreItems: (before, removed) => changeQueue(withPutBack(getState().queue, before, removed)),

		restoreQueue: (queue, positionMs, autoplay) => startChosen(queue, { autoplay, positionMs }),

		amendTrack: (trackId, changes) => {
			forgetSongLyrics(trackId);
			const { queue } = getState();
			if (!queue.some((item) => item.track.id === trackId)) return;
			setState({ queue: queue.map((item) => (item.track.id === trackId ? { ...item, track: { ...item.track, ...changes } } : item)) });
			upNext.refresh();
			if (engine.element()?.paused === false) nowPlaying.showCard();
		},

		moveItem: (itemId, targetIndex) => {
			const { queue, currentItemId } = getState();
			if (itemId !== currentItemId) changeWaiting(moved(queue, itemId, Math.max(currentItemId ? 1 : 0, targetIndex)));
		},

		clearQueue,

		hydrateQueue: (serverQueue, currentItemId, savedPositionMs) => {
			if (!sync.acceptsServerQueue()) return;
			const local = getState();
			const serverOrder = rotatedTo(serverQueue, currentItemId);
			const queue = isCutCopy(serverOrder, local.queue) ? local.queue : serverOrder;
			const positionMs = local.currentItemId === currentItemId && local.positionMs > 0 ? local.positionMs : savedPositionMs;
			setState({ queue, currentItemId, status: currentItemId ? 'paused' : 'idle', positionMs, pendingPlay: false });
			engine.restoreCurrent();
		}
	};
}
