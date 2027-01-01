import type { TenantMembershipDto } from '../api/client';

export type LibraryRole = TenantMembershipDto['role'];

export type LibraryAccess = {
	isAdmin: boolean;
	role: LibraryRole | null;
};

type SessionAccess = {
	user: { isAdmin: boolean };
	activeTenantId: string | null;
	tenants: readonly Pick<TenantMembershipDto, 'tenantId' | 'role'>[];
};

const noAccess: LibraryAccess = { isAdmin: false, role: null };
const editingRoles: ReadonlySet<LibraryRole> = new Set<LibraryRole>(['owner', 'member']);

export const libraryRoles = ['owner', 'member', 'viewer'] as const satisfies readonly LibraryRole[];

export function libraryAccess(session: SessionAccess | undefined): LibraryAccess {
	if (!session) return noAccess;
	const active = session.tenants.find((tenant) => tenant.tenantId === session.activeTenantId);
	return { isAdmin: session.user.isAdmin, role: active?.role ?? null };
}

export function canEdit({ isAdmin, role }: LibraryAccess): boolean {
	return isAdmin || (role !== null && editingRoles.has(role));
}

export function canShare({ isAdmin, role }: LibraryAccess): boolean {
	return isAdmin || role === 'owner';
}

export function canAdminister({ isAdmin }: LibraryAccess): boolean {
	return isAdmin;
}
