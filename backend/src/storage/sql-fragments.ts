import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import type { Db } from '../db';
import { toUnixTimestampSeconds } from '../shared/time';
import { editorRoles } from '../tenants/permissions';
import { memberships, tenants } from '../tenants/tenants.orm';
import { tracks } from '../tracks/tracks.orm';
import { storageClaims, storageUsage, storedObjects } from './storage.orm';
import type { ByteCount, Editor } from './storage.type';

export const listed = (values: readonly string[]): SQL => sql`(select value from json_each(${JSON.stringify(values)}))`;

export const isReferenced = sql`(
	exists (select 1 from ${tracks} where ${tracks.audioR2Key} = ${storedObjects.key})
	or exists (select 1 from ${tracks} where ${tracks.coverR2Key} = ${storedObjects.key})
)`;

export const isClaimed = sql`exists (select 1 from ${storageClaims} where ${storageClaims.objectKey} = ${storedObjects.key})`;

export const isEditableBy = (tenantId: SQLWrapper, editor: Editor): SQL => sql`exists (
	select 1 from ${tenants}
	where ${tenants.id} = ${tenantId} and ${tenants.deletedAt} is null
		and (${editor.isAdmin ? 1 : 0} = 1 or exists (
			select 1 from ${memberships}
			where ${memberships.tenantId} = ${tenants.id}
				and ${memberships.userId} = ${editor.id}
				and ${memberships.deletedAt} is null
				and ${memberships.role} in ${listed(editorRoles)}
		))
)`;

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
