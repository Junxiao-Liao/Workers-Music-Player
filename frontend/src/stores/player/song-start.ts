import type { AudioEngine } from './audio-engine';
import type { ServerSync } from './server-sync';
import type { PlayerAccess, PlayerQueueItem } from './types';

export type SongStart = ReturnType<typeof createSongStart>;

type StartOptions = { autoplay: boolean; positionMs?: number };

export function createSongStart({ setState }: PlayerAccess, { engine, sync }: { engine: AudioEngine; sync: ServerSync }) {
	return (queue: PlayerQueueItem[], { autoplay, positionMs }: StartOptions) => {
		const [item] = queue;
		if (!item) return;
		sync.takeLocalControl();
		setState({
			queue,
			currentItemId: item.id,
			status: autoplay ? 'loading' : 'paused',
			positionMs: 0,
			durationMs: item.track.durationMs ?? 0,
			pendingPlay: autoplay,
			pendingSeekMs: positionMs ?? null,
			lastError: null
		});
		engine.loadCurrent(autoplay);
		sync.schedule();
	};
}
