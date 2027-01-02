import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { collectInBatches } from '../db/batch';
import type { Id, Iso8601 } from '../shared/shared.type';
import { toIso8601 } from '../shared/time';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { loadTrackDetails } from '../tracks/track-details.repository';
import { tracks } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import { playbackHistory } from './playback.orm';
import { isResumable } from './resumable';
import {
	decodeRecentCursor,
	encodeRecentCursor,
	toRecentTrackDto,
	type RecentTrackJoinedRow
} from './playback.dto';
import type { RecentTracksPage } from './playback.type';

export type UpsertHistoryInput = {
	userId: Id<'user'>;
	trackId: Id<'track'>;
	lastPlayedAt: Date;
	lastPositionMs: number;
	now: Date;
};

export type ListRecentInput = {
	viewer: Viewer;
	limit: number;
	cursor?: string | undefined;
};

export type ListContinueListeningInput = {
	viewer: Viewer;
	limit: number;
};

export type PlaybackRepository = {
	filterVisibleTrackIds(
		trackIds: Id<'track'>[],
		viewer: Viewer
	): Promise<Set<Id<'track'>>>;
	upsertHistory(input: UpsertHistoryInput): Promise<void>;
	listRecent(input: ListRecentInput): Promise<RecentTracksPage>;
	listContinueListening(input: ListContinueListeningInput): Promise<RecentTracksPage>;
};

export function createPlaybackRepository(db: Db): PlaybackRepository {
	return {
		filterVisibleTrackIds: async (trackIds, viewer) => {
			if (trackIds.length === 0) return new Set();
			const rows = await collectInBatches([...new Set(trackIds)], (batch) =>
				db
					.select({ id: tracks.id })
					.from(tracks)
					.where(
						and(
							inArray(tracks.id, batch),
							isReadableBy(tracks.tenantId, viewer),
							eq(tracks.status, 'ready' satisfies TrackStatus),
							isNull(tracks.deletedAt)
						)
					)
			);
			return new Set(rows.map((row) => row.id as Id<'track'>));
		},

		upsertHistory: async (input) => {
			await db
				.insert(playbackHistory)
				.values({
					userId: input.userId,
					trackId: input.trackId,
					lastPlayedAt: input.lastPlayedAt,
					lastPositionMs: input.lastPositionMs,
					updatedAt: input.now
				})
				.onConflictDoUpdate({
					target: [playbackHistory.userId, playbackHistory.trackId],
					set: {
						lastPlayedAt: sql`excluded.last_played_at`,
						lastPositionMs: sql`excluded.last_position_ms`,
						updatedAt: sql`excluded.updated_at`
					},
					setWhere: sql`excluded.last_played_at >= ${playbackHistory.lastPlayedAt}`
				});
		},

		listRecent: async (input) => {
			const conditions = [
				eq(playbackHistory.userId, input.viewer.id),
				isReadableBy(tracks.tenantId, input.viewer),
				isNull(tracks.deletedAt)
			];

			if (input.cursor) {
				const c = decodeRecentCursor(input.cursor);
				const cursorDate = new Date(c.lastPlayedAt);
				conditions.push(
					or(
						lt(playbackHistory.lastPlayedAt, cursorDate),
						and(
							eq(playbackHistory.lastPlayedAt, cursorDate),
							lt(playbackHistory.trackId, c.trackId)
						)!
					)!
				);
			}

			const rows = await db
				.select()
				.from(playbackHistory)
				.innerJoin(tracks, eq(tracks.id, playbackHistory.trackId))
				.where(and(...conditions))
				.orderBy(desc(playbackHistory.lastPlayedAt), desc(playbackHistory.trackId))
				.limit(input.limit + 1);

			const hasMore = rows.length > input.limit;
			const sliced = rows.slice(0, input.limit);

			const detailsOf = await loadTrackDetails(db, sliced.map((r) => r.tracks));
			const items = sliced.map((r) =>
				toRecentTrackDto({
					playback: r.playback_history as RecentTrackJoinedRow['playback'],
					track: r.tracks as RecentTrackJoinedRow['track'],
					details: detailsOf(r.tracks)
				})
			);

			let nextCursor: string | null = null;
			if (hasMore && sliced.length > 0) {
				const last = sliced[sliced.length - 1]!.playback_history as RecentTrackJoinedRow['playback'];
				const lastPlayedAtIso = toIso8601(toDate(last.lastPlayedAt)) as Iso8601;
				nextCursor = encodeRecentCursor(lastPlayedAtIso, last.trackId as Id<'track'>);
			}

			return { items, nextCursor };
		},

		listContinueListening: async (input) => {
			const rows = await db
				.select()
				.from(playbackHistory)
				.innerJoin(tracks, eq(tracks.id, playbackHistory.trackId))
				.where(
					and(
						eq(playbackHistory.userId, input.viewer.id),
						isReadableBy(tracks.tenantId, input.viewer),
						isNull(tracks.deletedAt),
						isResumable
					)
				)
				.orderBy(desc(playbackHistory.lastPlayedAt), desc(playbackHistory.trackId))
				.limit(input.limit);

			const detailsOf = await loadTrackDetails(db, rows.map((r) => r.tracks));
			const items = rows.map((r) =>
				toRecentTrackDto({
					playback: r.playback_history as RecentTrackJoinedRow['playback'],
					track: r.tracks as RecentTrackJoinedRow['track'],
					details: detailsOf(r.tracks)
				})
			);

			return { items, nextCursor: null };
		}
	};
}

function toDate(value: Date | number): Date {
	return value instanceof Date ? value : new Date(value * 1000);
}
