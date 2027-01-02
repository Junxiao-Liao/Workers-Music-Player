import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db';
import { memberships, tenants } from '../tenants/tenants.orm';
import type { LibraryAccessInput, LibraryContext } from './middleware.type';

export async function resolveLibraryAccess(db: Db, { user, libraryId }: LibraryAccessInput): Promise<LibraryContext | null> {
	const [library] = await db
		.select({ role: memberships.role })
		.from(tenants)
		.leftJoin(
			memberships,
			and(eq(memberships.tenantId, tenants.id), eq(memberships.userId, user.id), isNull(memberships.deletedAt))
		)
		.where(and(eq(tenants.id, libraryId), isNull(tenants.deletedAt)))
		.limit(1);
	return library && (user.isAdmin || library.role) ? { id: libraryId, role: library.role } : null;
}
