import { and, asc, eq, inArray, isNull, notExists } from 'drizzle-orm';
import { sessions } from '../../auth/auth.orm';
import type { Db } from '../../db';
import { collectInBatches } from '../../db/batch';
import { decodeOffsetCursor, encodeOffsetCursor } from '../../shared/cursor';
import type { Id } from '../../shared/shared.type';
import { toTenantDto } from '../../tenants/tenants.dto';
import { memberships, tenants } from '../../tenants/tenants.orm';
import type { TenantDto } from '../../tenants/tenants.type';
import { tracks } from '../../tracks/tracks.orm';
import { contains, countRows, countsById } from '../admin.query';
import type { AdminListResponse } from '../admin.type';
import type { LibraryDto, LibraryListQuery } from './libraries.type';

export type LibrariesRepository = {
	list(query: LibraryListQuery): Promise<AdminListResponse<LibraryDto>>;
	findById(tenantId: Id<'tenant'>): Promise<TenantDto | null>;
	leaveSessions(tenantId: Id<'tenant'>): Promise<void>;
};

export function createLibrariesRepository(db: Db): LibrariesRepository {
	const membershipOf = (userId: Id<'user'>) =>
		db
			.select({ id: memberships.id })
			.from(memberships)
			.where(and(eq(memberships.tenantId, tenants.id), eq(memberships.userId, userId), isNull(memberships.deletedAt)));

	const countsIn = async (table: typeof memberships | typeof tracks, tenantIds: readonly string[]) =>
		countsById(
			await collectInBatches(tenantIds, (batch) =>
				db
					.select({ id: table.tenantId, count: countRows })
					.from(table)
					.where(and(inArray(table.tenantId, batch), isNull(table.deletedAt)))
					.groupBy(table.tenantId)
			)
		);

	return {
		list: async ({ limit, cursor, q, excludeUserId }) => {
			const offset = decodeOffsetCursor(cursor);
			const rows = await db
				.select()
				.from(tenants)
				.where(
					and(
						isNull(tenants.deletedAt),
						q ? contains(tenants.name, q) : undefined,
						excludeUserId ? notExists(membershipOf(excludeUserId)) : undefined
					)
				)
				.orderBy(asc(tenants.name), asc(tenants.id))
				.limit(limit + 1)
				.offset(offset);
			const page = rows.slice(0, limit);
			const tenantIds = page.map(({ id }) => id);
			const [people, songs] = [await countsIn(memberships, tenantIds), await countsIn(tracks, tenantIds)];
			return {
				items: page.map((tenant) => ({
					...toTenantDto(tenant),
					memberCount: people.get(tenant.id) ?? 0,
					trackCount: songs.get(tenant.id) ?? 0
				})),
				nextCursor: rows.length > limit ? encodeOffsetCursor(offset + limit) : null
			};
		},
		findById: async (tenantId) => {
			const [row] = await db
				.select()
				.from(tenants)
				.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
				.limit(1);
			return row ? toTenantDto(row) : null;
		},
		leaveSessions: async (tenantId) => {
			await db.update(sessions).set({ activeTenantId: null }).where(eq(sessions.activeTenantId, tenantId));
		}
	};
}
