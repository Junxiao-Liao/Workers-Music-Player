import { and, eq, inArray, isNull } from 'drizzle-orm';
import { insertAudit, type AuditActor, type AuditEntry } from '../audit/audit.query';
import { hashPassword as defaultHashPassword } from '../auth/password';
import { passwordMeetsPolicy } from '../auth/auth.service';
import type { Db } from '../db';
import { batchValues } from '../db/batch';
import { isUniqueViolation } from '../db/sql-error';
import { apiError } from '../http/api-error';
import { createMembersRepository, type MembersRepository } from '../members/members.repository';
import { createMembersService, lastOwner, type MembersService } from '../members/members.service';
import { playlistTracks, playlists } from '../playlists/playlists.orm';
import { createId } from '../shared/id';
import { decodeOffsetCursor, encodeOffsetCursor } from '../shared/cursor';
import type { Id } from '../shared/shared.type';
import { toTenantDto, toTenantMembershipDto } from '../tenants/tenants.dto';
import { memberships, tenants } from '../tenants/tenants.orm';
import type { TenantDto, TenantMembershipDto } from '../tenants/tenants.type';
import { tracks } from '../tracks/tracks.orm';
import { toUserDto } from '../users/users.dto';
import { users } from '../users/users.orm';
import type { UserDto } from '../users/users.type';
import { createAdminRepository, type AdminRepository } from './admin.repository';
import type {
	AdminCreateMembershipInput,
	AdminCreateTenantInput,
	AdminCreateUserInput,
	AdminListQuery,
	AdminListResponse,
	AdminResetPasswordInput,
	AdminTenantListItemDto,
	AdminTenantMemberDto,
	AdminUpdateMembershipInput,
	AdminUpdateTenantInput,
	AdminUpdateUserInput,
	AdminUserDetailDto,
	AdminUserListItemDto,
	AdminUserListQuery
} from './admin.type';

const MEMBER_ROWS_PER_INSERT = 14;

export type AdminActor = AuditActor;

export type AdminService = {
	readonly adminRepository: AdminRepository;
	listUsers(query: AdminUserListQuery): Promise<AdminListResponse<AdminUserListItemDto>>;
	getUser(userId: Id<'user'>): Promise<AdminUserDetailDto>;
	createUser(input: { actor: AdminActor; body: AdminCreateUserInput }): Promise<UserDto>;
	updateUser(input: {
		actor: AdminActor;
		userId: Id<'user'>;
		body: AdminUpdateUserInput;
	}): Promise<UserDto>;
	resetPassword(input: {
		actor: AdminActor;
		userId: Id<'user'>;
		body: AdminResetPasswordInput;
	}): Promise<void>;
	deleteUser(input: { actor: AdminActor; userId: Id<'user'> }): Promise<void>;
	listTenants(query: AdminListQuery): Promise<AdminListResponse<AdminTenantListItemDto>>;
	getTenant(tenantId: Id<'tenant'>): Promise<TenantDto>;
	createTenant(input: {
		actor: AdminActor;
		body: AdminCreateTenantInput;
	}): Promise<{ tenant: TenantDto; ownership: TenantMembershipDto }>;
	updateTenant(input: {
		actor: AdminActor;
		tenantId: Id<'tenant'>;
		body: AdminUpdateTenantInput;
	}): Promise<TenantDto>;
	deleteTenant(input: { actor: AdminActor; tenantId: Id<'tenant'> }): Promise<void>;
	listTenantMembers(input: {
		tenantId: Id<'tenant'>;
		limit: number;
		cursor?: string | undefined;
	}): Promise<AdminListResponse<AdminTenantMemberDto>>;
	createMembership(input: {
		actor: AdminActor;
		tenantId: Id<'tenant'>;
		body: AdminCreateMembershipInput;
	}): Promise<TenantMembershipDto>;
	updateMembership(input: {
		actor: AdminActor;
		tenantId: Id<'tenant'>;
		userId: Id<'user'>;
		body: AdminUpdateMembershipInput;
	}): Promise<TenantMembershipDto>;
	deleteMembership(input: {
		actor: AdminActor;
		tenantId: Id<'tenant'>;
		userId: Id<'user'>;
	}): Promise<void>;
};

export type AdminServiceDependencies = {
	adminRepository: AdminRepository;
	membersRepository: MembersRepository;
	membersService: MembersService;
	hashPassword?: (password: string) => Promise<string>;
	now?: () => Date;
};

export function createAdminService(deps: AdminServiceDependencies): AdminService {
	const hashPassword = deps.hashPassword ?? defaultHashPassword;
	const now = deps.now ?? (() => new Date());

	const audit = (db: Db, entry: Omit<AuditEntry, 'now'>) => insertAudit(db, { ...entry, now: now() });

	return {
		adminRepository: deps.adminRepository,
		listUsers: (query) => deps.adminRepository.listUsers(query),
		getUser: async (userId) => {
			const user = await deps.adminRepository.getUserDetail(userId);
			if (!user) throw apiError(404, 'user_not_found', 'User not found.');
			return user;
		},
		createUser: async ({ actor, body }) => {
			if (!passwordMeetsPolicy(body.password)) {
				throw weakPassword();
			}
			if (await deps.adminRepository.findUserByUsername(body.username)) {
				throw apiError(409, 'username_conflict', 'Username is already in use.');
			}
			if (body.initialMembership) {
				await requireTenant(deps.adminRepository, body.initialMembership.tenantId);
			}

			const n = now();
			const userId = createId('usr_') as Id<'user'>;
			const passwordHash = await hashPassword(body.password);
			const db = deps.adminRepository.db;

			const userQ = db.insert(users).values({
				id: userId,
				username: body.username,
				passwordHash,
				isAdmin: body.isAdmin,
				isActive: true,
				lastActiveTenantId: null,
				createdAt: n,
				updatedAt: n
			}).returning();
			const auditQ = audit(db, {
				actor,
				action: 'user.create',
				targetType: 'user',
				targetId: userId,
				tenantId: body.initialMembership?.tenantId ?? null,
				body
			});

			if (body.initialMembership) {
				const results = await deps.adminRepository.batch([
					userQ,
					db.insert(memberships).values({
						id: createId('mem_') as Id<'membership'>,
						tenantId: body.initialMembership.tenantId,
						userId,
						role: body.initialMembership.role,
						createdAt: n,
						updatedAt: n
					}),
					auditQ
				] as const);
				return toUserDto((results[0] as unknown as Record<string, unknown>[])[0] as typeof users.$inferSelect);
			}

			const results = await deps.adminRepository.batch([
				userQ,
				auditQ
			] as const);
			return toUserDto((results[0] as unknown as Record<string, unknown>[])[0] as typeof users.$inferSelect);
		},
		updateUser: async ({ actor, userId, body }) => {
			await requireUser(deps.adminRepository, userId);
			if (actor.id === userId && (body.isAdmin === false || body.isActive === false)) {
				throw apiError(422, 'cannot_self_downgrade', 'You cannot demote or deactivate yourself.');
			}
			if (body.username) {
				const existing = await deps.adminRepository.findUserByUsername(body.username);
				if (existing && existing.id !== userId) {
					throw apiError(409, 'username_conflict', 'Username is already in use.');
				}
			}
			const db = deps.adminRepository.db;
			const n = now();
			const results = await deps.adminRepository.batch([
				db.update(users)
					.set({ ...body, updatedAt: n })
					.where(and(eq(users.id, userId), isNull(users.deletedAt)))
					.returning(),
				audit(db, {
					actor,
					action: 'user.update',
					targetType: 'user',
					targetId: userId,
					tenantId: null,
					body
				})
			] as const);
			const userRows = results[0] as unknown as (typeof users.$inferSelect)[];
			if (!userRows[0]) throw apiError(404, 'user_not_found', 'User not found.');
			return toUserDto(userRows[0]);
		},
		resetPassword: async ({ actor, userId, body }) => {
			await requireUser(deps.adminRepository, userId);
			if (!passwordMeetsPolicy(body.newPassword)) throw weakPassword();
			const db = deps.adminRepository.db;
			const n = now();
			const passwordHash = await hashPassword(body.newPassword);
			const results = await deps.adminRepository.batch([
				db.update(users)
					.set({ passwordHash, updatedAt: n })
					.where(and(eq(users.id, userId), isNull(users.deletedAt)))
					.returning(),
				audit(db, {
					actor,
					action: 'user.reset_password',
					targetType: 'user',
					targetId: userId,
					tenantId: null,
					body
				})
			] as const);
			await deps.adminRepository.revokeUserSessions(userId);
			const userRows = results[0] as unknown as (typeof users.$inferSelect)[];
			if (userRows.length === 0) throw apiError(404, 'user_not_found', 'User not found.');
		},
		deleteUser: async ({ actor, userId }) => {
			if (actor.id === userId) {
				throw apiError(422, 'cannot_self_delete', 'You cannot delete yourself.');
			}
			await requireUser(deps.adminRepository, userId);
			const deleted = await deps.membersRepository.deleteUserKeepingOwners({
				userId,
				now: now(),
				audit: {
					actor,
					action: 'user.delete',
					targetType: 'user',
					targetId: userId,
					tenantId: null,
					body: {},
					now: now()
				}
			});
			if (!deleted) {
				await requireUser(deps.adminRepository, userId);
				throw lastOwner();
			}
		},
		listTenants: (query) => deps.adminRepository.listTenants(query),
		getTenant: async (tenantId) => requireTenant(deps.adminRepository, tenantId),
		createTenant: async ({ actor, body }) => {
			const people = [{ userId: body.ownerUserId, role: 'owner' as const }, ...body.members];
			await requireUsers(deps.adminRepository, people.map((person) => person.userId));
			const db = deps.adminRepository.db;
			const n = now();
			const tenantId = createId('tnt_') as Id<'tenant'>;
			const memberRows = people.map((person) => ({
				id: createId('mem_'),
				tenantId,
				...person,
				createdAt: n,
				updatedAt: n
			}));
			await rejectingDuplicateName(
				db.batch([
					db.insert(tenants).values({ id: tenantId, name: body.name, createdAt: n, updatedAt: n }),
					...batchValues(memberRows, MEMBER_ROWS_PER_INSERT).map((rows) => db.insert(memberships).values(rows)),
					audit(db, {
						actor,
						action: 'tenant.create',
						targetType: 'tenant',
						targetId: tenantId,
						tenantId,
						body
					})
				])
			);
			const tenant = await requireTenant(deps.adminRepository, tenantId);
			return {
				tenant,
				ownership: toTenantMembershipDto(memberRows[0]!, tenant)
			};
		},
		updateTenant: async ({ actor, tenantId, body }) => {
			await requireTenant(deps.adminRepository, tenantId);
			const db = deps.adminRepository.db;
			const n = now();
			const results = await rejectingDuplicateName(deps.adminRepository.batch([
				db.update(tenants)
					.set({ name: body.name, updatedAt: n })
					.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
					.returning(),
				audit(db, {
					actor,
					action: 'tenant.update',
					targetType: 'tenant',
					targetId: tenantId,
					tenantId,
					body
				})
			] as const));
			const tenantRows = results[0] as unknown as (typeof tenants.$inferSelect)[];
			if (!tenantRows[0]) throw apiError(404, 'tenant_not_found', 'Tenant not found.');
			return toTenantDto(tenantRows[0]);
		},
		deleteTenant: async ({ actor, tenantId }) => {
			await requireTenant(deps.adminRepository, tenantId);
			const db = deps.adminRepository.db;
			const n = now();

			const playlistRows = await db
				.select({ id: playlists.id })
				.from(playlists)
				.where(and(eq(playlists.tenantId, tenantId), isNull(playlists.deletedAt)));
			const playlistIds = playlistRows.map((p) => p.id);

			const tenantQ = db.update(tenants)
				.set({ deletedAt: n, updatedAt: n })
				.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
				.returning();
			const membershipsQ = db.update(memberships)
				.set({ deletedAt: n, updatedAt: n })
				.where(and(eq(memberships.tenantId, tenantId), isNull(memberships.deletedAt)));
			const tracksQ = db.update(tracks)
				.set({ deletedAt: n, updatedAt: n })
				.where(and(eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt)));
			const playlistsQ = db.update(playlists)
				.set({ deletedAt: n, updatedAt: n })
				.where(and(eq(playlists.tenantId, tenantId), isNull(playlists.deletedAt)));
			const auditQ = audit(db, {
				actor,
				action: 'tenant.delete',
				targetType: 'tenant',
				targetId: tenantId,
				tenantId,
				body: {}
			});

			if (playlistIds.length > 0) {
				const playlistTrackQueries = batchValues(playlistIds).map((batch) =>
					db.update(playlistTracks)
						.set({ deletedAt: n })
						.where(and(inArray(playlistTracks.playlistId, batch), isNull(playlistTracks.deletedAt)))
				);
				const results = await deps.adminRepository.batch([
					tenantQ,
					membershipsQ,
					tracksQ,
					...playlistTrackQueries,
					playlistsQ,
					auditQ
				] as const);
				await deps.adminRepository.clearActiveTenantSessions({ tenantId });
				const tenantRows = results[0] as unknown as (typeof tenants.$inferSelect)[];
				if (tenantRows.length === 0) throw apiError(404, 'tenant_not_found', 'Tenant not found.');
			} else {
				const results = await deps.adminRepository.batch([
					tenantQ,
					membershipsQ,
					tracksQ,
					playlistsQ,
					auditQ
				] as const);
				await deps.adminRepository.clearActiveTenantSessions({ tenantId });
				const tenantRows = results[0] as unknown as (typeof tenants.$inferSelect)[];
				if (tenantRows.length === 0) throw apiError(404, 'tenant_not_found', 'Tenant not found.');
			}
		},
		listTenantMembers: async ({ tenantId, limit, cursor }) => {
			await requireTenant(deps.adminRepository, tenantId);
			const offset = decodeOffsetCursor(cursor);
			const rows = await deps.membersRepository.list({ tenantId, limit: limit + 1, offset });
			return {
				items: rows.slice(0, limit).map(({ membership, tenant, user }) => ({
					...toTenantMembershipDto(membership, tenant),
					user: toUserDto(user)
				})),
				nextCursor: rows.length > limit ? encodeOffsetCursor(offset + limit) : null
			};
		},
		createMembership: async ({ actor, tenantId, body }) => {
			const tenant = await requireTenant(deps.adminRepository, tenantId);
			await requireUser(deps.adminRepository, body.userId);
			return toTenantMembershipDto(await deps.membersService.add({ actor, tenantId, ...body }), tenant);
		},
		updateMembership: async ({ actor, tenantId, userId, body }) => {
			const tenant = await requireTenant(deps.adminRepository, tenantId);
			await requireUser(deps.adminRepository, userId);
			const membership = await deps.membersService.changeRole({ actor, tenantId, userId, role: body.role });
			if (!membership) throw membershipNotFound();
			return toTenantMembershipDto(membership, tenant);
		},
		deleteMembership: async ({ actor, tenantId, userId }) => {
			await requireTenant(deps.adminRepository, tenantId);
			await requireUser(deps.adminRepository, userId);
			if (!(await deps.membersService.remove({ actor, tenantId, userId }))) throw membershipNotFound();
		}
	};
}

export function createAdminServiceForDb(db: Db): AdminService {
	const membersRepository = createMembersRepository(db);
	return createAdminService({
		adminRepository: createAdminRepository(db),
		membersRepository,
		membersService: createMembersService({ membersRepository })
	});
}

async function requireUser(repository: AdminRepository, userId: Id<'user'>): Promise<UserDto> {
	const user = await repository.findUserById(userId);
	if (!user) throw apiError(404, 'user_not_found', 'User not found.');
	return user;
}

async function requireUsers(repository: AdminRepository, userIds: Id<'user'>[]): Promise<void> {
	const existing = await repository.findExistingUserIds(userIds);
	if (!userIds.every((userId) => existing.has(userId))) {
		throw apiError(404, 'user_not_found', 'User not found.');
	}
}

async function requireTenant(repository: AdminRepository, tenantId: Id<'tenant'>): Promise<TenantDto> {
	const tenant = await repository.findTenantById(tenantId);
	if (!tenant) throw apiError(404, 'tenant_not_found', 'Tenant not found.');
	return tenant;
}

function membershipNotFound() {
	return apiError(404, 'tenant_not_found', 'Membership not found.');
}

async function rejectingDuplicateName<T>(write: Promise<T>): Promise<T> {
	try {
		return await write;
	} catch (error) {
		if (isUniqueViolation(error, 'tenants.name')) {
			throw apiError(409, 'tenant_name_conflict', 'A library with this name already exists.');
		}
		throw error;
	}
}

function weakPassword() {
	return apiError(
		422,
		'weak_password',
		'Password must be at least 12 characters and include at least 3 of lowercase, uppercase, digit, symbol.'
	);
}
