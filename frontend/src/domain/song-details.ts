import type { TrackDto } from '../api/client';
import { joinArtists, splitArtists } from './artist-names';

export type SongDetails = {
	title: string;
	artistNames: readonly string[];
	album: string | null;
	trackNumber: number | null;
	year: number | null;
	genre: string | null;
	lyrics: string | null;
};

export type SongDraft = Record<'title' | 'artists' | 'album' | 'trackNumber' | 'year' | 'genre' | 'lyrics', string>;

export const earliestYear = 1900;
export const latestYear = 2100;

const isYear = (value: number) => Number.isInteger(value) && value >= earliestYear && value <= latestYear;
const isTrackNumber = (value: number) => Number.isInteger(value) && value > 0;
const textOrNull = (text: string) => text.trim() || null;
const numberOrNull = (text: string) => (text.trim() ? Number(text) : null);

export const yearOrNull = (year: number | null) => (year !== null && isYear(year) ? year : null);
export const trackNumberOrNull = (trackNumber: number | null) => (trackNumber !== null && isTrackNumber(trackNumber) ? trackNumber : null);

export const isValidYear = ({ year }: SongDraft) => !year.trim() || isYear(Number(year));

export const songDetailsOf = (song: TrackDto): SongDetails => ({
	title: song.title,
	artistNames: song.artists.map(({ name }) => name),
	album: song.album,
	trackNumber: song.trackNumber,
	year: song.year,
	genre: song.genre,
	lyrics: song.lyricsLrc
});

export const draftOf = (details: SongDetails): SongDraft => ({
	title: details.title,
	artists: joinArtists(details.artistNames),
	album: details.album ?? '',
	trackNumber: details.trackNumber?.toString() ?? '',
	year: details.year?.toString() ?? '',
	genre: details.genre ?? '',
	lyrics: details.lyrics ?? ''
});

export const detailsFrom = (draft: SongDraft, original: SongDetails): SongDetails => ({
	title: draft.title.trim(),
	artistNames: splitArtists(draft.artists, original.artistNames),
	album: textOrNull(draft.album),
	trackNumber: trackNumberOrNull(numberOrNull(draft.trackNumber)),
	year: numberOrNull(draft.year),
	genre: textOrNull(draft.genre),
	lyrics: draft.lyrics.trim() ? draft.lyrics : null
});
