import type { TenantRole } from './tenants.type';

export type LibraryAccess = {
	user: { isAdmin: boolean };
	role: TenantRole | null;
};

export const canEditLibrary = ({ user, role }: LibraryAccess): boolean =>
	user.isAdmin || role === 'owner' || role === 'member';

export const canManagePeople = ({ user, role }: LibraryAccess): boolean =>
	user.isAdmin || role === 'owner';
