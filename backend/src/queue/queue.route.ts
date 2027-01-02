import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import type { Db } from '../db';
import { jsonValidator } from '../http/validation';
import { requireSession } from '../middleware/middleware.guard';
import type { Id } from '../shared/shared.type';
import { addQueueItemsInputSchema, syncQueueInputSchema, updateQueueItemInputSchema } from './queue.dto';
import { createQueueServiceForDb, type QueueService } from './queue.service';

export type QueueRouteDeps = {
	createQueueService?: (db: Db) => QueueService;
};

export function createQueueRoute(deps: QueueRouteDeps = {}) {
	const serviceFactory = deps.createQueueService ?? createQueueServiceForDb;

	return new Hono<Env>()
		.get('/queue', requireSession(), async (c) => {
			const service = serviceFactory(c.var.db);
			return c.json(
				await service.getState({
					viewer: c.var.session.user
				})
			);
		})
		.post(
			'/queue/items',
			requireSession(),
			jsonValidator(addQueueItemsInputSchema),
			async (c) => {
				const body = c.req.valid('json');
				const service = serviceFactory(c.var.db);
				return c.json(
					await service.addItems({
						viewer: c.var.session.user,
						trackIds: body.trackIds as Id<'track'>[],
						position: body.position ?? null
					}),
					201
				);
			}
		)
		.patch(
			'/queue/items/:id',
			requireSession(),
			jsonValidator(updateQueueItemInputSchema),
			async (c) => {
				const body = c.req.valid('json');
				const service = serviceFactory(c.var.db);
				return c.json(
					await service.updateItem({
						viewer: c.var.session.user,
						itemId: c.req.param('id') as Id<'queue_item'>,
						position: body.position,
						isCurrent: body.isCurrent
					})
				);
			}
		)
		.put(
			'/queue/sync',
			requireSession(),
			jsonValidator(syncQueueInputSchema),
			async (c) => {
				const service = serviceFactory(c.var.db);
				return c.json(
					await service.syncQueue({
						viewer: c.var.session.user,
						input: c.req.valid('json')
					})
				);
			}
		)
		.post('/queue/shuffle', requireSession(), async (c) => {
			const service = serviceFactory(c.var.db);
			return c.json(
				await service.shuffleQueue({
					viewer: c.var.session.user
				})
			);
		})
		.delete('/queue/items/:id', requireSession(), async (c) => {
			const service = serviceFactory(c.var.db);
			return c.json(
				await service.deleteItem({
					viewer: c.var.session.user,
					itemId: c.req.param('id') as Id<'queue_item'>
				})
			);
		})
		.delete('/queue', requireSession(), async (c) => {
			const service = serviceFactory(c.var.db);
			await service.clearQueue({
				viewer: c.var.session.user
			});
			return c.body(null, 204);
		});
}

export const queueRoute = createQueueRoute();
