import { sungLineAt } from '../../domain/lyrics';
import { lockScreenLyricsEnabled } from './lock-screen-lyrics';
import { setMediaPosition, showNowPlaying } from './media-session';
import { playbackClock } from './playback-clock';
import { peekSongLyrics } from './song-lyrics';
import { currentItemOf, type PlayerAccess } from './types';

export type NowPlaying = ReturnType<typeof createNowPlaying>;

function currentLine(trackId: string): string | null {
	if (!lockScreenLyricsEnabled() || playbackClock.paused()) return null;
	const lyrics = peekSongLyrics(trackId);
	return lyrics && sungLineAt(lyrics, playbackClock.positionMs());
}

export function createNowPlaying({ getState }: PlayerAccess) {
	return {
		showCard: () => {
			const item = currentItemOf(getState());
			if (!item) return;
			const { id, title, artists, album, coverUrl } = item.track;
			showNowPlaying({
				itemId: item.id,
				title,
				artist: currentLine(id) ?? artists.map((artist) => artist.name).join(', '),
				album: album ?? '',
				coverUrl
			});
		},
		showPosition: () =>
			setMediaPosition({ durationMs: getState().durationMs, positionMs: playbackClock.positionMs(), playbackRate: playbackClock.rate() })
	};
}
