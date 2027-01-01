import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { loadArtistsByTrackIds } from '../artists/track-artists.repository';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { fromUnixTimestampSeconds, toIso8601 } from '../shared/time';
import { tenants } from '../tenants/tenants.orm';
import { adminCoverUrlForTrack } from '../tracks/tracks.dto';
import { tracks } from '../tracks/tracks.orm';
import { isBeforeCursor, newestFirst, toPage, type PageQuery } from './storage.cursor';
import { daysAfter, TRASH_DAYS } from './storage.policy';
import type { ByteCount, Page, TrashedSongDto } from './storage.type';

export type RestoredSong = {
	id: Id<'track'>;
	tenantId: Id<'tenant'>;
	title: string;
	sizeBytes: ByteCount;
};

export type TrashRepository = {
	list(query: PageQuery): Promise<Page<TrashedSongDto>>;
	contains(trackId: Id<'track'>): Promise<boolean>;
	restore(input: { trackId: Id<'track'>; tenantId?: Id<'tenant'> | undefined; now: Date }): Promise<RestoredSong | null>;
};

export function createTrashRepository(db: Db): TrashRepository {
	return {
		list: async ({ limit, cursor }) => {
			const rows = await db
				.select({
					id: tracks.id,
					title: tracks.title,
					album: tracks.album,
					coverR2Key: tracks.coverR2Key,
					sizeBytes: tracks.sizeBytes,
					deletedAt: sql<Date>`${tracks.deletedAt}`.mapWith(tracks.deletedAt),
					libraryId: tenants.id,
					libraryName: tenants.name,
					libraryDeletedAt: tenants.deletedAt
				})
				.from(tracks)
				.innerJoin(tenants, eq(tenants.id, tracks.tenantId))
				.where(and(isNotNull(tracks.deletedAt), eq(tracks.status, 'ready'), isBeforeCursor(cursor, tracks.deletedAt, tracks.id)))
				.orderBy(...newestFirst(tracks.deletedAt, tracks.id))
				.limit(limit + 1);
			const artists = await loadArtistsByTrackIds(db, rows.slice(0, limit).map(({ id }) => id));
			return toPage(
				rows,
				limit,
				({ deletedAt, id }) => ({ at: deletedAt, id }),
				({ id, title, album, coverR2Key, sizeBytes, deletedAt, libraryId, libraryName, libraryDeletedAt }) => ({
					id: id as Id<'track'>,
					title,
					artistNames: (artists.get(id) ?? []).map(({ name }) => name),
					album,
					coverUrl: adminCoverUrlForTrack({ id, coverR2Key }),
					library: { id: libraryId as Id<'tenant'>, name: libraryName, isDeleted: libraryDeletedAt !== null },
					sizeBytes,
					deletedAt: fromUnixTimestampSeconds(deletedAt),
					purgeAt: toIso8601(daysAfter(deletedAt, TRASH_DAYS))
				})
			);
		},
		contains: async (trackId) => {
			const rows = await db
				.select({ id: tracks.id })
				.from(tracks)
				.where(and(eq(tracks.id, trackId), isNotNull(tracks.deletedAt)));
			return rows.length > 0;
		},
		restore: async ({ trackId, tenantId, now }) => {
			const rows = await db
				.update(tracks)
				.set({ deletedAt: null, updatedAt: now })
				.where(
					and(
						eq(tracks.id, trackId),
						tenantId ? eq(tracks.tenantId, tenantId) : undefined,
						isNotNull(tracks.deletedAt),
						eq(tracks.status, 'ready'),
						sql`${tracks.tenantId} in ${db.select({ id: tenants.id }).from(tenants).where(isNull(tenants.deletedAt))}`
					)
				)
				.returning({ id: tracks.id, tenantId: tracks.tenantId, title: tracks.title, sizeBytes: tracks.sizeBytes });
			return (rows[0] as RestoredSong | undefined) ?? null;
		}
	};
}
