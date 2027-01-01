import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createAudioEngine } from './audio-engine';
import { createAudioAttachment } from './audio-events';
import { createNowPlaying } from './now-playing';
import { createQueueActions } from './queue-actions';
import { createServerSync } from './server-sync';
import { createTelemetryController } from './telemetry';
import { createTrackHandoff } from './track-handoff';
import { createTransportActions } from './transport-actions';
import type { PlayerAccess, PlayerState, PlayerStore } from './types';
import { createUpNext } from './up-next';

export type { PlayerStore } from './types';

const initialState: PlayerState = {
	queue: [],
	currentItemId: null,
	status: 'idle',
	positionMs: 0,
	durationMs: 0,
	volume: 1,
	muted: false,
	repeatMode: 'off',
	shuffle: false,
	autoPlayNext: true,
	pendingPlay: false,
	pendingSeekMs: null,
	lastError: null
};

const access: PlayerAccess = {
	getState: () => usePlayerStore.getState(),
	setState: (changes) => usePlayerStore.setState(changes)
};

const sync = createServerSync();
const telemetry = createTelemetryController();
const nowPlaying = createNowPlaying(access);
const upNext = createUpNext(access);
const engine = createAudioEngine(access, upNext);
const handoff = createTrackHandoff(access, { engine, upNext, sync, telemetry });

export const usePlayerStore = create<PlayerStore>()(
	persist(
		(): PlayerStore => ({
			...initialState,
			...createQueueActions(access, { engine, nowPlaying, upNext, sync }),
			...createTransportActions(access, { engine, handoff, nowPlaying, upNext, sync, telemetry })
		}),
		{
			name: 'workers-music-player-player',
			partialize: ({ queue, currentItemId, positionMs, durationMs, volume, muted, repeatMode, shuffle, autoPlayNext }) => ({
				queue,
				currentItemId,
				positionMs,
				durationMs,
				volume,
				muted,
				repeatMode,
				shuffle,
				autoPlayNext
			})
		}
	)
);

export const configurePlayerQueueSync = sync.configure;

export const attachPlayerAudio = createAudioAttachment(access, { engine, handoff, nowPlaying, upNext, telemetry });
