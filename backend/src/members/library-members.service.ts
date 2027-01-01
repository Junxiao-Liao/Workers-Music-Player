import type { AuditActor } from '../audit/audit.query';
import type { Db } from '../db';
import { apiError } from '../http/api-error';
import type { Id } from '../shared/shared.type';
import type { TenantRole } from '../tenants/tenants.type';
import { createUsersRepository, type UsersRepository } from '../users/users.repository';
import { isDemoUser } from '../users/demo-user';
import { toLibraryMemberDto } from './members.dto';
import { createMembersRepository, type MembersRepository } from './members.repository';
import { createMembersService, type MembersService } from './members.service';
import type { LibraryMemberDto, MembershipChange, MembershipRoleChange } from './members.type';

export type AddLibraryMemberInput = {
	actor: AuditActor;
	tenantId: Id<'tenant'>;
	username: string;
	role: TenantRole;
};

export type LibraryMembersService = {
	list(tenantId: Id<'tenant'>): Promise<{ items: LibraryMemberDto[] }>;
	add(input: AddLibraryMemberInput): Promise<LibraryMemberDto>;
	changeRole(input: MembershipRoleChange): Promise<LibraryMemberDto>;
	remove(input: MembershipChange): Promise<void>;
};

export type LibraryMembersServiceDependencies = {
	membersRepository: MembersRepository;
	membersService: MembersService;
	usersRepository: UsersRepository;
};

export function createLibraryMembersService(
	deps: LibraryMembersServiceDependencies
): LibraryMembersService {
	return {
		list: async (tenantId) => ({
			items: (await deps.membersRepository.list({ tenantId })).map(({ membership, user }) =>
				toLibraryMemberDto(membership, user)
			)
		}),
		add: async ({ actor, tenantId, username, role }) => {
			const user = await deps.usersRepository.findByUsername(username);
			if (!user?.isActive || isDemoUser(user)) throw userNotFound();
			const membership = await deps.membersService.add({ actor, tenantId, userId: user.id, role });
			return toLibraryMemberDto(membership, user);
		},
		changeRole: async (input) => {
			const member = await deps.membersRepository.find(input);
			if (!member) throw userNotFound();
			if (isDemoUser(member.user) && input.role !== 'viewer') {
				throw apiError(403, 'insufficient_role', 'Demo account must be viewer-only.');
			}
			const membership = await deps.membersService.changeRole(input);
			if (!membership) throw userNotFound();
			return toLibraryMemberDto(membership, member.user);
		},
		remove: async (input) => {
			if (!(await deps.membersService.remove(input))) throw userNotFound();
		}
	};
}

export function createLibraryMembersServiceForDb(db: Db): LibraryMembersService {
	const membersRepository = createMembersRepository(db);
	return createLibraryMembersService({
		membersRepository,
		membersService: createMembersService({ membersRepository }),
		usersRepository: createUsersRepository(db)
	});
}

function userNotFound() {
	return apiError(404, 'user_not_found', 'User not found.');
}
