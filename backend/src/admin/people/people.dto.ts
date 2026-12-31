import { z } from 'zod';
import { tenantRoleSchema } from '../../tenants/tenants.dto';
import { usernameSchema } from '../../users/users.dto';
import { adminListQuerySchema } from '../admin.dto';

export const personListQuerySchema = adminListQuerySchema.extend({
	excludeTenantId: z.string().optional(),
	includeInactive: z
		.union([z.literal('true'), z.literal('false'), z.boolean()])
		.optional()
		.transform((value) => value === true || value === 'true')
});

export const createPersonSchema = z.object({
	username: usernameSchema,
	password: z.string().min(1),
	isAdmin: z.boolean().default(false),
	initialMembership: z
		.object({
			tenantId: z.string(),
			role: tenantRoleSchema
		})
		.optional()
});

export const updatePersonSchema = z
	.object({
		username: usernameSchema.optional(),
		isAdmin: z.boolean().optional(),
		isActive: z.boolean().optional()
	})
	.refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const resetPasswordSchema = z.object({
	newPassword: z.string().min(1)
});
