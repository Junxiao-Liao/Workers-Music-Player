import { and, asc, eq, isNull, like, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { loadTrackDetails } from '../tracks/track-details.repository';
import { coverUrlForTrack, toTrackListItemDto } from '../tracks/tracks.dto';
import { tracks } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import { loadArtistCovers } from './artist-covers.repository';
import { toArtistAggregateDto, toListedArtistDto, type MergedArtistRow } from './artists.dto';
import { artists, trackArtists } from './artists.orm';
import type { ArtistAggregateDto, ArtistTrackListResult, ListArtistsResult } from './artists.type';
import { artistNameKey } from './artists.util';

export type ListArtistsInput = {
	viewer: Viewer;
	q?: string | undefined;
	limit?: number | undefined;
};

export type FindArtistInput = {
	viewer: Viewer;
	artistId: Id<'artist'>;
};

export type ArtistsRepository = {
	listArtists(input: ListArtistsInput): Promise<ListArtistsResult>;
	findArtist(input: FindArtistInput): Promise<ArtistAggregateDto | null>;
	listArtistTracks(input: FindArtistInput): Promise<ArtistTrackListResult>;
};

const isPlayable = and(eq(tracks.status, 'ready' satisfies TrackStatus), isNull(tracks.deletedAt));

export function createArtistsRepository(db: Db): ArtistsRepository {
	const isVisibleTo = (viewer: Viewer) => and(isReadableBy(artists.tenantId, viewer), isNull(artists.deletedAt));

	const selectMerged = (viewer: Viewer, condition?: SQL) =>
		db
			.select({
				id: sql<string>`min(${artists.id})`.as('canonical_id'),
				name: artists.name,
				nameKey: artists.nameKey,
				sortKey: artists.sortKey,
				trackCount: sql<number>`count(${tracks.id})`,
				albumCount: sql<number>`count(distinct nullif(${tracks.album}, ''))`,
				totalDurationMs: sql<number>`coalesce(sum(${tracks.durationMs}), 0)`
			})
			.from(artists)
			.leftJoin(trackArtists, eq(trackArtists.artistId, artists.id))
			.leftJoin(tracks, and(eq(tracks.id, trackArtists.trackId), isPlayable))
			.where(and(isVisibleTo(viewer), condition))
			.groupBy(artists.nameKey)
			.$dynamic();

	const sharesNameWith = ({ viewer, artistId }: FindArtistInput) =>
		sql`${artists.nameKey} = (select ${artists.nameKey} from ${artists} where ${and(eq(artists.id, artistId), isVisibleTo(viewer))})`;

	return {
		listArtists: async ({ viewer, q, limit }) => {
			const query = selectMerged(viewer, q?.trim() ? like(artists.nameKey, `%${artistNameKey(q)}%`) : undefined).orderBy(
				asc(artists.sortKey),
				sql`canonical_id`
			);
			const rows: MergedArtistRow[] = await (limit === undefined ? query : query.limit(limit));
			const covers = await loadArtistCovers(db, viewer, rows.map(({ nameKey }) => nameKey));
			return { items: rows.map((row) => toListedArtistDto(row, covers.get(row.nameKey) ?? [])) };
		},

		findArtist: async (input) => {
			const [row] = await selectMerged(input.viewer, sharesNameWith(input));
			return row ? toArtistAggregateDto(row) : null;
		},

		listArtistTracks: async (input) => {
			const credited = db
				.select({ trackId: trackArtists.trackId })
				.from(trackArtists)
				.innerJoin(artists, eq(artists.id, trackArtists.artistId))
				.where(and(isVisibleTo(input.viewer), sharesNameWith(input)));
			const rows = await db
				.select()
				.from(tracks)
				.where(and(sql`${tracks.id} in ${credited}`, isReadableBy(tracks.tenantId, input.viewer), isPlayable))
				.orderBy(asc(tracks.titleKey), asc(tracks.id));
			const detailsOf = await loadTrackDetails(db, rows);
			return { items: rows.map((row) => toTrackListItemDto(row, coverUrlForTrack(row), detailsOf(row))) };
		}
	};
}
