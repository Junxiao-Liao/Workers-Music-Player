import { and, desc, eq, or, sql } from 'drizzle-orm';
import { artists, trackArtists } from '../../artists/artists.orm';
import { loadArtistsByTrackIds } from '../../artists/track-artists.repository';
import { auditLogs } from '../../audit/audit.orm';
import type { Db } from '../../db';
import { runInBatches } from '../../db/batch';
import { decodeOffsetCursor, encodeOffsetCursor } from '../../shared/cursor';
import { createId } from '../../shared/id';
import type { Id } from '../../shared/shared.type';
import { tenants } from '../../tenants/tenants.orm';
import { coverUrlForTrack, toTrackDto } from '../../tracks/tracks.dto';
import { tracks } from '../../tracks/tracks.orm';
import type { SongDto, SongListQuery } from './songs.type';
import { contains } from '../admin.query';
import type { AdminListResponse } from '../admin.type';

const AUDIT_ROWS_PER_INSERT = 12;

export type SongsRepository = {
	list(query: SongListQuery): Promise<AdminListResponse<SongDto>>;
	findCoverKey(trackId: Id<'track'>): Promise<string | null>;
	recordDeletions(input: {
		actorId: Id<'user'>;
		now: Date;
		entries: Array<{
			trackId: Id<'track'>;
			tenantId: Id<'tenant'>;
			audioR2Key: string;
			sizeBytes: number;
			r2Deleted: boolean;
		}>;
	}): Promise<void>;
};

export function createSongsRepository(db: Db): SongsRepository {
	return {
		list: async (query) => {
			const offset = decodeOffsetCursor(query.cursor);
			const filters = [sql`1 = 1`];

			if (query.q) {
				filters.push(
					or(
						contains(tracks.title, query.q),
						contains(tracks.album, query.q),
						sql`EXISTS (
							SELECT 1 FROM ${trackArtists}
							INNER JOIN ${artists} ON ${artists.id} = ${trackArtists.artistId}
							WHERE ${trackArtists.trackId} = ${tracks.id}
								AND ${artists.deletedAt} IS NULL
								AND ${contains(artists.name, query.q)}
						)`
					)!
				);
			}

			if (query.tenantId) {
				filters.push(eq(tracks.tenantId, query.tenantId));
			}

			const rows = await db
				.select({
					track: tracks,
					tenantName: tenants.name,
					tenantDeletedAt: tenants.deletedAt
				})
				.from(tracks)
				.leftJoin(tenants, eq(tracks.tenantId, tenants.id))
				.where(and(...filters))
				.orderBy(desc(tracks.createdAt), desc(tracks.id))
				.limit(query.limit + 1)
				.offset(offset);

			const page = rows.slice(0, query.limit);
			const artistMap = await loadArtistsByTrackIds(db, page.map((row) => row.track.id));

			return {
				items: page.map(({ track, tenantName, tenantDeletedAt }) => ({
					...toTrackDto(track, coverUrlForTrack(track), artistMap.get(track.id) ?? []),
					tenantName: tenantName ?? track.tenantId,
					tenantDeleted: tenantDeletedAt !== null,
					isDeleted: track.deletedAt !== null,
					audioR2Key: track.audioR2Key
				})),
				nextCursor: rows.length > query.limit ? encodeOffsetCursor(offset + query.limit) : null
			};
		},
		findCoverKey: async (trackId) => {
			const rows = await db.select({ key: tracks.coverR2Key }).from(tracks).where(eq(tracks.id, trackId)).limit(1);
			return rows[0]?.key ?? null;
		},
		recordDeletions: async ({ actorId, now, entries }) => {
			await runInBatches(
				entries,
				(batch) =>
					db.insert(auditLogs).values(
						batch.map((entry) => ({
							id: createId('aud_'),
							actorId,
							action: 'track.hard_delete',
							targetType: 'track' as const,
							targetId: entry.trackId,
							tenantId: entry.tenantId,
							meta: {
								audioR2Key: entry.audioR2Key,
								sizeBytes: entry.sizeBytes,
								r2Deleted: entry.r2Deleted
							},
							createdAt: now
						}))
					),
				AUDIT_ROWS_PER_INSERT
			);
		}
	};
}
