import { z } from 'zod';
import { initialOf } from '../shared/sort-key';
import type { CoverSong } from '../tracks/tracks.type';
import type { ArtistAggregateDto, ArtistDto, ListedArtistDto } from './artists.type';

export const artistDtoSchema = z.object({
	id: z.string(),
	name: z.string()
});

export const artistAggregateDtoSchema = artistDtoSchema.extend({
	trackCount: z.number(),
	albumCount: z.number(),
	totalDurationMs: z.number()
});

export const artistsQuerySchema = z.object({
	q: z.string().optional()
});

export type ArtistsQuery = z.infer<typeof artistsQuerySchema>;

export type MergedArtistRow = {
	id: string;
	name: string;
	nameKey: string;
	sortKey: string;
	trackCount: number;
	albumCount: number;
	totalDurationMs: number;
};

const toArtistDto = ({ id, name }: MergedArtistRow): ArtistDto => ({ id: id as ArtistDto['id'], name });

export function toListedArtistDto(row: MergedArtistRow, coverSongs: CoverSong[]): ListedArtistDto {
	return {
		...toArtistDto(row),
		initial: initialOf(row.sortKey),
		trackCount: row.trackCount,
		albumCount: row.albumCount,
		coverSong: coverSongs[0] ?? null,
		coverSongs
	};
}

export function toArtistAggregateDto(row: MergedArtistRow): ArtistAggregateDto {
	return {
		...toArtistDto(row),
		trackCount: row.trackCount,
		albumCount: row.albumCount,
		totalDurationMs: row.totalDurationMs
	};
}
