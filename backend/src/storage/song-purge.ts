import { and, eq, inArray, isNotNull, lte, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { tracks } from '../tracks/tracks.orm';
import type { ActivityRepository } from './activity.repository';
import type { ObjectStore } from './object-store';
import { storageUsage, storedObjects } from './storage.orm';
import { listed } from './sql-fragments';
import type { ByteCount, FreedObject, ObjectKey } from './storage.type';

export type PurgeSelection = SQL | undefined;

export type PurgedSong = {
	id: Id<'track'>;
	tenantId: Id<'tenant'>;
	title: string;
	sizeBytes: ByteCount;
	audioKey: ObjectKey;
	coverKey: ObjectKey | null;
};

export type PurgeResult = {
	songs: PurgedSong[];
	freed: FreedObject[];
};

export type SongPurge = (input: {
	selection: PurgeSelection;
	limit: number;
	actorId: Id<'user'> | null;
	reason: string | null;
	now: Date;
}) => Promise<PurgeResult>;

export const inTrash = (trackId: Id<'track'>): PurgeSelection => and(eq(tracks.id, trackId), isNotNull(tracks.deletedAt));

export const anyOf = (trackIds: readonly Id<'track'>[]): PurgeSelection => inArray(tracks.id, [...trackIds]);

export const trashedBefore = (cutoff: Date): PurgeSelection => and(isNotNull(tracks.deletedAt), lte(tracks.deletedAt, cutoff));

export const unfinishedBefore = (cutoff: Date): PurgeSelection => and(eq(tracks.status, 'pending'), lte(tracks.createdAt, cutoff));

const countUnrecordedAudio = (db: Db, trackIds: readonly string[]) =>
	db.update(storageUsage).set({
		usedBytes: sql`${storageUsage.usedBytes} + (
			select coalesce(sum(size), 0) from (
				select max(size_bytes) as size from ${tracks}
				where id in ${listed(trackIds)} and audio_r2_key not in (select key from ${storedObjects})
				group by audio_r2_key
			)
		)`
	});

const adoptAudio = (db: Db, trackIds: readonly string[]) =>
	db.insert(storedObjects).select(sql`
		select audio_r2_key, 'audio', max(size_bytes), 'stored', 'recorded', min(created_at), min(created_at)
		from ${tracks} where id in ${listed(trackIds)} group by audio_r2_key
	`).onConflictDoUpdate({ target: storedObjects.key, set: { origin: 'recorded' } });

const adoptCovers = (db: Db, trackIds: readonly string[]) =>
	db.insert(storedObjects).select(sql`
		select cover_r2_key, 'cover', 0, 'stored', 'recorded', min(created_at), min(created_at)
		from ${tracks} where id in ${listed(trackIds)} and cover_r2_key is not null group by cover_r2_key
	`).onConflictDoUpdate({ target: storedObjects.key, set: { origin: 'recorded' } });

const objectKeysOf = (songs: readonly PurgedSong[]): ObjectKey[] => [
	...new Set(songs.flatMap(({ audioKey, coverKey }) => (coverKey ? [audioKey, coverKey] : [audioKey])))
];

export const createSongPurge =
	({ db, store, activity }: { db: Db; store: ObjectStore; activity: ActivityRepository }): SongPurge =>
	async ({ selection, limit, actorId, reason, now }) => {
		const targets = await db.select({ id: tracks.id }).from(tracks).where(selection).limit(limit);
		if (targets.length === 0) return { songs: [], freed: [] };
		const ids = targets.map(({ id }) => id);
		const [, , , removed] = await db.batch([
			countUnrecordedAudio(db, ids),
			adoptAudio(db, ids),
			adoptCovers(db, ids),
			db
				.delete(tracks)
				.where(and(sql`${tracks.id} in ${listed(ids)}`, selection))
				.returning({
					id: tracks.id,
					tenantId: tracks.tenantId,
					title: tracks.title,
					sizeBytes: tracks.sizeBytes,
					audioKey: tracks.audioR2Key,
					coverKey: tracks.coverR2Key
				})
		]);
		const songs = removed as PurgedSong[];
		await activity.record(
			songs.map(({ id, tenantId, title, sizeBytes }) => ({ kind: 'purge', actorId, tenantId, trackId: id, title, sizeBytes, reason })),
			now
		);
		return { songs, freed: await store.free(objectKeysOf(songs)) };
	};
