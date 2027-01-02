import { z } from 'zod';
import { fromUnixTimestampSeconds } from '../shared/time';
import type { LibraryMembershipDto, TenantDto } from './tenants.type';
import type { memberships, tenants } from './tenants.orm';

export const tenantRoleSchema = z.enum(['owner', 'member', 'viewer']);

export const tenantDtoSchema = z.object({
	id: z.string(),
	name: z.string(),
	createdAt: z.string()
});

export const tenantMembershipDtoSchema = z.object({
	tenantId: z.string(),
	tenantName: z.string(),
	role: tenantRoleSchema.nullable(),
	createdAt: z.string()
});

export function toTenantDto(tenant: typeof tenants.$inferSelect): TenantDto {
	return {
		id: tenant.id as TenantDto['id'],
		name: tenant.name,
		createdAt: fromUnixTimestampSeconds(tenant.createdAt)
	};
}

export function toTenantMembershipDto(
	membership: Pick<typeof memberships.$inferSelect, 'role' | 'createdAt'>,
	tenant: { id: string; name: string }
): LibraryMembershipDto {
	return {
		tenantId: tenant.id as LibraryMembershipDto['tenantId'],
		tenantName: tenant.name,
		role: membership.role,
		createdAt: fromUnixTimestampSeconds(membership.createdAt)
	};
}
