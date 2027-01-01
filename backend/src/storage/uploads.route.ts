import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import { jsonValidator, queryValidator } from '../http/validation';
import { requireSession, requireTenant, requireTenantEditor } from '../middleware/middleware.guard';
import { duplicateQuerySchema, reuseSongSchema, uploadSongQuerySchema, uploadSpaceQuerySchema } from './storage.dto';
import { apiError } from '../http/api-error';
import { createTracksServiceForDb } from '../tracks/tracks.service';
import { createUploadsService } from './uploads.service';

const guards = [requireSession('adding'), requireTenant(), requireTenantEditor()] as const;

export const uploadsRoute = new Hono<Env>()
	.get('/uploads/space', ...guards, queryValidator(uploadSpaceQuerySchema), async (c) =>
		c.json(await createUploadsService(c.var.db, c.env).space(c.req.valid('query').sizeBytes))
	)
	.get('/uploads/duplicate', ...guards, queryValidator(duplicateQuerySchema), async (c) =>
		c.json(
			await createUploadsService(c.var.db, c.env).duplicate({
				...c.req.valid('query'),
				tenantId: c.var.session.activeTenantId!,
				editor: c.var.session.user
			})
		)
	)
	.post('/uploads/song', ...guards, queryValidator(uploadSongQuerySchema), async (c) => {
		const { sha256, originalSha256, ...metadata } = c.req.valid('query');
		const { body } = c.req.raw;
		const sizeBytes = Number(c.req.header('Content-Length') ?? 0);
		if (!body || !(sizeBytes > 0)) throw apiError(400, 'upload_missing', 'Audio file is empty.');
		return c.json(
			await createTracksServiceForDb(c.var.db, c.env).createTrack({
				tenantId: c.var.session.activeTenantId!,
				uploader: c.var.session.user,
				audio: { kind: 'stream', stream: body, contentType: c.req.header('Content-Type') ?? '', sizeBytes, sha256 },
				originalSha256,
				metadata
			}),
			201
		);
	})
	.post('/uploads/reuse', ...guards, jsonValidator(reuseSongSchema), async (c) => {
		const { originalSha256, ...labels } = c.req.valid('json');
		return c.json(
			await createUploadsService(c.var.db, c.env).reuse({
				originalSha256,
				labels,
				tenantId: c.var.session.activeTenantId!,
				editor: c.var.session.user
			}),
			201
		);
	});
