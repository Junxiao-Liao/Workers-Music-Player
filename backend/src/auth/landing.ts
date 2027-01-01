import type { Id } from '../shared/shared.type';
import type { TenantMembershipDto } from '../tenants/tenants.type';
import type { UserDto } from '../users/users.type';

type Memberships = readonly Pick<TenantMembershipDto, 'tenantId'>[];

const belongsTo = (memberships: Memberships, tenantId: Id<'tenant'> | null): boolean =>
	memberships.some((membership) => membership.tenantId === tenantId);

export const landingTenant = (
	user: Pick<UserDto, 'lastActiveTenantId'>,
	memberships: Memberships
): Id<'tenant'> | null =>
	belongsTo(memberships, user.lastActiveTenantId)
		? user.lastActiveTenantId
		: (memberships[0]?.tenantId ?? null);

export const canStayIn = (
	user: Pick<UserDto, 'isAdmin'>,
	memberships: Memberships,
	tenantId: Id<'tenant'> | null
): boolean => tenantId !== null && (user.isAdmin || belongsTo(memberships, tenantId));
