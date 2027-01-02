import { Hono } from 'hono';
import type { BackendEnv } from '../app.type';
import { jsonValidator, queryValidator } from '../http/validation';
import { requireLibraryEditor, requireSession } from '../middleware/middleware.guard';
import type { Id } from '../shared/shared.type';
import { addSongsSchema, librariesQuerySchema } from './libraries.dto';
import { createLibraryCatalog, libraryNotFound } from './library-catalog.repository';
import { createLibrarySongsServiceForDb } from './library-songs.service';

export const librariesRoute = new Hono<BackendEnv>()
	.get('/libraries', requireSession(), queryValidator(librariesQuerySchema), async (c) =>
		c.json({ items: await createLibraryCatalog(c.var.db).list({ viewer: c.var.session.user, q: c.req.valid('query').q }) })
	)
	.get('/libraries/:libraryId', requireSession(), async (c) => {
		const library = await createLibraryCatalog(c.var.db).find({
			viewer: c.var.session.user,
			libraryId: c.req.param('libraryId') as Id<'tenant'>
		});
		if (!library) throw libraryNotFound();
		return c.json(library);
	})
	.post('/libraries/:libraryId/songs', requireSession(), requireLibraryEditor(), jsonValidator(addSongsSchema), async (c) =>
		c.json(
			await createLibrarySongsServiceForDb(c.var.db).addSongs({
				libraryId: c.var.library.id,
				editor: c.var.session.user,
				trackIds: c.req.valid('json').trackIds
			}),
			201
		)
	);
