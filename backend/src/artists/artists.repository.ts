import { and, asc, eq, isNull, like, sql } from 'drizzle-orm';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { tracks } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import { coverUrlForTrack, toTrackListItemDto } from '../tracks/tracks.dto';
import { loadArtistCovers } from './artist-covers.repository';
import { toArtistAggregateDto, toListedArtistDto } from './artists.dto';
import { artists, trackArtists } from './artists.orm';
import type { ArtistAggregateDto, ArtistTrackListResult, ListArtistsResult } from './artists.type';
import { artistNameKey } from './artists.util';
import { loadArtistsByTrackIds } from './track-artists.repository';

export type ListArtistsInput = {
	tenantId: Id<'tenant'>;
	q?: string | undefined;
	limit?: number | undefined;
};

export type ArtistsRepository = {
	listArtists(input: ListArtistsInput): Promise<ListArtistsResult>;
	findArtist(input: { tenantId: Id<'tenant'>; artistId: Id<'artist'> }): Promise<ArtistAggregateDto | null>;
	listArtistTracks(input: { tenantId: Id<'tenant'>; artistId: Id<'artist'> }): Promise<ArtistTrackListResult>;
};

export function createArtistsRepository(db: Db): ArtistsRepository {
	return {
		listArtists: async (input) => {
			const conditions = [eq(artists.tenantId, input.tenantId), isNull(artists.deletedAt)];

			if (input.q && input.q.trim().length > 0) {
				conditions.push(like(artists.nameKey, `%${artistNameKey(input.q)}%`));
			}

			const query = db
				.select()
				.from(artists)
				.where(and(...conditions))
				.orderBy(asc(artists.sortKey), asc(artists.id))
				.$dynamic();
			const rows = await (input.limit === undefined ? query : query.limit(input.limit));

			const covers = await loadArtistCovers(db, rows.map(({ id }) => id));

			return {
				items: rows.map((row) => toListedArtistDto(row, covers.get(row.id) ?? null))
			};
		},

		findArtist: async ({ tenantId, artistId }) => {
			const artistRows = await db
				.select()
				.from(artists)
				.where(
					and(
						eq(artists.id, artistId),
						eq(artists.tenantId, tenantId),
						isNull(artists.deletedAt)
					)
				)
				.limit(1);
			if (!artistRows[0]) return null;

			const aggRows = await db
				.select({
					count: sql<number>`COUNT(${tracks.id})`,
					total: sql<number>`COALESCE(SUM(${tracks.durationMs}), 0)`
				})
				.from(trackArtists)
				.innerJoin(tracks, eq(tracks.id, trackArtists.trackId))
				.where(
					and(
						eq(trackArtists.artistId, artistId),
						eq(tracks.tenantId, tenantId),
						eq(tracks.status, 'ready' satisfies TrackStatus),
						isNull(tracks.deletedAt)
					)
				);
			const agg = aggRows[0]!;
			const result = toArtistAggregateDto(artistRows[0], {
				trackCount: Number(agg.count ?? 0),
				totalDurationMs: Number(agg.total ?? 0)
			});

			return result;
		},

		listArtistTracks: async ({ tenantId, artistId }) => {
			const rows = await db
				.select()
				.from(trackArtists)
				.innerJoin(tracks, eq(tracks.id, trackArtists.trackId))
				.where(
					and(
						eq(trackArtists.artistId, artistId),
						eq(tracks.tenantId, tenantId),
						eq(tracks.status, 'ready' satisfies TrackStatus),
						isNull(tracks.deletedAt)
					)
				)
				.orderBy(asc(tracks.titleKey), asc(tracks.id));

			const artistMap = await loadArtistsByTrackIds(db, rows.map((r) => r.tracks.id));

			const result: ArtistTrackListResult = {
				items: rows.map((r) => toTrackListItemDto(r.tracks, coverUrlForTrack(r.tracks), artistMap.get(r.tracks.id) ?? []))
			};

			return result;
		}
	};
}
