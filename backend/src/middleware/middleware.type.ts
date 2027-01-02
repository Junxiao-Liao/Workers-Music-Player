import type { Id } from '../shared/shared.type';
import type { Viewer } from '../tenants/library-scope';
import type { TenantRole } from '../tenants/tenants.type';
import type { UserId } from '../users/users.type';
import type { UserDto } from '../users/users.type';

export type SessionContext = {
	user: UserDto;
	sessionTokenHash: string;
	sessionExpiresAt: string;
};

export type SessionValidationInput = {
	token: string;
	now: Date;
	ip: string | null;
	userAgent: string | null;
};

export type SessionValidationResult = SessionContext & {
	refreshedSessionExpiresAt: string | null;
};

export type LibraryContext = {
	id: Id<'tenant'>;
	role: TenantRole | null;
};

export type LibraryAccessInput = {
	user: Viewer;
	libraryId: Id<'tenant'>;
};

export type AuthRateLimitInput = {
	ip: string;
	now: Date;
	max?: number;
};

export type AuthRateLimitResult = {
	allowed: boolean;
};

export type ApiBudget = 'browsing' | 'adding' | 'covers';

export type ApiRateLimitInput = {
	userId: UserId;
	budget: ApiBudget;
	now: Date;
	max?: number;
};

export type ApiRateLimitResult = {
	allowed: boolean;
};

export type MiddlewareService = {
	validateSession(input: SessionValidationInput): Promise<SessionValidationResult | null>;
	resolveLibraryAccess(input: LibraryAccessInput): Promise<LibraryContext | null>;
	checkAuthRateLimit(input: AuthRateLimitInput): Promise<AuthRateLimitResult>;
	checkApiRateLimit(input: ApiRateLimitInput): Promise<ApiRateLimitResult>;
};
