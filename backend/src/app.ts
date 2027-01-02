import { Hono } from 'hono';
import type { BackendEnv } from './app.type';
import { createAppContextMiddleware } from './app.middleware';
import { registerErrorHandlers } from './http/error-handler';
import { healthRoute } from './health/health.route';
import { createMiddlewareService } from './middleware/middleware.service';
import { enforceAuthRateLimit } from './middleware/middleware.guard';
import { authRoute } from './auth/auth.route';
import { prefsRoute } from './prefs/prefs.route';
import { adminRoute } from './admin/admin.route';
import { tracksRoute } from './tracks/tracks.route';
import { artistsRoute } from './artists/artists.route';
import { librariesRoute } from './libraries/libraries.route';
import { libraryMembersRoute } from './members/library-members.route';
import { playbackRoute } from './playback/playback.route';
import { queueRoute } from './queue/queue.route';
import { searchRoute } from './search/search.route';
import { storageRoute } from './storage/storage.route';
import { uploadsRoute } from './storage/uploads.route';
import { homeRoute } from './home/home.route';

export const apiRoute = new Hono<BackendEnv>()
	.use('*', createAppContextMiddleware(({ db }) => createMiddlewareService(db)))
	.use('*', enforceAuthRateLimit())
	.route('/', healthRoute)
	.route('/', authRoute)
	.route('/', prefsRoute)
	.route('/', adminRoute)
	.route('/', storageRoute)
	.route('/', uploadsRoute)
	.route('/', librariesRoute)
	.route('/', libraryMembersRoute)
	.route('/', artistsRoute)
	.route('/', tracksRoute)
	.route('/', playbackRoute)
	.route('/', queueRoute)
	.route('/', searchRoute)
	.route('/', homeRoute);

export type AppType = typeof apiRoute;

const isPage = (response: Response): boolean => response.headers.get('Content-Type')?.startsWith('text/html') ?? false;

export function createApp() {
	const app = new Hono<BackendEnv>();
	registerErrorHandlers(app);
	app.route('/api', apiRoute);
	app.get('/assets/*', async (c) => {
		const asset = await c.env.ASSETS.fetch(c.req.raw);
		return isPage(asset) ? c.notFound() : asset;
	});
	app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));
	return app;
}
