import type { TrackDto } from '../../api/client';

export type PlayerStage = 'cover' | 'lyrics' | 'queue';

type StageFacts = { song: TrackDto; showsQueue: boolean };

export const hasLyrics = ({ lyricsStatus }: Pick<TrackDto, 'lyricsStatus'>): boolean => lyricsStatus !== 'none';

export function shownStage(chosen: PlayerStage, { song, showsQueue }: StageFacts): PlayerStage {
	const wanted = chosen === 'queue' && !showsQueue ? 'lyrics' : chosen;
	return wanted === 'lyrics' && !hasLyrics(song) ? 'cover' : wanted;
}
