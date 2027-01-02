import { getCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { Id } from '../shared/shared.type';
import { SESSION_COOKIE } from '../auth/session';
import { setSessionCookie } from '../auth/session.cookie';
import type { BackendEnv } from '../app.type';
import { apiError, validationError } from '../http/api-error';
import { canEditLibrary, canManagePeople, type LibraryAccess } from '../tenants/permissions';
import { isDemoUser } from '../users/demo-user';
import { getClientIp } from './request-context';
import { DEMO_API_RATE_LIMIT_MAX, secondsUntilNextWindow } from './rate-limit.service';
import type { ApiBudget } from './middleware.type';

const BUDGET_SHARES: Record<ApiBudget, number> = { browsing: 1, adding: 10, covers: 10 };

const LIBRARY_HEADER = 'X-Library-Id';

export const enforceAuthRateLimit = () =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (!c.req.path.startsWith('/api/auth/') || c.req.path === '/api/auth/session') {
			await next();
			return;
		}

		const result = await c.var.middlewareService.checkAuthRateLimit({
			ip: getClientIp(c.req.raw.headers),
			now: new Date(),
			max: positiveInt(c.env.AUTH_RATE_LIMIT_MAX, 10)
		});

		if (!result.allowed) {
			throw apiError(429, 'rate_limited', 'Too many auth requests. Try again later.');
		}

		await next();
	});

export const requireSession = (budget: ApiBudget = 'browsing') =>
	createMiddleware<BackendEnv>(async (c, next) => {
		const token = getCookie(c, SESSION_COOKIE);
		if (!token) {
			throw unauthenticated();
		}

		const session = await c.var.middlewareService.validateSession({
			token,
			now: new Date(),
			ip: getClientIp(c.req.raw.headers),
			userAgent: c.req.header('User-Agent') ?? null
		});

		if (!session) {
			throw unauthenticated();
		}

		const { refreshedSessionExpiresAt, ...sessionContext } = session;
		c.set('session', sessionContext);
		if (refreshedSessionExpiresAt) {
			setSessionCookie(c, token, refreshedSessionExpiresAt);
		}

		if (!sessionContext.user.isAdmin) {
			const now = new Date();
			const allowance = positiveInt(c.env.API_RATE_LIMIT_MAX, 60);
			const apiLimitResult = await c.var.middlewareService.checkApiRateLimit({
				userId: sessionContext.user.id,
				budget,
				now,
				max: BUDGET_SHARES[budget] * (isDemoUser(sessionContext.user) ? Math.min(DEMO_API_RATE_LIMIT_MAX, allowance) : allowance)
			});
			if (!apiLimitResult.allowed) {
				c.header('Retry-After', String(secondsUntilNextWindow(now)));
				throw apiError(429, 'rate_limited', 'Too many API requests. Try again later.');
			}
		}

		await next();
	});

type LibraryRequirement = {
	permits: (access: LibraryAccess) => boolean;
	refusal: string;
};

const requestedLibrary = (c: Context<BackendEnv>): Id<'tenant'> => {
	const libraryId = c.req.param('libraryId') ?? c.req.header(LIBRARY_HEADER);
	if (!libraryId) throw validationError({ [LIBRARY_HEADER]: 'A library is required.' });
	return libraryId as Id<'tenant'>;
};

const requireLibrary = ({ permits, refusal }: LibraryRequirement) =>
	createMiddleware<BackendEnv>(async (c, next) => {
		const { user } = c.var.session;
		const library = await c.var.middlewareService.resolveLibraryAccess({ user, libraryId: requestedLibrary(c) });
		if (!library) throw apiError(403, 'tenant_forbidden', 'You do not have access to this tenant.');
		if (!permits({ user, role: library.role })) throw apiError(403, 'insufficient_role', refusal);
		c.set('library', library);
		await next();
	});

export const requireLibraryAccess = () => requireLibrary({ permits: () => true, refusal: 'Library access required.' });

export const requireLibraryEditor = () => requireLibrary({ permits: canEditLibrary, refusal: 'Editor role required.' });

export const requireLibraryOwner = () => requireLibrary({ permits: canManagePeople, refusal: 'Owner role required.' });

export const limitBody = (maxBytes: number) =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (Number(c.req.header('Content-Length') ?? 0) > maxBytes) {
			throw apiError(413, 'payload_too_large', 'This upload is too large.');
		}

		await next();
	});

export const requireAdmin = () =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (!c.var.session.user.isAdmin) {
			throw apiError(403, 'admin_required', 'Admin access required.');
		}

		await next();
	});

function positiveInt(value: string | undefined, fallback: number) {
	const parsed = Number(value);
	return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function unauthenticated() {
	return apiError(401, 'unauthenticated', 'Authentication required.');
}
