import { z } from 'zod';
import { tenantRoleSchema } from '../../tenants/tenants.dto';
import { adminListQuerySchema } from '../admin.dto';

const MAX_INITIAL_PEOPLE = 200;

const libraryNameSchema = z.string().trim().min(1).max(120);

export const addLibraryPersonSchema = z.object({
	userId: z.string(),
	role: tenantRoleSchema
});

export const changeLibraryPersonSchema = z.object({
	role: tenantRoleSchema
});

export const libraryListQuerySchema = adminListQuerySchema.extend({
	excludeUserId: z.string().optional()
});

export const createLibrarySchema = z
	.object({
		name: libraryNameSchema,
		ownerUserId: z.string(),
		members: z.array(addLibraryPersonSchema).max(MAX_INITIAL_PEOPLE).default([])
	})
	.refine(
		({ ownerUserId, members }) =>
			new Set([ownerUserId, ...members.map((member) => member.userId)]).size === members.length + 1,
		{ path: ['members'], message: 'Each person can only be added once.' }
	);

export const updateLibrarySchema = z.object({
	name: libraryNameSchema
});
