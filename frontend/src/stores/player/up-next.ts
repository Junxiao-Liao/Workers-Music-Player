import { prepareAudioStream } from './prepared-audio';
import { loadSongLyrics } from './song-lyrics';
import { currentItemOf, type PlayerAccess } from './types';

export type UpNext = ReturnType<typeof createUpNext>;

export function createUpNext({ getState }: PlayerAccess) {
	function prepare() {
		const state = getState();
		const current = currentItemOf(state);
		if (current) loadSongLyrics(current.track);
		const next = state.queue[1];
		if (!next || !state.autoPlayNext || state.repeatOne) return;
		prepareAudioStream(next.track);
		loadSongLyrics(next.track);
	}

	return {
		prepare,
		refresh: () => {
			const { status, pendingPlay } = getState();
			if (status === 'playing' || status === 'loading' || pendingPlay) prepare();
		}
	};
}
