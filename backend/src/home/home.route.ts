import { Hono } from 'hono';
import type { BackendEnv as Env } from '../app.type';
import type { Db } from '../db';
import { queryValidator } from '../http/validation';
import { requireSession } from '../middleware/middleware.guard';
import { homeQuerySchema } from './home.dto';
import { createHomeServiceForDb, type HomeService } from './home.service';

export type HomeRouteDeps = {
	createHomeService?: (db: Db) => HomeService;
};

export function createHomeRoute(deps: HomeRouteDeps = {}) {
	const serviceFactory = deps.createHomeService ?? createHomeServiceForDb;

	return new Hono<Env>().get(
		'/home',
		requireSession(),
		queryValidator(homeQuerySchema),
		async (c) => {
			const service = serviceFactory(c.var.db);
			return c.json(
				await service.getHome({
					viewer: c.var.session.user,
					query: c.req.valid('query')
				})
			);
		}
	);
}

export const homeRoute = createHomeRoute();
