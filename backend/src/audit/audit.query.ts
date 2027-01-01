import { sql } from 'drizzle-orm';
import type { Db } from '../db';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { toUnixTimestampSeconds } from '../shared/time';
import { auditLogs } from './audit.orm';
import type { AuditTargetType } from './audit.type';

export type AuditActor = {
	id: Id<'user'>;
};

export type AuditEntry = {
	actor: AuditActor;
	action: string;
	targetType: AuditTargetType;
	targetId: string;
	tenantId: Id<'tenant'> | null;
	body: unknown;
	now: Date;
};

const isSecret = (key: string): boolean => /password|token/i.test(key);

export function redactSecrets(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(redactSecrets);
	if (!value || typeof value !== 'object') return value;
	return Object.fromEntries(
		Object.entries(value).map(([key, child]) => [
			key,
			isSecret(key) ? '[REDACTED]' : redactSecrets(child)
		])
	);
}

const metaOf = (entry: AuditEntry) => ({ request: redactSecrets(entry.body) });

export const insertAudit = (db: Db, entry: AuditEntry) =>
	db.insert(auditLogs).values({
		id: createId('aud_'),
		actorId: entry.actor.id,
		action: entry.action,
		targetType: entry.targetType,
		targetId: entry.targetId,
		tenantId: entry.tenantId,
		meta: metaOf(entry),
		createdAt: entry.now
	});

export const insertAuditIfChanged = (db: Db, entry: AuditEntry) =>
	db.insert(auditLogs).select(
		sql`select ${createId('aud_')}, ${entry.actor.id}, ${entry.action}, ${entry.targetType}, ${entry.targetId}, ${entry.tenantId}, ${JSON.stringify(metaOf(entry))}, ${toUnixTimestampSeconds(entry.now)} where changes() > 0`
	);
