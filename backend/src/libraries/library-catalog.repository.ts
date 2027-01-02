import { and, asc, eq, isNull, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db';
import { contains } from '../db/contains';
import { apiError } from '../http/api-error';
import type { Id } from '../shared/shared.type';
import { fromUnixTimestampSeconds } from '../shared/time';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { memberships, tenants } from '../tenants/tenants.orm';
import { tracks } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import type { LibraryListItemDto } from './libraries.type';

export type LibraryCatalog = {
	list(input: { viewer: Viewer; q?: string | undefined; limit?: number | undefined }): Promise<LibraryListItemDto[]>;
	find(input: { viewer: Viewer; libraryId: Id<'tenant'> }): Promise<LibraryListItemDto | null>;
};

export const libraryNotFound = () => apiError(404, 'tenant_not_found', 'Library not found.');

export function createLibraryCatalog(db: Db): LibraryCatalog {
	const selectLibraries = (viewer: Viewer, condition?: SQL) =>
		db
			.select({
				id: tenants.id,
				name: tenants.name,
				role: memberships.role,
				trackCount: sql<number>`count(${tracks.id})`,
				totalDurationMs: sql<number>`coalesce(sum(${tracks.durationMs}), 0)`,
				createdAt: tenants.createdAt,
				updatedAt: tenants.updatedAt
			})
			.from(tenants)
			.leftJoin(
				memberships,
				and(eq(memberships.tenantId, tenants.id), eq(memberships.userId, viewer.id), isNull(memberships.deletedAt))
			)
			.leftJoin(
				tracks,
				and(eq(tracks.tenantId, tenants.id), isNull(tracks.deletedAt), eq(tracks.status, 'ready' satisfies TrackStatus))
			)
			.where(and(isReadableBy(tenants.id, viewer), condition))
			.groupBy(tenants.id)
			.orderBy(asc(tenants.name), asc(tenants.id))
			.$dynamic();

	type LibraryRow = Awaited<ReturnType<typeof selectLibraries>>[number];

	const toListItem = ({ id, createdAt, updatedAt, ...library }: LibraryRow): LibraryListItemDto => ({
		...library,
		id: id as Id<'tenant'>,
		createdAt: fromUnixTimestampSeconds(createdAt),
		updatedAt: fromUnixTimestampSeconds(updatedAt)
	});

	return {
		list: async ({ viewer, q, limit }) => {
			const query = selectLibraries(viewer, q ? contains(tenants.name, q) : undefined);
			return (await (limit === undefined ? query : query.limit(limit))).map(toListItem);
		},
		find: async ({ viewer, libraryId }) => {
			const [row] = await selectLibraries(viewer, eq(tenants.id, libraryId));
			return row ? toListItem(row) : null;
		}
	};
}
