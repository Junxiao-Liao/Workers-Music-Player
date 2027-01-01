import { and, desc, eq, isNull, not, sql } from 'drizzle-orm';
import { loadArtistsByTrackIds } from '../artists/track-artists.repository';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { tenants } from '../tenants/tenants.orm';
import { adminCoverUrlForTrack } from '../tracks/tracks.dto';
import { tracks } from '../tracks/tracks.orm';
import { storageUsage, storedObjects } from './storage.orm';
import { isReferenced } from './sql-fragments';
import type { ByteCount, LargestSongDto, LibraryUsageDto, StorageSummaryDto } from './storage.type';

const LARGEST_SONGS = 10;

const isLiveSong = and(isNull(tracks.deletedAt), eq(tracks.status, 'ready'));

const readUsedBytes = async (db: Db): Promise<ByteCount> =>
	(await db.select({ usedBytes: storageUsage.usedBytes }).from(storageUsage))[0]?.usedBytes ?? 0;

const readUnassignedBytes = async (db: Db): Promise<ByteCount> =>
	(await db
		.select({ sizeBytes: sql<number>`coalesce(sum(${storedObjects.sizeBytes}), 0)` })
		.from(storedObjects)
		.where(not(isReferenced)))[0]?.sizeBytes ?? 0;

const readTrashCount = async (db: Db): Promise<number> =>
	db.$count(tracks, and(sql`${tracks.deletedAt} is not null`, eq(tracks.status, 'ready')));

const readLibraries = async (db: Db): Promise<LibraryUsageDto[]> => {
	const rows = await db.all<{ id: string; name: string; isDeleted: number; songCount: number; usedBytes: number }>(sql`
		with library_objects as (
			select tenant_id, audio_r2_key as key from tracks
			union
			select tenant_id, cover_r2_key from tracks where cover_r2_key is not null
		), library_bytes as (
			select tenant_id, sum(size_bytes) as used_bytes
			from library_objects join stored_objects using (key)
			group by tenant_id
		), library_songs as (
			select tenant_id, count(*) as song_count from tracks
			where deleted_at is null and status = 'ready'
			group by tenant_id
		)
		select tenants.id as "id", tenants.name as "name", tenants.deleted_at is not null as "isDeleted",
			coalesce(song_count, 0) as "songCount", coalesce(used_bytes, 0) as "usedBytes"
		from tenants
			left join library_bytes on library_bytes.tenant_id = tenants.id
			left join library_songs on library_songs.tenant_id = tenants.id
		where tenants.deleted_at is null or used_bytes > 0
		order by "usedBytes" desc, "name", "id"
	`);
	return rows.map((row) => ({ ...row, id: row.id as Id<'tenant'>, isDeleted: row.isDeleted === 1 }));
};

const readLargestSongs = async (db: Db): Promise<LargestSongDto[]> => {
	const rows = await db
		.select({ id: tracks.id, title: tracks.title, album: tracks.album, coverR2Key: tracks.coverR2Key, sizeBytes: tracks.sizeBytes, libraryId: tenants.id, libraryName: tenants.name })
		.from(tracks)
		.innerJoin(tenants, eq(tenants.id, tracks.tenantId))
		.where(isLiveSong)
		.orderBy(desc(tracks.sizeBytes), desc(tracks.id))
		.limit(LARGEST_SONGS);
	const artists = await loadArtistsByTrackIds(db, rows.map(({ id }) => id));
	return rows.map(({ id, title, album, coverR2Key, sizeBytes, libraryId, libraryName }) => ({
		id: id as Id<'track'>,
		title,
		artistNames: (artists.get(id) ?? []).map(({ name }) => name),
		album,
		coverUrl: adminCoverUrlForTrack({ id, coverR2Key }),
		library: { id: libraryId as Id<'tenant'>, name: libraryName, isDeleted: false },
		sizeBytes
	}));
};

export async function readStorageSummary(db: Db, limitBytes: ByteCount): Promise<StorageSummaryDto> {
	const [usedBytes, unassignedBytes, trashCount, libraries, largestSongs] = await Promise.all([
		readUsedBytes(db),
		readUnassignedBytes(db),
		readTrashCount(db),
		readLibraries(db),
		readLargestSongs(db)
	]);
	return {
		usedBytes,
		limitBytes,
		songCount: libraries.reduce((total, { songCount }) => total + songCount, 0),
		trashCount,
		unassignedBytes,
		libraries,
		largestSongs
	};
}
