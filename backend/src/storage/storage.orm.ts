import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { tenants } from '../tenants/tenants.orm';
import { users } from '../users/users.orm';

export const storedObjects = sqliteTable(
	'stored_objects',
	{
		key: text('key').primaryKey(),
		kind: text('kind', { enum: ['audio', 'cover'] }).notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		state: text('state', { enum: ['reserved', 'stored', 'deleting'] }).notNull(),
		origin: text('origin', { enum: ['recorded', 'found'] }).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
	},
	(t) => [index('stored_objects_state_idx').on(t.state, t.updatedAt)]
);

export const storageClaims = sqliteTable(
	'storage_claims',
	{
		id: text('id').primaryKey(),
		objectKey: text('object_key').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
	},
	(t) => [index('storage_claims_object_idx').on(t.objectKey), index('storage_claims_created_idx').on(t.createdAt)]
);

export const storageUsage = sqliteTable('storage_usage', {
	id: integer('id').primaryKey(),
	usedBytes: integer('used_bytes').notNull(),
	reconciledThroughKey: text('reconciled_through_key'),
	reconciledDay: text('reconciled_day')
});

export const storageActivity = sqliteTable(
	'storage_activity',
	{
		id: text('id').primaryKey(),
		kind: text('kind', { enum: ['upload', 'delete', 'restore', 'purge', 'failure'] }).notNull(),
		actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
		tenantId: text('tenant_id').references(() => tenants.id, { onDelete: 'set null' }),
		trackId: text('track_id'),
		title: text('title'),
		sizeBytes: integer('size_bytes'),
		reason: text('reason'),
		createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
	},
	(t) => [index('storage_activity_created_idx').on(t.createdAt, t.id)]
);
