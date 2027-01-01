import type { AuditEntry } from '../audit/audit.query';
import { isUniqueViolation } from '../db/sql-error';
import { apiError } from '../http/api-error';
import type { MembersRepository } from './members.repository';
import type {
	MembershipChange,
	MembershipKey,
	MembershipRoleChange,
	MembershipRow
} from './members.type';

export type MembersService = {
	add(input: MembershipRoleChange): Promise<MembershipRow>;
	changeRole(input: MembershipRoleChange): Promise<MembershipRow | null>;
	remove(input: MembershipChange): Promise<MembershipRow | null>;
};

export type MembersServiceDependencies = {
	membersRepository: MembersRepository;
	now?: () => Date;
};

export function createMembersService(deps: MembersServiceDependencies): MembersService {
	const now = deps.now ?? (() => new Date());

	const auditOf = (
		action: 'create' | 'update' | 'delete',
		{ actor, tenantId, userId }: MembershipChange,
		stamp: Date,
		body: unknown
	): AuditEntry => ({
		actor,
		action: `membership.${action}`,
		targetType: 'membership',
		targetId: `${tenantId}:${userId}`,
		tenantId,
		body,
		now: stamp
	});

	const refuseIfStillMember = async (key: MembershipKey): Promise<null> => {
		if (await deps.membersRepository.find(key)) throw lastOwner();
		return null;
	};

	return {
		add: async ({ actor, tenantId, userId, role }) => {
			const stamp = now();
			try {
				return await deps.membersRepository.insert({
					tenantId,
					userId,
					role,
					now: stamp,
					audit: auditOf('create', { actor, tenantId, userId }, stamp, { userId, role })
				});
			} catch (error) {
				if (isUniqueViolation(error, 'memberships.user_id')) {
					throw apiError(409, 'already_member', 'User is already a member.');
				}
				throw error;
			}
		},
		changeRole: async ({ actor, tenantId, userId, role }) => {
			const stamp = now();
			const updated = await deps.membersRepository.updateRoleKeepingOwner({
				tenantId,
				userId,
				role,
				now: stamp,
				audit: auditOf('update', { actor, tenantId, userId }, stamp, { role })
			});
			return updated ?? refuseIfStillMember({ tenantId, userId });
		},
		remove: async ({ actor, tenantId, userId }) => {
			const stamp = now();
			const removed = await deps.membersRepository.removeKeepingOwner({
				tenantId,
				userId,
				now: stamp,
				audit: auditOf('delete', { actor, tenantId, userId }, stamp, {})
			});
			return removed ?? refuseIfStillMember({ tenantId, userId });
		}
	};
}

export function lastOwner() {
	return apiError(422, 'cannot_remove_last_owner', 'Cannot remove or demote the last tenant owner.');
}
