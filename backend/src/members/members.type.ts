import type { AuditActor } from '../audit/audit.query';
import type { Id, Iso8601 } from '../shared/shared.type';
import type { memberships, tenants } from '../tenants/tenants.orm';
import type { TenantRole } from '../tenants/tenants.type';
import type { users } from '../users/users.orm';

export type MembershipRow = typeof memberships.$inferSelect;

export type MembershipKey = {
	tenantId: Id<'tenant'>;
	userId: Id<'user'>;
};

export type MemberRow = {
	membership: MembershipRow;
	tenant: typeof tenants.$inferSelect;
	user: typeof users.$inferSelect;
};

export type MembershipChange = MembershipKey & {
	actor: AuditActor;
};

export type MembershipRoleChange = MembershipChange & {
	role: TenantRole;
};

export type LibraryMemberDto = {
	userId: Id<'user'>;
	username: string;
	role: TenantRole;
	createdAt: Iso8601;
};
