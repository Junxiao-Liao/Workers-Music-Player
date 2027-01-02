import { and, eq, inArray, lte, ne, not, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { apiError } from '../http/api-error';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { isEditableBy } from '../tenants/library-scope';
import { tracks } from '../tracks/tracks.orm';
import { storageClaims, storageUsage, storedObjects } from './storage.orm';
import { requireMatch, rejectMismatch } from './content-check';
import { coarseStepOf, daysBefore, hoursBefore, storageLimitOf } from './storage.policy';
import { fitsWithin, isClaimed, isReferenced, releaseUsage, seconds } from './sql-fragments';
import type { ByteCount, Editor, FreedObject, ObjectKey, StorableFile, StorageEnv } from './storage.type';

const STALE_CLAIM_HOURS = 1;
const UNREFERENCED_DAYS = 1;
const STEPS_PER_CLAIM = 3;

type Claim = {
	id: Id<'claim'>;
	file: StorableFile;
};

type ClaimedObject = {
	claimId: string;
	key: string;
	state: 'reserved' | 'stored' | 'deleting';
};

type Reservation = {
	claimed: ClaimedObject[];
	unseenBytes: ByteCount;
};

export type ObjectStore = {
	fits(sizeBytes: ByteCount): Promise<boolean>;
	keep<TResult>(input: {
		editor: Editor;
		files: readonly StorableFile[];
		use: (keys: ObjectKey[]) => Promise<TResult>;
	}): Promise<TResult>;
	free(keys: readonly ObjectKey[]): Promise<FreedObject[]>;
	freeAbandoned(input: { now: Date; limit: number }): Promise<FreedObject[]>;
};

const roundedDown = (value: ByteCount, step: ByteCount): ByteCount => Math.floor(value / step) * step;

const notEnoughSpace = () => apiError(507, 'not_enough_space', 'Not enough space.');

const reportLeftovers = (error: unknown): void => console.error('Storage claims left for the daily cleanup', error);

const withAlternateKey = (file: StorableFile): StorableFile => ({
	...file,
	key: file.key.replace(/(\.[^.]*)$/, `-${crypto.randomUUID()}$1`) as ObjectKey
});

export function createObjectStore({ db, env, now = () => new Date() }: { db: Db; env: StorageEnv; now?: () => Date }): ObjectStore {
	const limitBytes = storageLimitOf(env);

	const reservation = ({ id, file }: Claim, editor: Editor) => {
		const stamp = seconds(now());
		const size = file.sizeBytes;
		const isKnownToEditor = sql`exists (
			select 1 from ${tracks}
			where (${tracks.audioR2Key} = ${file.key} or ${tracks.coverR2Key} = ${file.key})
				and ${isEditableBy(tracks.tenantId, editor)}
		)`;
		const isElsewhereOnly = sql`(not ${isKnownToEditor} and exists (
			select 1 from ${tracks} where ${tracks.audioR2Key} = ${file.key} or ${tracks.coverR2Key} = ${file.key}
		))`;
		return [
			db.insert(storageClaims).select(sql`
				select ${id}, ${file.key}, ${stamp}
				where ${fitsWithin(size, limitBytes)} or ${isKnownToEditor}
			`),
			db
				.insert(storedObjects)
				.select(sql`select ${file.key}, ${file.kind}, ${size}, 'reserved', 'recorded', ${stamp}, ${stamp} where changes() > 0`)
				.onConflictDoNothing()
				.returning({ claimId: sql<string>`${id}` }),
			db
				.update(storageUsage)
				.set({ usedBytes: sql`${storageUsage.usedBytes} + ${size}` })
				.where(
					sql`changes() > 0 or (${isElsewhereOnly} and exists (select 1 from ${storageClaims} where ${storageClaims.id} = ${id}))`
				)
				.returning({ claimId: sql<string>`${id}` })
		] as const;
	};

	const reserve = async (claims: readonly Claim[], editor: Editor): Promise<Reservation> => {
		const [first, ...rest] = claims.flatMap((claim) => reservation(claim, editor));
		if (!first) return { claimed: [], unseenBytes: 0 };
		const outcomes = await db.batch([first, ...rest]);
		const unseen = claims.filter((_, index) => {
			const [, created, charged] = outcomes.slice(index * STEPS_PER_CLAIM) as unknown[][];
			return created?.length === 0 && charged?.length === 1;
		});
		return { claimed: await claimedObjects(claims), unseenBytes: unseen.reduce((total, { file }) => total + file.sizeBytes, 0) };
	};

	const refund = async (sizeBytes: ByteCount): Promise<void> => {
		if (sizeBytes === 0) return;
		await db.update(storageUsage).set({ usedBytes: sql`max(0, ${storageUsage.usedBytes} - ${sizeBytes})` });
	};

	const claimedObjects = (claims: readonly Claim[]): Promise<ClaimedObject[]> =>
		db
			.select({ claimId: storageClaims.id, key: storedObjects.key, state: storedObjects.state })
			.from(storageClaims)
			.innerJoin(storedObjects, eq(storedObjects.key, storageClaims.objectKey))
			.where(inArray(storageClaims.id, claims.map(({ id }) => id)));

	const eraseMarked = async (marked: readonly { key: string; sizeBytes: number }[]): Promise<FreedObject[]> => {
		if (marked.length === 0) return [];
		const keys = marked.map(({ key }) => key);
		await env.R2.delete(keys);
		await db.batch([
			releaseUsage(db, keys),
			db.delete(storedObjects).where(and(sql`${storedObjects.key} in ${listed(keys)}`, eq(storedObjects.state, 'deleting')))
		]);
		return marked.map(({ key, sizeBytes }) => ({ key: key as ObjectKey, sizeBytes }));
	};

	const markDeletable = (keys: readonly string[]) =>
		db
			.update(storedObjects)
			.set({ state: 'deleting', updatedAt: now() })
			.where(
				and(
					sql`${storedObjects.key} in ${listed(keys)}`,
					eq(storedObjects.origin, 'recorded'),
					ne(storedObjects.state, 'deleting'),
					not(isReferenced),
					not(isClaimed)
				)
			)
			.returning({ key: storedObjects.key, sizeBytes: storedObjects.sizeBytes });

	const release = async (claims: readonly Claim[]): Promise<void> => {
		const keys = claims.map(({ file }) => file.key);
		const [, , marked] = await db.batch([
			db.delete(storageClaims).where(inArray(storageClaims.id, claims.map(({ id }) => id))),
			db
				.update(storedObjects)
				.set({ origin: 'recorded' })
				.where(and(sql`${storedObjects.key} in ${listed(keys)}`, eq(storedObjects.origin, 'found'), isReferenced)),
			markDeletable(keys)
		]);
		await eraseMarked(marked);
	};

	const write = async ({ key, content, contentType }: StorableFile): Promise<void> => {
		const stored = await env.R2.head(key);
		if (content.kind === 'stream') {
			if (stored) return requireMatch(content);
			await env.R2.put(key, content.stream, { httpMetadata: { contentType }, sha256: content.sha256 }).catch(rejectMismatch);
			return;
		}
		if (!stored) await env.R2.put(key, content.bytes, { httpMetadata: { contentType } });
	};

	const confirm = (keys: readonly ObjectKey[]) =>
		db
			.update(storedObjects)
			.set({ state: 'stored', updatedAt: now() })
			.where(and(sql`${storedObjects.key} in ${listed(keys)}`, eq(storedObjects.state, 'reserved')));

	const keep: ObjectStore['keep'] = async ({ editor, files, use }) => {
		const claims = files.map((file) => ({ id: createId<'claim'>('claim_'), file }));
		const store = async (claimed: readonly ClaimedObject[]) => {
			if (claimed.length < claims.length) throw notEnoughSpace();
			const vanishing = new Set(claimed.filter(({ state }) => state === 'deleting').map(({ key }) => key));
			if (vanishing.size > 0) return { retryWith: files.map((file) => (vanishing.has(file.key) ? withAlternateKey(file) : file)) };
			for (const file of files) await write(file);
			const keys = files.map(({ key }) => key);
			await confirm(keys);
			return { result: await use(keys) };
		};
		const attempt = async () => {
			const { claimed, unseenBytes } = await reserve(claims, editor);
			const outcome = await store(claimed).catch(async (error: unknown) => {
				await refund(unseenBytes).catch(reportLeftovers);
				throw error;
			});
			if ('retryWith' in outcome) await refund(unseenBytes);
			return outcome;
		};
		const outcome = await attempt().finally(() => release(claims).catch(reportLeftovers));
		return 'retryWith' in outcome ? keep({ editor, files: outcome.retryWith!, use }) : outcome.result;
	};

	return {
		fits: async (sizeBytes) => {
			const rows = await db.select({ usedBytes: storageUsage.usedBytes }).from(storageUsage);
			return roundedDown(rows[0]?.usedBytes ?? 0, coarseStepOf(limitBytes)) + sizeBytes <= limitBytes;
		},
		keep,
		free: async (keys) => eraseMarked(keys.length > 0 ? await markDeletable(keys) : []),
		freeAbandoned: async ({ now: at, limit }) => {
			await db.delete(storageClaims).where(lte(storageClaims.createdAt, hoursBefore(at, STALE_CLAIM_HOURS)));
			const abandoned = await db
				.select({ key: storedObjects.key })
				.from(storedObjects)
				.where(
					and(
						eq(storedObjects.origin, 'recorded'),
						ne(storedObjects.state, 'deleting'),
						or(eq(storedObjects.state, 'reserved'), lte(storedObjects.updatedAt, daysBefore(at, UNREFERENCED_DAYS))),
						not(isReferenced),
						not(isClaimed)
					)
				)
				.limit(limit);
			const interrupted = await db
				.select({ key: storedObjects.key, sizeBytes: storedObjects.sizeBytes })
				.from(storedObjects)
				.where(and(eq(storedObjects.state, 'deleting'), lte(storedObjects.updatedAt, hoursBefore(at, STALE_CLAIM_HOURS))))
				.limit(limit);
			const marked = abandoned.length > 0 ? await markDeletable(abandoned.map(({ key }) => key)) : [];
			return eraseMarked([...marked, ...interrupted]);
		}
	};
}
