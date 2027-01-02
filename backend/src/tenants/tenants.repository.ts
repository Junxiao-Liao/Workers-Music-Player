import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import { fromUnixTimestampSeconds } from '../shared/time';
import { isReadableBy, type Viewer } from './library-scope';
import { memberships, tenants } from './tenants.orm';
import type { TenantMembershipDto } from './tenants.type';

export type TenantsRepository = {
	listAccessibleLibrariesForUser(user: Viewer): Promise<TenantMembershipDto[]>;
};

export function createTenantsRepository(db: Db): TenantsRepository {
	return {
		listAccessibleLibrariesForUser: async (user) => {
			const rows = await db
				.select({ tenant: tenants, membership: memberships })
				.from(tenants)
				.leftJoin(
					memberships,
					and(eq(memberships.tenantId, tenants.id), eq(memberships.userId, user.id), isNull(memberships.deletedAt))
				)
				.where(isReadableBy(tenants.id, user))
				.orderBy(asc(tenants.name), asc(tenants.id));
			return rows.map(({ tenant, membership }) => ({
				tenantId: tenant.id as Id<'tenant'>,
				tenantName: tenant.name,
				role: membership?.role ?? null,
				createdAt: fromUnixTimestampSeconds((membership ?? tenant).createdAt)
			}));
		}
	};
}
