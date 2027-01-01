import { z } from 'zod';
import { fromUnixTimestampSeconds } from '../shared/time';
import { coverUrlForTrack, toTrackListItemDto } from '../tracks/tracks.dto';
import type { ArtistDto } from '../artists/artists.type';
import type { tracks } from '../tracks/tracks.orm';
import type { Id } from '../shared/shared.type';
import type { playlistTracks, playlists } from './playlists.orm';
import type { CoverSong } from '../tracks/tracks.type';
import type { PlaylistDto, PlaylistTrackDto } from './playlists.type';

export const playlistQuerySchema = z.object({
	q: z.string().optional()
});

export type PlaylistQuery = z.infer<typeof playlistQuerySchema>;

export const createPlaylistInputSchema = z.object({
	name: z.string().min(1).max(200),
	description: z.string().max(2000).nullable().optional()
});

export type CreatePlaylistInput = z.infer<typeof createPlaylistInputSchema>;

export const updatePlaylistInputSchema = z
	.object({
		name: z.string().min(1).max(200).optional(),
		description: z.string().max(2000).nullable().optional()
	})
	.refine((v) => v.name !== undefined || v.description !== undefined, {
		message: 'At least one field must be provided.'
	});

export type UpdatePlaylistInput = z.infer<typeof updatePlaylistInputSchema>;

export const playlistTracksQuerySchema = z.object({
	cursor: z.string().optional(),
	limit: z.coerce.number().int().min(1).max(200).default(100)
});

export type PlaylistTracksQuery = z.infer<typeof playlistTracksQuerySchema>;

export const addPlaylistTrackInputSchema = z.object({
	trackId: z.string().min(1),
	position: z.number().int().positive().nullable().optional()
});

export type AddPlaylistTrackInput = z.infer<typeof addPlaylistTrackInputSchema>;

export const addPlaylistSongsInputSchema = z.object({
	trackIds: z.array(z.string().min(1)).min(1).max(1000)
});

export type AddPlaylistSongsInput = z.infer<typeof addPlaylistSongsInputSchema>;

export const movePlaylistTrackInputSchema = z.object({
	position: z.number().int().positive()
});

export type MovePlaylistTrackInput = z.infer<typeof movePlaylistTrackInputSchema>;

export type PlaylistRow = typeof playlists.$inferSelect;
export type PlaylistTrackRow = typeof playlistTracks.$inferSelect;
export type TrackRow = typeof tracks.$inferSelect;

export type PlaylistTrackWithTrack = {
	row: PlaylistTrackRow;
	track: TrackRow;
	artists: ArtistDto[];
};

export type PlaylistAggregate = {
	row: PlaylistRow;
	trackCount: number;
	totalDurationMs: number;
	coverSongs: CoverSong[];
};

export function toPlaylistDto({ row, trackCount, totalDurationMs, coverSongs }: PlaylistAggregate): PlaylistDto {
	return {
		id: row.id as PlaylistDto['id'],
		tenantId: row.tenantId as PlaylistDto['tenantId'],
		name: row.name,
		description: row.description,
		trackCount,
		totalDurationMs,
		coverSongs,
		createdAt: fromUnixTimestampSeconds(row.createdAt),
		updatedAt: fromUnixTimestampSeconds(row.updatedAt)
	};
}

export function toPlaylistTrackDto(
	input: PlaylistTrackWithTrack,
	position: number
): PlaylistTrackDto {
	return {
		playlistId: input.row.playlistId as Id<'playlist'>,
		trackId: input.row.trackId as Id<'track'>,
		position,
		addedAt: fromUnixTimestampSeconds(input.row.addedAt),
		track: toTrackListItemDto(input.track, coverUrlForTrack(input.track), input.artists)
	};
}

export function buildPlaylistTrackList(
	rows: PlaylistTrackWithTrack[]
): PlaylistTrackDto[] {
	return rows.map((r, i) => toPlaylistTrackDto(r, i + 1));
}
