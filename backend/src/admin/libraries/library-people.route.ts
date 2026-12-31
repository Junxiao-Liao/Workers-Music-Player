import { Hono } from 'hono';
import type { BackendEnv } from '../../app.type';
import { jsonValidator, queryValidator } from '../../http/validation';
import type { Id } from '../../shared/shared.type';
import { adminListQuerySchema } from '../admin.dto';
import { adminGuards } from '../admin.guard';
import { addLibraryPersonSchema, changeLibraryPersonSchema } from './libraries.dto';
import { createLibraryPeopleService } from './library-people.service';

export const libraryPeopleRoute = new Hono<BackendEnv>()
	.get('/admin/tenants/:id/members', ...adminGuards, queryValidator(adminListQuerySchema), async (c) => {
		const { limit, cursor } = c.req.valid('query');
		return c.json(await createLibraryPeopleService(c.var.db).list({ tenantId: c.req.param('id') as Id<'tenant'>, limit, cursor }));
	})
	.post('/admin/tenants/:id/members', ...adminGuards, jsonValidator(addLibraryPersonSchema), async (c) => {
		const { userId, role } = c.req.valid('json');
		return c.json(
			await createLibraryPeopleService(c.var.db).add({
				actor: c.var.session.user,
				tenantId: c.req.param('id') as Id<'tenant'>,
				userId: userId as Id<'user'>,
				role
			}),
			201
		);
	})
	.patch('/admin/tenants/:id/members/:userId', ...adminGuards, jsonValidator(changeLibraryPersonSchema), async (c) =>
		c.json(
			await createLibraryPeopleService(c.var.db).changeRole({
				actor: c.var.session.user,
				tenantId: c.req.param('id') as Id<'tenant'>,
				userId: c.req.param('userId') as Id<'user'>,
				role: c.req.valid('json').role
			})
		)
	)
	.delete('/admin/tenants/:id/members/:userId', ...adminGuards, async (c) => {
		await createLibraryPeopleService(c.var.db).remove({
			actor: c.var.session.user,
			tenantId: c.req.param('id') as Id<'tenant'>,
			userId: c.req.param('userId') as Id<'user'>
		});
		return c.body(null, 204);
	});
