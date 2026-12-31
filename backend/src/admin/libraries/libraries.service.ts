import { and, eq, inArray, isNull } from 'drizzle-orm';
import { insertAudit, type AuditEntry } from '../../audit/audit.query';
import type { Db } from '../../db';
import { batchValues } from '../../db/batch';
import { isUniqueViolation } from '../../db/sql-error';
import { apiError } from '../../http/api-error';
import { playlistTracks, playlists } from '../../playlists/playlists.orm';
import { createId } from '../../shared/id';
import type { Id } from '../../shared/shared.type';
import { toTenantDto, toTenantMembershipDto } from '../../tenants/tenants.dto';
import { memberships, tenants } from '../../tenants/tenants.orm';
import type { TenantDto, TenantMembershipDto } from '../../tenants/tenants.type';
import { tracks } from '../../tracks/tracks.orm';
import type { AdminActor, AdminListResponse } from '../admin.type';
import { requirePeople } from '../people/people.lookup';
import { createPeopleRepository } from '../people/people.repository';
import { libraryNotFound, requireLibrary } from './libraries.lookup';
import { createLibrariesRepository } from './libraries.repository';
import type { CreateLibraryInput, LibraryDto, LibraryListQuery, UpdateLibraryInput } from './libraries.type';

const MEMBER_ROWS_PER_INSERT = 14;

type LibraryTarget = { actor: AdminActor; tenantId: Id<'tenant'> };

export type LibrariesService = {
	list(query: LibraryListQuery): Promise<AdminListResponse<LibraryDto>>;
	get(tenantId: Id<'tenant'>): Promise<TenantDto>;
	create(input: { actor: AdminActor; body: CreateLibraryInput }): Promise<{ tenant: TenantDto; ownership: TenantMembershipDto }>;
	update(input: LibraryTarget & { body: UpdateLibraryInput }): Promise<TenantDto>;
	remove(input: LibraryTarget): Promise<void>;
};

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

export function createLibrariesService(db: Db): LibrariesService {
	const libraries = createLibrariesRepository(db);
	const people = createPeopleRepository(db);

	const audit = ({ tenantId, ...entry }: LibraryTarget & Pick<AuditEntry, 'action' | 'body' | 'now'>) =>
		insertAudit(db, { ...entry, tenantId, targetType: 'tenant', targetId: tenantId });

	return {
		list: libraries.list,
		get: (tenantId) => requireLibrary(libraries, tenantId),
		create: async ({ actor, body }) => {
			const staff = [{ userId: body.ownerUserId, role: 'owner' as const }, ...body.members];
			await requirePeople(people, staff.map(({ userId }) => userId));
			const now = new Date();
			const tenantId = createId<'tenant'>('tnt_');
			const memberRows = staff.map((person) => ({ id: createId('mem_'), tenantId, ...person, createdAt: now, updatedAt: now }));
			await rejectingDuplicateName(
				db.batch([
					db.insert(tenants).values({ id: tenantId, name: body.name, createdAt: now, updatedAt: now }),
					...batchValues(memberRows, MEMBER_ROWS_PER_INSERT).map((rows) => db.insert(memberships).values(rows)),
					audit({ actor, action: 'tenant.create', tenantId, body, now })
				])
			);
			const tenant = await requireLibrary(libraries, tenantId);
			return { tenant, ownership: toTenantMembershipDto(memberRows[0]!, tenant) };
		},
		update: async ({ actor, tenantId, body }) => {
			await requireLibrary(libraries, tenantId);
			const now = new Date();
			const [[renamed]] = await rejectingDuplicateName(
				db.batch([
					db
						.update(tenants)
						.set({ name: body.name, updatedAt: now })
						.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
						.returning(),
					audit({ actor, action: 'tenant.update', tenantId, body, now })
				])
			);
			if (!renamed) throw libraryNotFound();
			return toTenantDto(renamed);
		},
		remove: async ({ actor, tenantId }) => {
			await requireLibrary(libraries, tenantId);
			const now = new Date();
			const removal = { deletedAt: now, updatedAt: now };
			const playlistRows = await db
				.select({ id: playlists.id })
				.from(playlists)
				.where(and(eq(playlists.tenantId, tenantId), isNull(playlists.deletedAt)));
			const [removed] = await db.batch([
				db
					.update(tenants)
					.set(removal)
					.where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
					.returning({ id: tenants.id }),
				db
					.update(memberships)
					.set(removal)
					.where(and(eq(memberships.tenantId, tenantId), isNull(memberships.deletedAt))),
				db
					.update(tracks)
					.set(removal)
					.where(and(eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt))),
				...batchValues(playlistRows.map(({ id }) => id)).map((batch) =>
					db
						.update(playlistTracks)
						.set({ deletedAt: now })
						.where(and(inArray(playlistTracks.playlistId, batch), isNull(playlistTracks.deletedAt)))
				),
				db
					.update(playlists)
					.set(removal)
					.where(and(eq(playlists.tenantId, tenantId), isNull(playlists.deletedAt))),
				audit({ actor, action: 'tenant.delete', tenantId, body: {}, now })
			]);
			await libraries.leaveSessions(tenantId);
			if (removed.length === 0) throw libraryNotFound();
		}
	};
}
