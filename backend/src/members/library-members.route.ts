import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import type { Db } from '../db';
import { jsonValidator } from '../http/validation';
import { requireLibraryOwner, requireSession } from '../middleware/middleware.guard';
import type { Id } from '../shared/shared.type';
import {
	createLibraryMembersServiceForDb,
	type LibraryMembersService
} from './library-members.service';
import { addLibraryMemberSchema, changeLibraryMemberSchema } from './members.dto';

export type LibraryMembersRouteDeps = {
	createLibraryMembersService?: (db: Db) => LibraryMembersService;
};

export function createLibraryMembersRoute(deps: LibraryMembersRouteDeps = {}) {
	const serviceFactory = deps.createLibraryMembersService ?? createLibraryMembersServiceForDb;
	const guards = [requireSession(), requireLibraryOwner()] as const;

	return new Hono<Env>()
		.get('/libraries/:libraryId/members', ...guards, async (c) =>
			c.json(await serviceFactory(c.var.db).list(c.var.library.id))
		)
		.post('/libraries/:libraryId/members', ...guards, jsonValidator(addLibraryMemberSchema), async (c) =>
			c.json(
				await serviceFactory(c.var.db).add({
					actor: c.var.session.user,
					tenantId: c.var.library.id,
					...c.req.valid('json')
				}),
				201
			)
		)
		.patch(
			'/libraries/:libraryId/members/:userId',
			...guards,
			jsonValidator(changeLibraryMemberSchema),
			async (c) =>
				c.json(
					await serviceFactory(c.var.db).changeRole({
						actor: c.var.session.user,
						tenantId: c.var.library.id,
						userId: c.req.param('userId') as Id<'user'>,
						role: c.req.valid('json').role
					})
				)
		)
		.delete('/libraries/:libraryId/members/:userId', ...guards, async (c) => {
			await serviceFactory(c.var.db).remove({
				actor: c.var.session.user,
				tenantId: c.var.library.id,
				userId: c.req.param('userId') as Id<'user'>
			});
			return c.body(null, 204);
		});
}

export const libraryMembersRoute = createLibraryMembersRoute();
