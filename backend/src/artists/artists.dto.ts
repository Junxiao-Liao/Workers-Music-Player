import { z } from 'zod';
import { initialOf } from '../shared/sort-key';
import type { CoverSong } from '../tracks/tracks.type';
import type { artists } from './artists.orm';
import type { ArtistAggregateDto, ArtistDto, ListedArtistDto } from './artists.type';

export const artistDtoSchema = z.object({
	id: z.string(),
	name: z.string()
});

export const artistAggregateDtoSchema = artistDtoSchema.extend({
	trackCount: z.number(),
	totalDurationMs: z.number()
});

export const artistsQuerySchema = z.object({
	q: z.string().optional()
});

export type ArtistsQuery = z.infer<typeof artistsQuerySchema>;

export function toArtistDto(row: typeof artists.$inferSelect): ArtistDto {
	return {
		id: row.id as ArtistDto['id'],
		name: row.name
	};
}

export function toListedArtistDto(row: typeof artists.$inferSelect, coverSong: CoverSong | null): ListedArtistDto {
	return { ...toArtistDto(row), initial: initialOf(row.sortKey), coverSong };
}

export function toArtistAggregateDto(
	row: typeof artists.$inferSelect,
	agg: { trackCount: number; totalDurationMs: number }
): ArtistAggregateDto {
	return {
		...toArtistDto(row),
		trackCount: agg.trackCount,
		totalDurationMs: agg.totalDurationMs
	};
}
