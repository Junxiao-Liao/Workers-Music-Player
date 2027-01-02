import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { listed } from '../db/listed';
import type { Id } from '../shared/shared.type';
import { editorRoles } from './permissions';
import { memberships, tenants } from './tenants.orm';
import type { TenantRole } from './tenants.type';

export type Viewer = {
	id: Id<'user'>;
	isAdmin: boolean;
};

const readerRoles: readonly TenantRole[] = [...editorRoles, 'viewer'];

const librariesOpenTo = ({ id, isAdmin }: Viewer, roles: readonly TenantRole[]): SQL =>
	isAdmin
		? sql`(select ${tenants.id} from ${tenants} where ${tenants.deletedAt} is null)`
		: sql`(
			select ${tenants.id} from ${memberships}
			inner join ${tenants} on ${tenants.id} = ${memberships.tenantId}
			where ${memberships.userId} = ${id}
				and ${memberships.deletedAt} is null
				and ${memberships.role} in ${listed(roles)}
				and ${tenants.deletedAt} is null
		)`;

export const isReadableBy = (libraryId: SQLWrapper, viewer: Viewer): SQL =>
	sql`+${libraryId} in ${librariesOpenTo(viewer, readerRoles)}`;

export const isEditableBy = (libraryId: SQLWrapper, viewer: Viewer): SQL =>
	sql`+${libraryId} in ${librariesOpenTo(viewer, editorRoles)}`;
