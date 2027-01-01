import { Hono } from 'hono';
import type { BackendEnv } from '../../app.type';
import { jsonValidator, queryValidator } from '../../http/validation';
import type { Id } from '../../shared/shared.type';
import { adminGuards } from '../admin.guard';
import { createLibrarySchema, libraryListQuerySchema, updateLibrarySchema } from './libraries.dto';
import { createLibrariesService } from './libraries.service';

export const librariesRoute = new Hono<BackendEnv>()
	.get('/admin/tenants', ...adminGuards, queryValidator(libraryListQuerySchema), async (c) => {
		const query = c.req.valid('query');
		return c.json(
			await createLibrariesService(c.var.db).list({ ...query, excludeUserId: query.excludeUserId as Id<'user'> | undefined })
		);
	})
	.post('/admin/tenants', ...adminGuards, jsonValidator(createLibrarySchema), async (c) => {
		const { name, ownerUserId, members } = c.req.valid('json');
		return c.json(
			await createLibrariesService(c.var.db).create({
				actor: c.var.session.user,
				body: {
					name,
					ownerUserId: ownerUserId as Id<'user'>,
					members: members.map((member) => ({ ...member, userId: member.userId as Id<'user'> }))
				}
			}),
			201
		);
	})
	.get('/admin/tenants/:id', ...adminGuards, async (c) =>
		c.json(await createLibrariesService(c.var.db).get(c.req.param('id') as Id<'tenant'>))
	)
	.patch('/admin/tenants/:id', ...adminGuards, jsonValidator(updateLibrarySchema), async (c) =>
		c.json(
			await createLibrariesService(c.var.db).update({
				actor: c.var.session.user,
				tenantId: c.req.param('id') as Id<'tenant'>,
				body: c.req.valid('json')
			})
		)
	)
	.delete('/admin/tenants/:id', ...adminGuards, async (c) => {
		await createLibrariesService(c.var.db).remove({
			actor: c.var.session.user,
			tenantId: c.req.param('id') as Id<'tenant'>
		});
		return c.body(null, 204);
	});
