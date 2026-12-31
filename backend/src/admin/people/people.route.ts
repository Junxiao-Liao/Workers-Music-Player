import { Hono } from 'hono';
import type { BackendEnv } from '../../app.type';
import { jsonValidator, queryValidator } from '../../http/validation';
import type { Id } from '../../shared/shared.type';
import { adminGuards } from '../admin.guard';
import { createPersonSchema, personListQuerySchema, resetPasswordSchema, updatePersonSchema } from './people.dto';
import { createPeopleService } from './people.service';

export const peopleRoute = new Hono<BackendEnv>()
	.get('/admin/users', ...adminGuards, queryValidator(personListQuerySchema), async (c) => {
		const query = c.req.valid('query');
		return c.json(
			await createPeopleService(c.var.db).list({ ...query, excludeTenantId: query.excludeTenantId as Id<'tenant'> | undefined })
		);
	})
	.post('/admin/users', ...adminGuards, jsonValidator(createPersonSchema), async (c) => {
		const { initialMembership, ...body } = c.req.valid('json');
		return c.json(
			await createPeopleService(c.var.db).create({
				actor: c.var.session.user,
				body: {
					...body,
					initialMembership: initialMembership && { ...initialMembership, tenantId: initialMembership.tenantId as Id<'tenant'> }
				}
			}),
			201
		);
	})
	.get('/admin/users/:id', ...adminGuards, async (c) =>
		c.json(await createPeopleService(c.var.db).get(c.req.param('id') as Id<'user'>))
	)
	.patch('/admin/users/:id', ...adminGuards, jsonValidator(updatePersonSchema), async (c) =>
		c.json(
			await createPeopleService(c.var.db).update({
				actor: c.var.session.user,
				userId: c.req.param('id') as Id<'user'>,
				body: c.req.valid('json')
			})
		)
	)
	.post('/admin/users/:id/reset-password', ...adminGuards, jsonValidator(resetPasswordSchema), async (c) => {
		await createPeopleService(c.var.db).resetPassword({
			actor: c.var.session.user,
			userId: c.req.param('id') as Id<'user'>,
			body: c.req.valid('json')
		});
		return c.body(null, 204);
	})
	.delete('/admin/users/:id', ...adminGuards, async (c) => {
		await createPeopleService(c.var.db).remove({
			actor: c.var.session.user,
			userId: c.req.param('id') as Id<'user'>
		});
		return c.body(null, 204);
	});
