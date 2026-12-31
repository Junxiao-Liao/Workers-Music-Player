import type { AuditActor } from '../audit/audit.query';

export type AdminActor = AuditActor;

export type AdminListResponse<T> = {
	items: T[];
	nextCursor: string | null;
};

export type AdminListQuery = {
	limit: number;
	cursor?: string | undefined;
	q?: string | undefined;
};
