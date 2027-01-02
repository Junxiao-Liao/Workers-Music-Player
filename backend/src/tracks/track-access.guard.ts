import { eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { BackendEnv } from '../app.type';
import { apiError } from '../http/api-error';
import type { LibraryContext } from '../middleware/middleware.type';
import type { Id } from '../shared/shared.type';
import type { Viewer } from '../tenants/library-scope';
import { canEditLibrary, type LibraryAccess } from '../tenants/permissions';
import { tracks } from './tracks.orm';

export async function findTrackLibrary(c: Context<BackendEnv>, user: Viewer, trackId: Id<'track'>): Promise<LibraryContext | null> {
	const [track] = await c.var.db.select({ libraryId: tracks.tenantId }).from(tracks).where(eq(tracks.id, trackId)).limit(1);
	return track ? c.var.middlewareService.resolveLibraryAccess({ user, libraryId: track.libraryId as Id<'tenant'> }) : null;
}

const requireTrack = (permits: (access: LibraryAccess) => boolean) =>
	createMiddleware<BackendEnv>(async (c, next) => {
		const { user } = c.var.session;
		const library = await findTrackLibrary(c, user, c.req.param('id') as Id<'track'>);
		if (!library) throw apiError(404, 'track_not_found', 'Track not found.');
		if (!permits({ user, role: library.role })) throw apiError(403, 'insufficient_role', 'Editor role required.');
		c.set('library', library);
		await next();
	});

export const requireTrackReader = () => requireTrack(() => true);

export const requireTrackEditor = () => requireTrack(canEditLibrary);
