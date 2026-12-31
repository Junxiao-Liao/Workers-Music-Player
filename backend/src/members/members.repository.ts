import { and, asc, eq, exists, isNotNull, isNull, ne, notExists, or, type SQLWrapper } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { insertAudit, insertAuditIfChanged, type AuditEntry } from '../audit/audit.query';
import { sessions } from '../auth/auth.orm';
import type { Db } from '../db';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { memberships, tenants } from '../tenants/tenants.orm';
import type { TenantRole } from '../tenants/tenants.type';
import { users } from '../users/users.orm';
import type { MemberRow, MembershipKey, MembershipRow } from './members.type';

type AuditedKey = MembershipKey & { now: Date; audit: AuditEntry };
type AuditedRole = AuditedKey & { role: TenantRole };

export type MembersRepository = {
	list(input: { tenantId: Id<'tenant'>; limit?: number; offset?: number }): Promise<MemberRow[]>;
	find(key: MembershipKey): Promise<MemberRow | null>;
	insert(input: AuditedRole): Promise<MembershipRow>;
	updateRoleKeepingOwner(input: AuditedRole): Promise<MembershipRow | null>;
	removeKeepingOwner(input: AuditedKey): Promise<MembershipRow | null>;
	deleteUserKeepingOwners(input: Omit<AuditedKey, 'tenantId'>): Promise<boolean>;
};

export function createMembersRepository(db: Db): MembersRepository {
	const isActiveMembership = ({ tenantId, userId }: MembershipKey) =>
		and(
			eq(memberships.tenantId, tenantId),
			eq(memberships.userId, userId),
			isNull(memberships.deletedAt)
		);

	const selectMembers = () =>
		db
			.select({ membership: memberships, tenant: tenants, user: users })
			.from(memberships)
			.innerJoin(tenants, eq(memberships.tenantId, tenants.id))
			.innerJoin(users, eq(memberships.userId, users.id))
			.$dynamic();

	const selectOtherOwners = ({ tenantId, userId }: { tenantId: SQLWrapper | string; userId: string }) => {
		const otherOwner = alias(memberships, 'other_owner');
		return db
			.select({ id: otherOwner.id })
			.from(otherOwner)
			.innerJoin(users, eq(otherOwner.userId, users.id))
			.where(
				and(
					eq(otherOwner.tenantId, tenantId),
					ne(otherOwner.userId, userId),
					eq(otherOwner.role, 'owner'),
					isNull(otherOwner.deletedAt),
					eq(users.isActive, true),
					isNull(users.deletedAt)
				)
			);
	};

	const keepsAnOwner = (key: MembershipKey) =>
		or(ne(memberships.role, 'owner'), exists(selectOtherOwners(key)));

	const selectSoleOwnerships = (userId: Id<'user'>) =>
		db
			.select({ id: memberships.id })
			.from(memberships)
			.innerJoin(tenants, eq(memberships.tenantId, tenants.id))
			.where(
				and(
					eq(memberships.userId, userId),
					eq(memberships.role, 'owner'),
					isNull(memberships.deletedAt),
					isNull(tenants.deletedAt),
					notExists(selectOtherOwners({ tenantId: memberships.tenantId, userId }))
				)
			);

	const visible = and(isNull(memberships.deletedAt), isNull(tenants.deletedAt), isNull(users.deletedAt));

	return {
		list: ({ tenantId, limit, offset }) => {
			const query = selectMembers()
				.where(and(eq(memberships.tenantId, tenantId), visible))
				.orderBy(asc(users.username), asc(users.id));
			return limit === undefined ? query : query.limit(limit).offset(offset ?? 0);
		},
		find: async (key) => {
			const rows = await selectMembers()
				.where(and(isActiveMembership(key), visible))
				.limit(1);
			return rows[0] ?? null;
		},
		insert: async ({ tenantId, userId, role, now, audit }) => {
			const [rows] = await db.batch([
				db
					.insert(memberships)
					.values({ id: createId('mem_'), tenantId, userId, role, createdAt: now, updatedAt: now })
					.returning(),
				insertAudit(db, audit)
			]);
			return rows[0]!;
		},
		updateRoleKeepingOwner: async ({ role, now, audit, ...key }) => {
			const [rows] = await db.batch([
				db
					.update(memberships)
					.set({ role, updatedAt: now })
					.where(and(isActiveMembership(key), role === 'owner' ? undefined : keepsAnOwner(key)))
					.returning(),
				insertAuditIfChanged(db, audit)
			]);
			return rows[0] ?? null;
		},
		removeKeepingOwner: async ({ now, audit, ...key }) => {
			const [rows] = await db.batch([
				db
					.update(memberships)
					.set({ deletedAt: now, updatedAt: now })
					.where(and(isActiveMembership(key), keepsAnOwner(key)))
					.returning(),
				insertAuditIfChanged(db, audit),
				db
					.update(sessions)
					.set({ activeTenantId: null })
					.where(
						and(
							eq(sessions.userId, key.userId),
							eq(sessions.activeTenantId, key.tenantId),
							notExists(db.select({ id: memberships.id }).from(memberships).where(isActiveMembership(key)))
						)
					)
			]);
			return rows[0] ?? null;
		},
		deleteUserKeepingOwners: async ({ userId, now, audit }) => {
			const deletedUser = db
				.select({ id: users.id })
				.from(users)
				.where(and(eq(users.id, userId), isNotNull(users.deletedAt)));
			const [rows] = await db.batch([
				db
					.update(users)
					.set({ isActive: false, deletedAt: now, updatedAt: now })
					.where(and(eq(users.id, userId), isNull(users.deletedAt), notExists(selectSoleOwnerships(userId))))
					.returning({ id: users.id }),
				insertAuditIfChanged(db, audit),
				db
					.update(memberships)
					.set({ deletedAt: now, updatedAt: now })
					.where(and(eq(memberships.userId, userId), isNull(memberships.deletedAt), exists(deletedUser))),
				db.delete(sessions).where(and(eq(sessions.userId, userId), exists(deletedUser)))
			]);
			return rows.length > 0;
		}
	};
}
