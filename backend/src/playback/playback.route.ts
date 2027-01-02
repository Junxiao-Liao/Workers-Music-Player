import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import type { Db } from '../db';
import { jsonValidator, queryValidator } from '../http/validation';
import { requireSession } from '../middleware/middleware.guard';
import {
	continueListeningQuerySchema,
	playbackEventsBatchSchema,
	recentTracksQuerySchema
} from './playback.dto';
import { createPlaybackServiceForDb, type PlaybackService } from './playback.service';
import type { PlaybackEventInput } from './playback.type';

export type PlaybackRouteDeps = {
	createPlaybackService?: (db: Db) => PlaybackService;
};

export function createPlaybackRoute(deps: PlaybackRouteDeps = {}) {
	const serviceFactory = deps.createPlaybackService ?? createPlaybackServiceForDb;

	return new Hono<Env>()
		.post(
			'/playback-events',
			requireSession(),
			jsonValidator(playbackEventsBatchSchema),
			async (c) => {
				const body = c.req.valid('json');
				const service = serviceFactory(c.var.db);
				await service.recordEvents({
					viewer: c.var.session.user,
					events: body.events as PlaybackEventInput[]
				});
				return c.body(null, 204);
			}
		)
		.get(
			'/me/recent-tracks',
			requireSession(),
			queryValidator(recentTracksQuerySchema),
			async (c) => {
				const query = c.req.valid('query');
				const service = serviceFactory(c.var.db);
				return c.json(
					await service.listRecent({
						viewer: c.var.session.user,
						limit: query.limit,
						cursor: query.cursor
					})
				);
			}
		)
		.get(
			'/me/continue-listening',
			requireSession(),
			queryValidator(continueListeningQuerySchema),
			async (c) => {
				const query = c.req.valid('query');
				const service = serviceFactory(c.var.db);
				return c.json(
					await service.listContinueListening({
						viewer: c.var.session.user,
						limit: query.limit
					})
				);
			}
		);
}

export const playbackRoute = createPlaybackRoute();
