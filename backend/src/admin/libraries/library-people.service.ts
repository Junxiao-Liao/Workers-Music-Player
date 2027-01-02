import type { Db } from '../../db';
import { apiError } from '../../http/api-error';
import { createMembersRepository } from '../../members/members.repository';
import { createMembersService } from '../../members/members.service';
import { decodeOffsetCursor, encodeOffsetCursor } from '../../shared/cursor';
import type { Id } from '../../shared/shared.type';
import { toTenantMembershipDto } from '../../tenants/tenants.dto';
import type { LibraryMembershipDto, TenantRole } from '../../tenants/tenants.type';
import { toUserDto } from '../../users/users.dto';
import type { AdminActor, AdminListQuery, AdminListResponse } from '../admin.type';
import { requirePerson } from '../people/people.lookup';
import { createPeopleRepository } from '../people/people.repository';
import { requireLibrary } from './libraries.lookup';
import { createLibrariesRepository } from './libraries.repository';
import type { LibraryPersonDto } from './libraries.type';

type LibraryPersonTarget = { actor: AdminActor; tenantId: Id<'tenant'>; userId: Id<'user'> };

export type LibraryPeopleService = {
	list(input: Pick<AdminListQuery, 'limit' | 'cursor'> & { tenantId: Id<'tenant'> }): Promise<AdminListResponse<LibraryPersonDto>>;
	add(input: LibraryPersonTarget & { role: TenantRole }): Promise<LibraryMembershipDto>;
	changeRole(input: LibraryPersonTarget & { role: TenantRole }): Promise<LibraryMembershipDto>;
	remove(input: LibraryPersonTarget): Promise<void>;
};

const membershipNotFound = () => apiError(404, 'tenant_not_found', 'Membership not found.');

export function createLibraryPeopleService(db: Db): LibraryPeopleService {
	const libraries = createLibrariesRepository(db);
	const people = createPeopleRepository(db);
	const membersRepository = createMembersRepository(db);
	const members = createMembersService({ membersRepository });

	const requireTarget = async ({ tenantId, userId }: LibraryPersonTarget) => {
		const library = await requireLibrary(libraries, tenantId);
		await requirePerson(people, userId);
		return library;
	};

	return {
		list: async ({ tenantId, limit, cursor }) => {
			await requireLibrary(libraries, tenantId);
			const offset = decodeOffsetCursor(cursor);
			const rows = await membersRepository.list({ tenantId, limit: limit + 1, offset });
			return {
				items: rows.slice(0, limit).map(({ membership, tenant, user }) => ({
					...toTenantMembershipDto(membership, tenant),
					user: toUserDto(user)
				})),
				nextCursor: rows.length > limit ? encodeOffsetCursor(offset + limit) : null
			};
		},
		add: async (input) => {
			const library = await requireTarget(input);
			return toTenantMembershipDto(await members.add(input), library);
		},
		changeRole: async (input) => {
			const library = await requireTarget(input);
			const membership = await members.changeRole(input);
			if (!membership) throw membershipNotFound();
			return toTenantMembershipDto(membership, library);
		},
		remove: async (input) => {
			await requireTarget(input);
			if (!(await members.remove(input))) throw membershipNotFound();
		}
	};
}
