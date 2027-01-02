import type { TenantMembershipDto, TrackDto } from '../api/client';

export type LibraryRole = NonNullable<TenantMembershipDto['role']>;

type SessionAccess = {
	user: { isAdmin: boolean };
	tenants: readonly TenantMembershipDto[];
};

type MaybeSession = SessionAccess | undefined;

export const libraryRoles = ['owner', 'member', 'viewer'] as const satisfies readonly LibraryRole[];

const editingRoles: ReadonlySet<LibraryRole> = new Set<LibraryRole>(['owner', 'member']);
const sharingRoles: ReadonlySet<LibraryRole> = new Set<LibraryRole>(['owner']);

const holdsRole = (roles: ReadonlySet<LibraryRole>) => (session: MaybeSession, libraryId: string): boolean => {
	if (!session) return false;
	const role = session.tenants.find(({ tenantId }) => tenantId === libraryId)?.role ?? null;
	return session.user.isAdmin || (role !== null && roles.has(role));
};

export const canEditLibrary = holdsRole(editingRoles);

export const canShareLibrary = holdsRole(sharingRoles);

export const canAdminister = (session: MaybeSession): boolean => session?.user.isAdmin ?? false;

export const editableLibraries = (session: MaybeSession): readonly TenantMembershipDto[] =>
	session?.tenants.filter(({ tenantId }) => canEditLibrary(session, tenantId)) ?? [];

export const hasAnyEditableLibrary = (session: MaybeSession): boolean => editableLibraries(session).length > 0;

export const otherEditableLibraries = (session: MaybeSession, currentLibraryId: string | null): readonly TenantMembershipDto[] =>
	editableLibraries(session).filter(({ tenantId }) => tenantId !== currentLibraryId);

const commonLibraryOf = ([first, ...others]: readonly Pick<TrackDto, 'tenantId'>[]): string | null =>
	first && others.every(({ tenantId }) => tenantId === first.tenantId) ? first.tenantId : null;

export const librariesToAddTo = (session: MaybeSession, songs: readonly Pick<TrackDto, 'tenantId'>[]): readonly TenantMembershipDto[] =>
	otherEditableLibraries(session, commonLibraryOf(songs));
