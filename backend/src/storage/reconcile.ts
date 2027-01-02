import { and, eq, gt, isNull, lte, not, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { storageUsage, storedObjects } from './storage.orm';
import { hoursBefore } from './storage.policy';
import { isReferenced, recountUsage, seconds } from './sql-fragments';

const SETTLED_HOURS = 1;
const COVER_PREFIX = 'covers/';

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

export async function reconcileNextPage({ db, r2, now, limit }: { db: Db; r2: R2Bucket; now: Date; limit: number }): Promise<void> {
	const day = dayOf(now);
	const progress = (await db.select().from(storageUsage))[0];
	if (!progress || (progress.reconciledDay === day && progress.reconciledThroughKey === null)) return;

	const after = progress.reconciledThroughKey;
	const { objects, truncated } = await r2.list({ limit, ...(after === null ? {} : { startAfter: after }) });
	const last = objects.at(-1)?.key;
	const through = truncated && last !== undefined ? last : null;
	const page = JSON.stringify(objects.map(({ key, size }) => ({ key, size })));
	const keys = objects.map(({ key }) => key);
	const stamp = seconds(now);

	await db.batch([
		db.insert(storedObjects).select(sql`
			select value ->> 'key', case when value ->> 'key' like ${`${COVER_PREFIX}%`} then 'cover' else 'audio' end,
				value ->> 'size', 'stored', 'found', ${stamp}, ${stamp}
			from json_each(${page}) where true
		`).onConflictDoUpdate({ target: storedObjects.key, set: { sizeBytes: sql`excluded.size_bytes` } }),
		db
			.update(storedObjects)
			.set({ origin: 'recorded' })
			.where(and(sql`${storedObjects.key} in ${listed(keys)}`, eq(storedObjects.origin, 'found'), isReferenced)),
		db
			.delete(storedObjects)
			.where(
				and(
					after === null ? undefined : gt(storedObjects.key, after),
					through === null ? undefined : lte(storedObjects.key, through),
					eq(storedObjects.state, 'stored'),
					lte(storedObjects.updatedAt, hoursBefore(now, SETTLED_HOURS)),
					not(sql`${storedObjects.key} in ${listed(keys)}`)
				)
			),
		recountUsage(db),
		db.update(storageUsage).set({ reconciledThroughKey: through, reconciledDay: day }).where(
			after === null ? isNull(storageUsage.reconciledThroughKey) : eq(storageUsage.reconciledThroughKey, after)
		)
	]);
}
