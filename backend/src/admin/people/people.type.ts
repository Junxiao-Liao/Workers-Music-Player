import type { Id } from '../../shared/shared.type';
import type { LibraryMembershipDto, TenantRole } from '../../tenants/tenants.type';
import type { UserDto } from '../../users/users.type';
import type { AdminListQuery } from '../admin.type';

export type PersonDto = UserDto & {
	workspaceCount: number;
	onlyLibrary: { name: string; role: TenantRole } | null;
};

export type PersonDetailDto = UserDto & {
	memberships: LibraryMembershipDto[];
};

export type PersonListQuery = AdminListQuery & {
	includeInactive: boolean;
	excludeTenantId?: Id<'tenant'> | undefined;
};

export type CreatePersonInput = {
	username: string;
	password: string;
	isAdmin: boolean;
	initialMembership?: { tenantId: Id<'tenant'>; role: TenantRole } | undefined;
};

export type UpdatePersonInput = {
	username?: string | undefined;
	isAdmin?: boolean | undefined;
	isActive?: boolean | undefined;
};
