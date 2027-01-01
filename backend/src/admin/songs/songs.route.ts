import { Hono } from 'hono';
import type { BackendEnv } from '../../app.type';
import { coverResponse } from '../../http/cover-response';
import { jsonValidator, queryValidator } from '../../http/validation';
import type { Id } from '../../shared/shared.type';
import { adminGuards } from '../admin.guard';
import { deleteSongsSchema, songListQuerySchema } from './songs.dto';
import { createSongsServiceForDb } from './songs.service';

export const songsRoute = new Hono<BackendEnv>()
	.get('/admin/tracks', ...adminGuards, queryValidator(songListQuerySchema), async (c) => {
		const query = c.req.valid('query');
		return c.json(
			await createSongsServiceForDb(c.var.db, c.env).list({ ...query, tenantId: query.tenantId as Id<'tenant'> | undefined })
		);
	})
	.get('/admin/tracks/:id/cover', ...adminGuards, async (c) =>
		coverResponse(await createSongsServiceForDb(c.var.db, c.env).getCover(c.req.param('id') as Id<'track'>))
	)
	.post('/admin/tracks/bulk-delete', ...adminGuards, jsonValidator(deleteSongsSchema), async (c) =>
		c.json(
			await createSongsServiceForDb(c.var.db, c.env).deleteForGood({
				actor: c.var.session.user,
				input: { trackIds: c.req.valid('json').trackIds as Id<'track'>[] }
			})
		)
	);
