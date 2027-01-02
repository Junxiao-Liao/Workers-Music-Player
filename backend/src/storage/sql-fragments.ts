import { sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { toUnixTimestampSeconds } from '../shared/time';
import { tracks } from '../tracks/tracks.orm';
import { storageClaims, storageUsage, storedObjects } from './storage.orm';
import type { ByteCount } from './storage.type';

export const isReferenced = sql`(
	exists (select 1 from ${tracks} where ${tracks.audioR2Key} = ${storedObjects.key})
	or exists (select 1 from ${tracks} where ${tracks.coverR2Key} = ${storedObjects.key})
)`;

export const isClaimed = sql`exists (select 1 from ${storageClaims} where ${storageClaims.objectKey} = ${storedObjects.key})`;

export const fitsWithin = (sizeBytes: ByteCount, limitBytes: ByteCount): SQL =>
	sql`(select ${storageUsage.usedBytes} from ${storageUsage}) + ${sizeBytes} <= ${limitBytes}`;

export const recountUsage = (db: Db) =>
	db.update(storageUsage).set({ usedBytes: sql`(select coalesce(sum(size_bytes), 0) from ${storedObjects})` });

export const releaseUsage = (db: Db, keys: readonly string[]) =>
	db.update(storageUsage).set({
		usedBytes: sql`max(0, ${storageUsage.usedBytes} - (
			select coalesce(sum(size_bytes), 0) from ${storedObjects} where key in ${listed(keys)} and state = 'deleting'
		))`
	});

export const seconds = toUnixTimestampSeconds;
