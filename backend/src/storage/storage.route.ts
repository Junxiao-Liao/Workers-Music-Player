import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import { queryValidator } from '../http/validation';
import { requireAdmin, requireSession } from '../middleware/middleware.guard';
import type { Id } from '../shared/shared.type';
import { createActivityRepository } from './activity.repository';
import { readStorageSummary } from './storage-summary.repository';
import { pageQuerySchema } from './storage.dto';
import { storageLimitOf } from './storage.policy';
import { createTrashService } from './trash.service';

const guards = [requireSession(), requireAdmin()] as const;

export const storageRoute = new Hono<Env>()
	.get('/admin/storage', ...guards, async (c) => c.json(await readStorageSummary(c.var.db, storageLimitOf(c.env))))
	.get('/admin/storage/activity', ...guards, queryValidator(pageQuerySchema), async (c) =>
		c.json(await createActivityRepository(c.var.db).list(c.req.valid('query')))
	)
	.get('/admin/storage/trash', ...guards, queryValidator(pageQuerySchema), async (c) =>
		c.json(await createTrashService(c.var.db, c.env).list(c.req.valid('query')))
	)
	.post('/admin/storage/trash/:id/restore', ...guards, async (c) => {
		await createTrashService(c.var.db, c.env).restore({
			actorId: c.var.session.user.id,
			trackId: c.req.param('id') as Id<'track'>
		});
		return c.body(null, 204);
	})
	.delete('/admin/storage/trash/:id', ...guards, async (c) =>
		c.json(
			await createTrashService(c.var.db, c.env).deleteNow({
				actorId: c.var.session.user.id,
				trackId: c.req.param('id') as Id<'track'>
			})
		)
	);
