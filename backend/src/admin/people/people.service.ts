import { and, eq, isNull } from 'drizzle-orm';
import { insertAudit, type AuditEntry } from '../../audit/audit.query';
import { passwordMeetsPolicy } from '../../auth/auth.service';
import { hashPassword } from '../../auth/password';
import type { Db } from '../../db';
import { apiError } from '../../http/api-error';
import { createMembersRepository } from '../../members/members.repository';
import { lastOwner } from '../../members/members.service';
import { createId } from '../../shared/id';
import type { Id } from '../../shared/shared.type';
import { memberships } from '../../tenants/tenants.orm';
import { toUserDto } from '../../users/users.dto';
import { users } from '../../users/users.orm';
import type { UserDto } from '../../users/users.type';
import type { AdminActor, AdminListResponse } from '../admin.type';
import { createLibrariesRepository } from '../libraries/libraries.repository';
import { requireLibrary } from '../libraries/libraries.lookup';
import { personNotFound, requirePerson } from './people.lookup';
import { createPeopleRepository } from './people.repository';
import type { CreatePersonInput, PersonDetailDto, PersonDto, PersonListQuery, UpdatePersonInput } from './people.type';

type PersonTarget = { actor: AdminActor; userId: Id<'user'> };

export type PeopleService = {
	list(query: PersonListQuery): Promise<AdminListResponse<PersonDto>>;
	get(userId: Id<'user'>): Promise<PersonDetailDto>;
	create(input: { actor: AdminActor; body: CreatePersonInput }): Promise<UserDto>;
	update(input: PersonTarget & { body: UpdatePersonInput }): Promise<UserDto>;
	resetPassword(input: PersonTarget & { body: { newPassword: string } }): Promise<void>;
	remove(input: PersonTarget): Promise<void>;
};

const weakPassword = () =>
	apiError(
		422,
		'weak_password',
		'Password must be at least 12 characters and include at least 3 of lowercase, uppercase, digit, symbol.'
	);

const usernameTaken = () => apiError(409, 'username_conflict', 'Username is already in use.');

export function createPeopleService(db: Db): PeopleService {
	const people = createPeopleRepository(db);
	const libraries = createLibrariesRepository(db);
	const members = createMembersRepository(db);

	const auditOf = (entry: Pick<AuditEntry, 'actor' | 'action' | 'body' | 'now'> & { userId: Id<'user'>; tenantId?: Id<'tenant'> }): AuditEntry => ({
		actor: entry.actor,
		action: entry.action,
		targetType: 'user',
		targetId: entry.userId,
		tenantId: entry.tenantId ?? null,
		body: entry.body,
		now: entry.now
	});

	const change = async ({ values, audit }: { values: Partial<typeof users.$inferInsert>; audit: Parameters<typeof auditOf>[0] }) => {
		const [[changed]] = await db.batch([
			db
				.update(users)
				.set({ ...values, updatedAt: audit.now })
				.where(and(eq(users.id, audit.userId), isNull(users.deletedAt)))
				.returning(),
			insertAudit(db, auditOf(audit))
		]);
		return changed;
	};

	return {
		list: people.list,
		get: async (userId) => ({
			...(await requirePerson(people, userId)),
			memberships: await people.listMemberships(userId)
		}),
		create: async ({ actor, body }) => {
			const { username, isAdmin, initialMembership } = body;
			if (!passwordMeetsPolicy(body.password)) throw weakPassword();
			if (await people.findByUsername(username)) throw usernameTaken();
			if (initialMembership) await requireLibrary(libraries, initialMembership.tenantId);

			const now = new Date();
			const userId = createId<'user'>('usr_');
			const timestamps = { createdAt: now, updatedAt: now };
			const passwordHash = await hashPassword(body.password);
			const joining = initialMembership
				? [db.insert(memberships).values({ id: createId<'membership'>('mem_'), userId, ...initialMembership, ...timestamps })]
				: [];
			const [[created]] = await db.batch([
				db
					.insert(users)
					.values({ id: userId, username, passwordHash, isAdmin, isActive: true, lastActiveTenantId: null, ...timestamps })
					.returning(),
				...joining,
				insertAudit(db, auditOf({ actor, action: 'user.create', userId, body, now, ...(initialMembership && { tenantId: initialMembership.tenantId }) }))
			]);
			return toUserDto(created!);
		},
		update: async ({ actor, userId, body }) => {
			await requirePerson(people, userId);
			if (actor.id === userId && (body.isAdmin === false || body.isActive === false)) {
				throw apiError(422, 'cannot_self_downgrade', 'You cannot demote or deactivate yourself.');
			}
			if (body.username) {
				const holder = await people.findByUsername(body.username);
				if (holder && holder.id !== userId) throw usernameTaken();
			}
			const changed = await change({ values: body, audit: { actor, action: 'user.update', userId, body, now: new Date() } });
			if (!changed) throw personNotFound();
			return toUserDto(changed);
		},
		resetPassword: async ({ actor, userId, body }) => {
			await requirePerson(people, userId);
			if (!passwordMeetsPolicy(body.newPassword)) throw weakPassword();
			const passwordHash = await hashPassword(body.newPassword);
			const changed = await change({
				values: { passwordHash },
				audit: { actor, action: 'user.reset_password', userId, body, now: new Date() }
			});
			await people.revokeSessions(userId);
			if (!changed) throw personNotFound();
		},
		remove: async ({ actor, userId }) => {
			if (actor.id === userId) throw apiError(422, 'cannot_self_delete', 'You cannot delete yourself.');
			await requirePerson(people, userId);
			const now = new Date();
			const removed = await members.deleteUserKeepingOwners({
				userId,
				now,
				audit: auditOf({ actor, action: 'user.delete', userId, body: {}, now })
			});
			if (removed) return;
			await requirePerson(people, userId);
			throw lastOwner();
		}
	};
}
