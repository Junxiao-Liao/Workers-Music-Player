import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { positionSource } from '../db/positions';
import { collectInBatches, runInBatches } from '../db/batch';
import { playbackHistory } from '../playback/playback.orm';
import { isResumable } from '../playback/resumable';
import type { Id } from '../shared/shared.type';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { loadTrackDetails } from '../tracks/track-details.repository';
import { tracks, type TrackRow } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import { queueItems } from './queue.orm';
import type { QueueItemRow, QueueItemWithTrack } from './queue.dto';

export type ListItemsInput = {
	viewer: Viewer;
};

export type FindItemInput = {
	viewer: Viewer;
	itemId: Id<'queue_item'>;
};

export type InsertManyInput = {
	items: Array<{
		id: Id<'queue_item'>;
		userId: Id<'user'>;
		trackId: Id<'track'>;
		positionFrac: number;
		isCurrent: boolean;
		addedAt: Date;
		updatedAt: Date;
	}>;
};

export type SetPositionsInput = {
	userId: Id<'user'>;
	updates: Array<{ id: Id<'queue_item'>; positionFrac: number }>;
	now: Date;
};

export type UpdateItemInput = {
	userId: Id<'user'>;
	itemId: Id<'queue_item'>;
	set: { positionFrac?: number; isCurrent?: boolean };
	now: Date;
};

export type ClearCurrentInput = {
	userId: Id<'user'>;
	exceptItemId: Id<'queue_item'> | null;
	now: Date;
};

export type SoftDeleteItemInput = {
	userId: Id<'user'>;
	itemId: Id<'queue_item'>;
	now: Date;
};

export type SoftDeleteItemsInput = {
	userId: Id<'user'>;
	itemIds: readonly Id<'queue_item'>[];
	now: Date;
};

export type SoftDeleteAllInput = {
	userId: Id<'user'>;
	now: Date;
};

export type QueueRepository = {
	listItemsWithTracks(input: ListItemsInput): Promise<QueueItemWithTrack[]>;
	findResumePosition(input: { userId: Id<'user'>; trackId: Id<'track'> }): Promise<number>;
	findItem(input: FindItemInput): Promise<QueueItemRow | null>;
	findTrackStatuses(trackIds: readonly Id<'track'>[], viewer: Viewer): Promise<Map<string, TrackStatus>>;
	insertManyItems(input: InsertManyInput): Promise<void>;
	setPositions(input: SetPositionsInput): Promise<void>;
	updateItem(input: UpdateItemInput): Promise<QueueItemRow | null>;
	clearCurrent(input: ClearCurrentInput): Promise<void>;
	softDeleteItem(input: SoftDeleteItemInput): Promise<QueueItemRow | null>;
	softDeleteItems(input: SoftDeleteItemsInput): Promise<void>;
	softDeleteAll(input: SoftDeleteAllInput): Promise<void>;
};

export function createQueueRepository(db: Db): QueueRepository {
	return {
		listItemsWithTracks: async (input) => {
			const rows = await db
				.select()
				.from(queueItems)
				.innerJoin(tracks, eq(tracks.id, queueItems.trackId))
				.where(
					and(
						eq(queueItems.userId, input.viewer.id),
						isReadableBy(tracks.tenantId, input.viewer),
						isNull(queueItems.deletedAt),
						eq(tracks.status, 'ready' satisfies TrackStatus),
						isNull(tracks.deletedAt)
					)
				)
				.orderBy(asc(queueItems.positionFrac), asc(queueItems.id));

			const result = rows.map((r) => ({
				row: r.queue_items as QueueItemRow,
				track: r.tracks as TrackRow
			}));
			const detailsOf = await loadTrackDetails(db, result.map(({ track }) => track));
			return result.map((item) => ({ ...item, details: detailsOf(item.track) }));
		},

		findResumePosition: async ({ userId, trackId }) => {
			const rows = await db
				.select({ positionMs: playbackHistory.lastPositionMs })
				.from(playbackHistory)
				.innerJoin(tracks, eq(tracks.id, playbackHistory.trackId))
				.where(
					and(
						eq(playbackHistory.userId, userId),
						eq(playbackHistory.trackId, trackId),
						isResumable
					)
				)
				.limit(1);
			return rows[0]?.positionMs ?? 0;
		},

		findItem: async (input) => {
			const rows = await db
				.select({ item: queueItems })
				.from(queueItems)
				.innerJoin(tracks, eq(tracks.id, queueItems.trackId))
				.where(
					and(
						eq(queueItems.id, input.itemId),
						eq(queueItems.userId, input.viewer.id),
						isReadableBy(tracks.tenantId, input.viewer),
						isNull(queueItems.deletedAt)
					)
				)
				.limit(1);
			return rows[0]?.item ?? null;
		},

		findTrackStatuses: async (trackIds, viewer) => {
			const rows = await collectInBatches([...new Set(trackIds)], (batch) =>
				db
					.select({ id: tracks.id, status: tracks.status })
					.from(tracks)
					.where(and(inArray(tracks.id, batch), isReadableBy(tracks.tenantId, viewer), isNull(tracks.deletedAt)))
			);
			return new Map(rows.map((row) => [row.id, row.status]));
		},

		insertManyItems: async (input) => {
			if (input.items.length === 0) return;

			const rows = input.items.map((i) => ({
				id: i.id,
				userId: i.userId,
				trackId: i.trackId,
				positionFrac: i.positionFrac,
				isCurrent: i.isCurrent,
				addedAt: i.addedAt,
				updatedAt: i.updatedAt
			}));

			const D1_QUEUE_ROWS_PER_INSERT = 10;
			for (let i = 0; i < rows.length; i += D1_QUEUE_ROWS_PER_INSERT) {
				await db
					.insert(queueItems)
					.values(rows.slice(i, i + D1_QUEUE_ROWS_PER_INSERT))
					.onConflictDoUpdate({
						target: queueItems.id,
						set: {
							trackId: sql`excluded.track_id`,
							positionFrac: sql`excluded.position_frac`,
							isCurrent: sql`excluded.is_current`,
							updatedAt: sql`excluded.updated_at`,
							deletedAt: sql`null`
						},
						setWhere: sql`${queueItems.userId} = excluded.user_id`
					});
			}
		},

		setPositions: async (input) => {
			if (input.updates.length === 0) return;
			const placements = positionSource(input.updates);
			await db
				.update(queueItems)
				.set({ positionFrac: placements.positionFrac, updatedAt: input.now })
				.from(placements.rows)
				.where(
					and(
						eq(queueItems.id, placements.id),
						eq(queueItems.userId, input.userId),
						isNull(queueItems.deletedAt)
					)
				);
		},

		updateItem: async (input) => {
			const set: Record<string, unknown> = { updatedAt: input.now };
			if (input.set.positionFrac !== undefined) set.positionFrac = input.set.positionFrac;
			if (input.set.isCurrent !== undefined) set.isCurrent = input.set.isCurrent;

			await db
				.update(queueItems)
				.set(set as never)
				.where(
					and(
						eq(queueItems.id, input.itemId),
						eq(queueItems.userId, input.userId),
						isNull(queueItems.deletedAt)
					)
				);

			const rows = await db
				.select()
				.from(queueItems)
				.where(eq(queueItems.id, input.itemId))
				.limit(1);
			return rows[0] ?? null;
		},

		clearCurrent: async (input) => {
			const conditions = [
				eq(queueItems.userId, input.userId),
				eq(queueItems.isCurrent, true),
				isNull(queueItems.deletedAt)
			];
			if (input.exceptItemId) {
				conditions.push(ne(queueItems.id, input.exceptItemId));
			}

			await db
				.update(queueItems)
				.set({ isCurrent: false, updatedAt: input.now })
				.where(and(...conditions));
		},

		softDeleteItem: async (input) => {
			const rows = await db
				.update(queueItems)
				.set({ deletedAt: input.now, updatedAt: input.now })
				.where(
					and(
						eq(queueItems.id, input.itemId),
						eq(queueItems.userId, input.userId),
						isNull(queueItems.deletedAt)
					)
				)
				.returning();
			return rows[0] ?? null;
		},

		softDeleteItems: ({ userId, itemIds, now }) =>
			runInBatches(itemIds, (batch) =>
				db
					.update(queueItems)
					.set({ deletedAt: now, updatedAt: now })
					.where(
						and(
							inArray(queueItems.id, batch),
							eq(queueItems.userId, userId),
							isNull(queueItems.deletedAt)
						)
					)
			),

		softDeleteAll: async (input) => {
			await db
				.update(queueItems)
				.set({ deletedAt: input.now, updatedAt: input.now, isCurrent: false })
				.where(
					and(
						eq(queueItems.userId, input.userId),
						isNull(queueItems.deletedAt)
				)
				);
		}
	};
}
