import type { Id } from '../../shared/shared.type';
import type { LibraryMembershipDto, TenantDto, TenantRole } from '../../tenants/tenants.type';
import type { UserDto } from '../../users/users.type';
import type { AdminListQuery } from '../admin.type';

export type LibraryDto = TenantDto & {
	memberCount: number;
	trackCount: number;
};

export type LibraryPersonDto = LibraryMembershipDto & {
	user: UserDto;
};

export type LibraryListQuery = AdminListQuery & {
	excludeUserId?: Id<'user'> | undefined;
};

export type LibraryPersonInput = {
	userId: Id<'user'>;
	role: TenantRole;
};

export type CreateLibraryInput = {
	name: string;
	ownerUserId: Id<'user'>;
	members: LibraryPersonInput[];
};

export type UpdateLibraryInput = {
	name: string;
};
