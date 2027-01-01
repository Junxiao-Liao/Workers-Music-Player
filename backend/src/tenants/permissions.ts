import type { TenantRole } from './tenants.type';

export type LibraryAccess = {
	user: { isAdmin: boolean };
	role: TenantRole | null;
};

export const editorRoles: readonly TenantRole[] = ['owner', 'member'];

export const canEditLibrary = ({ user, role }: LibraryAccess): boolean =>
	user.isAdmin || (role !== null && editorRoles.includes(role));

export const canManagePeople = ({ user, role }: LibraryAccess): boolean =>
	user.isAdmin || role === 'owner';
