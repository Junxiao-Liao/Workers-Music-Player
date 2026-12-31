import { getCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { Id } from '../shared/shared.type';
import { SESSION_COOKIE } from '../auth/session';
import { setSessionCookie } from '../auth/session.cookie';
import type { BackendEnv } from '../app.type';
import { apiError } from '../http/api-error';
import { canEditLibrary, canManagePeople } from '../tenants/permissions';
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

type SelectTenant = (c: Context<BackendEnv>) => Id<'tenant'> | null;

const intendedTenant: SelectTenant = (c) => (c.req.header(LIBRARY_HEADER) as Id<'tenant'> | undefined) ?? c.var.session.activeTenantId;

export const requireTenant = (selectTenant = intendedTenant) =>
	createMiddleware<BackendEnv>(async (c, next) => {
		const session = { ...c.var.session, activeTenantId: selectTenant(c) };
		if (!session.activeTenantId) {
			throw apiError(403, 'no_active_tenant', 'No active tenant selected.');
		}

		const tenantAccess = await c.var.middlewareService.resolveTenantAccess({
			session,
			now: new Date()
		});

		if (!tenantAccess) {
			throw apiError(403, 'tenant_forbidden', 'You do not have access to this tenant.');
		}

		c.set('session', {
			...session,
			activeTenantId: tenantAccess.activeTenantId,
			role: tenantAccess.role
		});

		await next();
	});

export const requireTenantEditor = () =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (!canEditLibrary(c.var.session)) {
			throw apiError(403, 'insufficient_role', 'Editor role required.');
		}

		await next();
	});

export const limitBody = (maxBytes: number) =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (Number(c.req.header('Content-Length') ?? 0) > maxBytes) {
			throw apiError(413, 'payload_too_large', 'This upload is too large.');
		}

		await next();
	});

export const requireLibraryOwner = () =>
	createMiddleware<BackendEnv>(async (c, next) => {
		if (!canManagePeople(c.var.session)) {
			throw apiError(403, 'insufficient_role', 'Owner role required.');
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
