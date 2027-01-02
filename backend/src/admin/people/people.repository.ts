import { and, asc, eq, inArray, isNull, notExists, sql } from 'drizzle-orm';
import { sessions } from '../../auth/auth.orm';
import type { Db } from '../../db';
import { collectInBatches } from '../../db/batch';
import { contains } from '../../db/contains';
import { decodeOffsetCursor, encodeOffsetCursor } from '../../shared/cursor';
import type { Id } from '../../shared/shared.type';
import { toTenantMembershipDto } from '../../tenants/tenants.dto';
import { memberships, tenants } from '../../tenants/tenants.orm';
import type { LibraryMembershipDto, TenantRole } from '../../tenants/tenants.type';
import { toUserDto } from '../../users/users.dto';
import { users } from '../../users/users.orm';
import type { UserDto } from '../../users/users.type';
import { countRows } from '../admin.query';
import type { AdminListResponse } from '../admin.type';
import type { PersonDto, PersonListQuery } from './people.type';

export type PeopleRepository = {
	list(query: PersonListQuery): Promise<AdminListResponse<PersonDto>>;
	findById(userId: Id<'user'>): Promise<UserDto | null>;
	findByUsername(username: string): Promise<UserDto | null>;
	findExistingIds(userIds: readonly Id<'user'>[]): Promise<ReadonlySet<string>>;
	listMemberships(userId: Id<'user'>): Promise<LibraryMembershipDto[]>;
	revokeSessions(userId: Id<'user'>): Promise<void>;
};

export function createPeopleRepository(db: Db): PeopleRepository {
	const findOne = async (condition: ReturnType<typeof eq>) => {
		const [row] = await db
			.select()
			.from(users)
			.where(and(condition, isNull(users.deletedAt)))
			.limit(1);
		return row ? toUserDto(row) : null;
	};

	const membershipIn = (tenantId: Id<'tenant'>) =>
		db
			.select({ id: memberships.id })
			.from(memberships)
			.where(and(eq(memberships.userId, users.id), eq(memberships.tenantId, tenantId), isNull(memberships.deletedAt)));

	const librariesOf = async (userIds: readonly string[]) => {
		const rows = await collectInBatches(userIds, (batch) =>
			db
				.select({ id: memberships.userId, count: countRows, name: sql<string>`min(${tenants.name})`, role: sql<TenantRole>`min(${memberships.role})` })
				.from(memberships)
				.innerJoin(tenants, eq(memberships.tenantId, tenants.id))
				.where(and(inArray(memberships.userId, batch), isNull(memberships.deletedAt), isNull(tenants.deletedAt)))
				.groupBy(memberships.userId)
		);
		return new Map(rows.map(({ id, count, name, role }) => [id, { workspaceCount: Number(count), onlyLibrary: Number(count) === 1 ? { name, role } : null }]));
	};

	return {
		list: async ({ limit, cursor, q, includeInactive, excludeTenantId }) => {
			const offset = decodeOffsetCursor(cursor);
			const rows = await db
				.select()
				.from(users)
				.where(
					and(
						isNull(users.deletedAt),
						includeInactive ? undefined : eq(users.isActive, true),
						q ? contains(users.username, q.toLowerCase()) : undefined,
						excludeTenantId ? notExists(membershipIn(excludeTenantId)) : undefined
					)
				)
				.orderBy(asc(users.username), asc(users.id))
				.limit(limit + 1)
				.offset(offset);
			const page = rows.slice(0, limit);
			const libraries = await librariesOf(page.map(({ id }) => id));
			return {
				items: page.map((user) => ({ ...toUserDto(user), ...(libraries.get(user.id) ?? { workspaceCount: 0, onlyLibrary: null }) })),
				nextCursor: rows.length > limit ? encodeOffsetCursor(offset + limit) : null
			};
		},
		findById: (userId) => findOne(eq(users.id, userId)),
		findByUsername: (username) => findOne(eq(users.username, username)),
		findExistingIds: async (userIds) => {
			const rows = await collectInBatches(userIds, (batch) =>
				db
					.select({ id: users.id })
					.from(users)
					.where(and(inArray(users.id, batch), isNull(users.deletedAt)))
			);
			return new Set(rows.map(({ id }) => id));
		},
		listMemberships: async (userId) => {
			const rows = await db
				.select({ membership: memberships, tenant: tenants })
				.from(memberships)
				.innerJoin(tenants, eq(memberships.tenantId, tenants.id))
				.where(and(eq(memberships.userId, userId), isNull(memberships.deletedAt), isNull(tenants.deletedAt)))
				.orderBy(asc(tenants.name));
			return rows.map(({ membership, tenant }) => toTenantMembershipDto(membership, tenant));
		},
		revokeSessions: async (userId) => {
			await db.delete(sessions).where(eq(sessions.userId, userId));
		}
	};
}
