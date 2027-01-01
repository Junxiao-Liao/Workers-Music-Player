import type { TrackDto } from '../../api/client';
import type { AudioEngine } from './audio-engine';
import { createQueueItemId } from './id';
import type { NowPlaying } from './now-playing';
import type { ServerSync } from './server-sync';
import { forgetSongLyrics } from './song-lyrics';
import type { PlayerAccess, PlayerQueueItem, PlayerState, QueueActions } from './types';
import type { UpNext } from './up-next';

type QueueParts = { engine: AudioEngine; nowPlaying: NowPlaying; upNext: UpNext; sync: ServerSync };

const emptyPlayback: Partial<PlayerState> = { currentItemId: null, status: 'idle', positionMs: 0, durationMs: 0, pendingPlay: false };

const makeItems = (tracks: readonly TrackDto[]): PlayerQueueItem[] =>
	tracks.map((track) => ({ id: createQueueItemId(), track, addedAt: new Date().toISOString() }));

const inserted = <T>(entries: readonly T[], index: number, additions: readonly T[]): T[] => [...entries.slice(0, index), ...additions, ...entries.slice(index)];

const clampIndex = (index: number, length: number) => Math.max(0, Math.min(index, length - 1));

export function createQueueActions({ getState, setState }: PlayerAccess, { engine, nowPlaying, upNext, sync }: QueueParts): QueueActions {
	const indexOf = (itemId: string | null) => getState().queue.findIndex((item) => item.id === itemId);

	const transitionTo = (index: number, autoplay: boolean, startPositionMs: number | null = null) => {
		sync.takeLocalControl();
		const item = getState().queue[index];
		if (!item) return;
		setState({
			currentItemId: item.id,
			status: autoplay ? 'loading' : 'paused',
			positionMs: 0,
			durationMs: item.track.durationMs ?? 0,
			pendingPlay: autoplay,
			pendingSeekMs: startPositionMs,
			lastError: null
		});
		engine.loadCurrent(autoplay);
		sync.schedule();
	};

	const queueChanged = () => {
		upNext.refresh();
		sync.schedule();
	};

	const insertAt = (index: number, tracks: readonly TrackDto[]) => {
		sync.takeLocalControl();
		setState({ queue: inserted(getState().queue, index, makeItems(tracks)) });
		if (!getState().currentItemId) transitionTo(0, false);
		queueChanged();
	};

	const removeCurrentAt = (index: number, queue: PlayerQueueItem[]) => {
		const wasPlaying = getState().status === 'playing';
		setState({ queue });
		if (queue.length > 0) {
			transitionTo(Math.min(index, queue.length - 1), wasPlaying);
		} else {
			engine.stop();
			setState(emptyPlayback);
		}
		sync.schedule();
	};

	return {
		playTracks: (tracks, startIndex = 0, startPositionMs) => getState().setQueue(tracks, startIndex, true, startPositionMs),

		setQueue: (tracks, startIndex = 0, autoplay = true, startPositionMs) => {
			sync.takeLocalControl();
			upNext.reshuffle();
			const queue = makeItems(tracks);
			setState({ queue, currentItemId: null, positionMs: 0, durationMs: 0, lastError: null });
			transitionTo(clampIndex(startIndex, queue.length), autoplay && queue.length > 0, startPositionMs);
		},

		enqueueTracks: (tracks, position = 'end') => {
			if (tracks.length === 0) return;
			const index = indexOf(getState().currentItemId);
			insertAt(position === 'next' && index >= 0 ? index + 1 : getState().queue.length, tracks);
		},

		insertTrack: (track, index) => insertAt(index, [track]),

		playItem: (itemId) => {
			const index = indexOf(itemId);
			if (index >= 0) transitionTo(index, true);
		},

		removeItem: (itemId) => {
			sync.takeLocalControl();
			const index = indexOf(itemId);
			if (index < 0) return;
			const queue = getState().queue.filter((item) => item.id !== itemId);
			if (getState().currentItemId === itemId) {
				removeCurrentAt(index, queue);
				return;
			}
			setState({ queue });
			queueChanged();
		},

		removeTracks: (trackIds) => {
			const removed = new Set(trackIds);
			const { queue, currentItemId, removeItem } = getState();
			const doomed = queue.filter((item) => removed.has(item.track.id));
			doomed.filter((item) => item.id !== currentItemId).forEach((item) => removeItem(item.id));
			doomed.filter((item) => item.id === currentItemId).forEach((item) => removeItem(item.id));
		},

		amendTrack: (trackId, changes) => {
			forgetSongLyrics(trackId);
			const { queue } = getState();
			if (!queue.some((item) => item.track.id === trackId)) return;
			setState({ queue: queue.map((item) => (item.track.id === trackId ? { ...item, track: { ...item.track, ...changes } } : item)) });
			upNext.refresh();
			if (engine.element()?.paused === false) nowPlaying.showCard();
		},

		moveItem: (itemId, targetIndex) => {
			sync.takeLocalControl();
			const { queue } = getState();
			const item = queue.find((entry) => entry.id === itemId);
			if (!item) return;
			const others = queue.filter((entry) => entry.id !== itemId);
			setState({ queue: inserted(others, clampIndex(targetIndex, queue.length), [item]) });
			queueChanged();
		},

		clearQueue: () => {
			sync.takeLocalControl();
			engine.stop();
			setState({ queue: [], ...emptyPlayback });
			sync.schedule();
		},

		hydrateQueue: (queue, currentItemId, savedPositionMs) => {
			if (!sync.acceptsServerQueue()) return;
			const local = getState();
			const positionMs = local.currentItemId === currentItemId && local.positionMs > 0 ? local.positionMs : savedPositionMs;
			setState({ queue, currentItemId, status: currentItemId ? 'paused' : 'idle', positionMs, pendingPlay: false });
			engine.restoreCurrent();
		}
	};
}
