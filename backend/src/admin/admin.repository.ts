import {
	and,
	asc,
	eq,
	inArray,
	isNull,
	like,
	notExists,
	sql
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { sessions } from '../auth/auth.orm';
import type { Db } from '../db';
import { collectInBatches } from '../db/batch';
import { decodeOffsetCursor, encodeOffsetCursor } from '../shared/cursor';
import type { Id } from '../shared/shared.type';
import { toTenantDto, toTenantMembershipDto } from '../tenants/tenants.dto';
import { memberships, tenants } from '../tenants/tenants.orm';
import type { TenantDto, TenantMembershipDto } from '../tenants/tenants.type';
import { tracks } from '../tracks/tracks.orm';
import { toUserDto } from '../users/users.dto';
import { users } from '../users/users.orm';
import type { UserDto } from '../users/users.type';
import type {
	AdminListQuery,
	AdminListResponse,
	AdminTenantListItemDto,
	AdminUserListItemDto,
	AdminUserListQuery
} from './admin.type';

export type AdminRepository = {
	readonly db: Db;
	batch: Db['batch'];
	listUsers(query: AdminUserListQuery): Promise<AdminListResponse<AdminUserListItemDto>>;
	findUserById(userId: Id<'user'>): Promise<UserDto | null>;
	findUserByUsername(username: string): Promise<UserDto | null>;
	getUserDetail(userId: Id<'user'>): Promise<(UserDto & { memberships: TenantMembershipDto[] }) | null>;
	revokeUserSessions(userId: Id<'user'>): Promise<void>;
	listTenants(query: AdminListQuery): Promise<AdminListResponse<AdminTenantListItemDto>>;
	findExistingUserIds(userIds: readonly Id<'user'>[]): Promise<Set<string>>;
	findTenantById(tenantId: Id<'tenant'>): Promise<TenantDto | null>;
	clearActiveTenantSessions(input: { tenantId: Id<'tenant'>; userId?: Id<'user'> | undefined }): Promise<void>;
};

export function createAdminRepository(db: Db): AdminRepository {
	const revokeUserSessions = async (userId: Id<'user'>) => {
		await db.delete(sessions).where(eq(sessions.userId, userId));
	};

	const clearActiveTenantSessions = async (input: { tenantId: Id<'tenant'>; userId?: Id<'user'> | undefined }) => {
		const filters = [eq(sessions.activeTenantId, input.tenantId)];
		if (input.userId) filters.push(eq(sessions.userId, input.userId));
		await db.update(sessions).set({ activeTenantId: null }).where(and(...filters));
	};
	const repository: AdminRepository = {
		db,
		batch: (...args: any[]) => (db.batch as any)(...args),
		listUsers: async (query) => {
			const offset = decodeOffsetCursor(query.cursor);
			const filters = [isNull(users.deletedAt)];
			if (!query.includeInactive) filters.push(eq(users.isActive, true));
			if (query.q) filters.push(like(users.username, `%${escapeLike(query.q.toLowerCase())}%`));
			if (query.excludeTenantId) {
				const activeMembership = alias(memberships, 'active_membership');
				filters.push(
					notExists(
						db
							.select({ id: activeMembership.id })
							.from(activeMembership)
							.where(
								and(
									eq(activeMembership.userId, users.id),
									eq(activeMembership.tenantId, query.excludeTenantId),
									isNull(activeMembership.deletedAt)
								)
							)
					)
				);
			}

			const rows = await db
				.select()
				.from(users)
				.where(and(...filters))
				.orderBy(asc(users.username), asc(users.id))
				.limit(query.limit + 1)
				.offset(offset);
			const page = rows.slice(0, query.limit);
			const counts = await workspaceCounts(page.map((user) => user.id));

			return {
				items: page.map((user) => ({ ...toUserDto(user), workspaceCount: counts.get(user.id) ?? 0 })),
				nextCursor: rows.length > query.limit ? encodeOffsetCursor(offset + query.limit) : null
			};
		},
		findUserById: async (userId) => {
			const rows = await db
				.select()
				.from(users)
				.where(and(eq(users.id, userId), isNull(users.deletedAt)))
				.limit(1);
			return rows[0] ? toUserDto(rows[0]) : null;
		},
		findExistingUserIds: async (userIds) => {
			const rows = await collectInBatches(userIds, (batch) =>
				db
					.select({ id: users.id })
					.from(users)
					.where(and(inArray(users.id, batch), isNull(users.deletedAt)))
			);
			return new Set(rows.map((row) => row.id));
		},
		findUserByUsername: async (username) => {
			const rows = await db
				.select()
				.from(users)
				.where(and(eq(users.username, username), isNull(users.deletedAt)))
				.limit(1);
			return rows[0] ? toUserDto(rows[0]) : null;
		},
		getUserDetail: async (userId) => {
			const user = await repository.findUserById(userId);
			if (!user) return null;
			const membershipRows = await db
				.select({ membership: memberships, tenant: tenants })
				.from(memberships)
				.innerJoin(tenants, eq(memberships.tenantId, tenants.id))
				.where(
					and(
						eq(memberships.userId, userId),
						isNull(memberships.deletedAt),
						isNull(tenants.deletedAt)
					)
				)
				.orderBy(asc(tenants.name));
			const result = {
				...user,
				memberships: membershipRows.map(({ membership, tenant }) =>
					toTenantMembershipDto(membership, tenant)
				)
			};
			return result;
		},
		revokeUserSessions: async (userId) => {
			await revokeUserSessions(userId);
		},
		listTenants: async (query) => {
			const offset = decodeOffsetCursor(query.cursor);
			const filters = [isNull(tenants.deletedAt)];
			if (query.q) filters.push(like(tenants.name, `%${escapeLike(query.q)}%`));
			if (query.excludeUserId) {
				const activeMembership = alias(memberships, 'active_membership');
				filters.push(
					notExists(
						db
							.select({ id: activeMembership.id })
							.from(activeMembership)
							.where(
								and(
									eq(activeMembership.tenantId, tenants.id),
									eq(activeMembership.userId, query.excludeUserId),
									isNull(activeMembership.deletedAt)
								)
							)
					)
				);
			}
			const rows = await db
				.select()
				.from(tenants)
				.where(and(...filters))
				.orderBy(asc(tenants.name), asc(tenants.id))
				.limit(query.limit + 1)
				.offset(offset);
			const page = rows.slice(0, query.limit);
			const tenantIds = page.map((tenant) => tenant.id);
			const memberCounts = await membershipCounts(tenantIds);
			const trackCounts = await trackCountsForTenants(tenantIds);
			return {
				items: page.map((tenant) => ({
					...toTenantDto(tenant),
					memberCount: memberCounts.get(tenant.id) ?? 0,
					trackCount: trackCounts.get(tenant.id) ?? 0
				})),
				nextCursor: rows.length > query.limit ? encodeOffsetCursor(offset + query.limit) : null
			};
		},
		findTenantById: async (tenantId) => {
			const rows = await db
				.select()
				.from(tenants)
				.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
				.limit(1);
			return rows[0] ? toTenantDto(rows[0]) : null;
		},
		clearActiveTenantSessions: async ({ tenantId, userId }) => {
			await clearActiveTenantSessions({ tenantId, userId });
		}
	};

	async function workspaceCounts(userIds: string[]): Promise<Map<string, number>> {
		if (userIds.length === 0) return new Map();
		const rows = await collectInBatches(userIds, async (batch) =>
			db
				.select({ userId: memberships.userId, count: sql<number>`count(*)` })
				.from(memberships)
				.where(and(inArray(memberships.userId, batch), isNull(memberships.deletedAt)))
				.groupBy(memberships.userId)
		);
		return countMap(rows, 'userId');
	}

	async function membershipCounts(tenantIds: string[]): Promise<Map<string, number>> {
		if (tenantIds.length === 0) return new Map();
		const rows = await collectInBatches(tenantIds, async (batch) =>
			db
				.select({ tenantId: memberships.tenantId, count: sql<number>`count(*)` })
				.from(memberships)
				.where(and(inArray(memberships.tenantId, batch), isNull(memberships.deletedAt)))
				.groupBy(memberships.tenantId)
		);
		return countMap(rows, 'tenantId');
	}

	async function trackCountsForTenants(tenantIds: string[]): Promise<Map<string, number>> {
		if (tenantIds.length === 0) return new Map();
		const rows = await collectInBatches(tenantIds, async (batch) =>
			db
				.select({ tenantId: tracks.tenantId, count: sql<number>`count(*)` })
				.from(tracks)
				.where(and(inArray(tracks.tenantId, batch), isNull(tracks.deletedAt)))
				.groupBy(tracks.tenantId)
		);
		return countMap(rows, 'tenantId');
	}

	return repository;
}

function countMap<TKey extends 'userId' | 'tenantId'>(
	rows: Array<Record<TKey, string> & { count: number }>,
	key: TKey
): Map<string, number> {
	return new Map(rows.map((row) => [row[key], Number(row.count)]));
}

function escapeLike(value: string): string {
	return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}
