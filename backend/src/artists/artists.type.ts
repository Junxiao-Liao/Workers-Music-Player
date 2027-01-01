import type { Id } from '../shared/shared.type';
import type { CoverSong, TrackDto } from '../tracks/tracks.type';

export type ArtistDto = {
	id: Id<'artist'>;
	name: string;
};

export type ListedArtistDto = ArtistDto & {
	initial: string;
	coverSong: CoverSong | null;
};

export type ListArtistsResult = {
	items: ListedArtistDto[];
};

export type ArtistAggregateDto = ArtistDto & {
	trackCount: number;
	totalDurationMs: number;
};

export type ArtistTrackListResult = {
	items: TrackDto[];
};
