import { z } from 'zod';
import type { Id } from '../shared/shared.type';
import { fromUnixTimestampSeconds } from '../shared/time';
import { tenantRoleSchema } from '../tenants/tenants.dto';
import { usernameSchema } from '../users/users.dto';
import type { LibraryMemberDto, MembershipRow } from './members.type';

export const addLibraryMemberSchema = z.object({
	username: usernameSchema,
	role: tenantRoleSchema
});

export const changeLibraryMemberSchema = z.object({
	role: tenantRoleSchema
});

export function toLibraryMemberDto(
	membership: MembershipRow,
	user: { username: string }
): LibraryMemberDto {
	return {
		userId: membership.userId as Id<'user'>,
		username: user.username,
		role: membership.role,
		createdAt: fromUnixTimestampSeconds(membership.createdAt)
	};
}
