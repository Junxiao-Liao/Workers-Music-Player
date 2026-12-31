import { eq, getTableColumns, lte, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { fromUnixTimestampSeconds } from '../shared/time';
import { tenants } from '../tenants/tenants.orm';
import { users } from '../users/users.orm';
import { isBeforeCursor, newestFirst, toPage, type PageQuery } from './storage.cursor';
import { storageActivity } from './storage.orm';
import { seconds } from './sql-fragments';
import type { ActivityEntry, Page, StorageActivityDto } from './storage.type';

export type ActivityRepository = {
	record(entries: readonly ActivityEntry[], now: Date): Promise<void>;
	list(query: PageQuery): Promise<Page<StorageActivityDto>>;
	purgeBefore(cutoff: Date, limit: number): Promise<void>;
};

export function createActivityRepository(db: Db): ActivityRepository {
	return {
		record: async (entries, now) => {
			if (entries.length === 0) return;
			const rows = entries.map((entry) => ({ ...entry, id: createId<'activity'>('act_') }));
			await db.run(sql`
				insert into ${storageActivity} (id, kind, actor_id, tenant_id, track_id, title, size_bytes, reason, created_at)
				select value ->> 'id', value ->> 'kind', value ->> 'actorId', value ->> 'tenantId', value ->> 'trackId',
					value ->> 'title', value ->> 'sizeBytes', value ->> 'reason', ${seconds(now)}
				from json_each(${JSON.stringify(rows)})
			`);
		},
		list: async ({ limit, cursor }) => {
			const rows = await db
				.select({
					...getTableColumns(storageActivity),
					username: users.username,
					libraryName: tenants.name,
					libraryDeletedAt: tenants.deletedAt
				})
				.from(storageActivity)
				.leftJoin(users, eq(users.id, storageActivity.actorId))
				.leftJoin(tenants, eq(tenants.id, storageActivity.tenantId))
				.where(isBeforeCursor(cursor, storageActivity.createdAt, storageActivity.id))
				.orderBy(...newestFirst(storageActivity.createdAt, storageActivity.id))
				.limit(limit + 1);
			return toPage(
				rows,
				limit,
				({ createdAt, id }) => ({ at: createdAt, id }),
				({ id, kind, username, tenantId, libraryName, libraryDeletedAt, trackId, title, sizeBytes, reason, createdAt }) => ({
					id: id as Id<'activity'>,
					kind,
					username,
					library:
						tenantId !== null && libraryName !== null
							? { id: tenantId as Id<'tenant'>, name: libraryName, isDeleted: libraryDeletedAt !== null }
							: null,
					trackId: trackId as Id<'track'> | null,
					title,
					sizeBytes,
					reason,
					createdAt: fromUnixTimestampSeconds(createdAt)
				})
			);
		},
		purgeBefore: async (cutoff, limit) => {
			const expired = db
				.select({ id: storageActivity.id })
				.from(storageActivity)
				.where(lte(storageActivity.createdAt, cutoff))
				.limit(limit);
			await db.delete(storageActivity).where(sql`${storageActivity.id} in ${expired}`);
		}
	};
}
