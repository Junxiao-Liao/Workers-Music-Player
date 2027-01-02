import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { isEditableBy } from '../tenants/library-scope';
import { tracks } from '../tracks/tracks.orm';
import type { Editor, Sha256Hex } from './storage.type';

export type SongCopy = typeof tracks.$inferSelect;

export type SongCopiesRepository = {
	findCopy(input: { originalSha256: Sha256Hex; tenantId: Id<'tenant'>; editor: Editor }): Promise<SongCopy | null>;
	exists(trackId: string): Promise<boolean>;
};

export function createSongCopiesRepository(db: Db): SongCopiesRepository {
	return {
		findCopy: async ({ originalSha256, tenantId, editor }) => {
			const rows = await db
				.select()
				.from(tracks)
				.where(
					and(
						or(eq(tracks.originalSha256, originalSha256), eq(tracks.audioHash, originalSha256)),
						eq(tracks.status, 'ready'),
						isNull(tracks.deletedAt),
						isEditableBy(tracks.tenantId, editor)
					)
				)
				.orderBy(desc(sql`${tracks.tenantId} = ${tenantId}`), desc(tracks.createdAt), desc(tracks.id))
				.limit(1);
			return rows[0] ?? null;
		},
		exists: async (trackId) => (await db.select({ id: tracks.id }).from(tracks).where(eq(tracks.id, trackId))).length > 0
	};
}
