import type { TrackDto } from '../../api/client';
import { usePlayerStore } from '../../stores/player/player-store';

export type SongPlayback = {
	isCurrent: (songId: string) => boolean;
	playing: boolean;
	toggle: (songs: readonly TrackDto[], index: number, positionMs?: number) => void;
};

export function useSongPlayback(): SongPlayback {
	const currentSongId = usePlayerStore((state) => state.queue.find((item) => item.id === state.currentItemId)?.track.id ?? null);
	const playing = usePlayerStore((state) => state.status === 'playing' || state.status === 'loading');
	const playTracks = usePlayerStore((state) => state.playTracks);
	const togglePlay = usePlayerStore((state) => state.togglePlay);
	const resumeAt = usePlayerStore((state) => state.resumeAt);
	return {
		playing,
		isCurrent: (songId) => songId === currentSongId,
		toggle: (songs, index, positionMs) => {
			if (songs[index]?.id !== currentSongId) playTracks([...songs], index, positionMs);
			else if (playing || positionMs === undefined) togglePlay();
			else resumeAt(positionMs);
		}
	};
}

export function usePlayAll(songs: readonly TrackDto[]) {
	const shuffle = usePlayerStore((state) => state.shuffle);
	const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
	const playTracks = usePlayerStore((state) => state.playTracks);
	const start = (shuffled: boolean) => {
		if (songs.length === 0) return;
		if (shuffle !== shuffled) toggleShuffle();
		playTracks([...songs], shuffled ? Math.floor(Math.random() * songs.length) : 0);
	};
	return { play: () => start(false), shuffle: () => start(true) };
}
