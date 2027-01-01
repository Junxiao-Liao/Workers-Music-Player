import { create } from 'zustand';
import { api, parseApiResponse, type TrackDto } from '../../api/client';
import { parseLyrics, type Lyrics } from '../../domain/lyrics';

export type SongLyrics = { phase: 'loading' } | { phase: 'failed' } | { phase: 'ready'; lyrics: Lyrics };

type SongLyricsEntries = Readonly<Record<string, SongLyrics | undefined>>;
type LyricsSource = Pick<TrackDto, 'id' | 'lyricsLrc' | 'lyricsStatus'>;

const keptSongs = 40;
const requestTimeoutMs = 20_000;

export const useSongLyricsStore = create<SongLyricsEntries>()(() => ({}));

function keep(trackId: string, entry: SongLyrics) {
	const others = Object.entries(useSongLyricsStore.getState()).filter(([id]) => id !== trackId);
	useSongLyricsStore.setState(Object.fromEntries([...others.slice(1 - keptSongs), [trackId, entry]]), true);
}

async function requestLyrics(trackId: string): Promise<Lyrics> {
	const response = await api.tracks[':id'].$get({ param: { id: trackId } }, { init: { signal: AbortSignal.timeout(requestTimeoutMs) } });
	const { lyricsLrc } = await parseApiResponse<TrackDto>(response);
	return parseLyrics(lyricsLrc);
}

export function peekSongLyrics(trackId: string): Lyrics | null {
	const entry = useSongLyricsStore.getState()[trackId];
	return entry?.phase === 'ready' ? entry.lyrics : null;
}

export function loadSongLyrics({ id, lyricsLrc, lyricsStatus }: LyricsSource) {
	const known = useSongLyricsStore.getState()[id];
	if (known && known.phase !== 'failed') return;
	if (lyricsLrc || lyricsStatus === 'none') {
		keep(id, { phase: 'ready', lyrics: parseLyrics(lyricsLrc) });
		return;
	}
	const request: SongLyrics = { phase: 'loading' };
	const settle = (entry: SongLyrics) => {
		if (useSongLyricsStore.getState()[id] === request) keep(id, entry);
	};
	keep(id, request);
	requestLyrics(id).then(
		(lyrics) => settle({ phase: 'ready', lyrics }),
		() => settle({ phase: 'failed' })
	);
}

export function forgetSongLyrics(trackId: string) {
	useSongLyricsStore.setState(Object.fromEntries(Object.entries(useSongLyricsStore.getState()).filter(([id]) => id !== trackId)), true);
}
