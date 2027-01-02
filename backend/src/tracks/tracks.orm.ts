import { sql, type SQLWrapper } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { tenants } from '../tenants/tenants.orm';
import { users } from '../users/users.orm';

export const albumSortKey = (album: SQLWrapper) => sql<string>`case when ${album} is null then '' else ${album} end`;

export const durationSortKey = (durationMs: SQLWrapper) => sql<number>`case when ${durationMs} is null then -1 else ${durationMs} end`;

export const tracks = sqliteTable(
	'tracks',
	{
		id: text('id').primaryKey(),
		tenantId: text('tenant_id')
			.notNull()
			.references(() => tenants.id, { onDelete: 'cascade' }),
		uploaderId: text('uploader_id')
			.notNull()
			.references(() => users.id),
		title: text('title').notNull(),
		titleKey: text('title_key').notNull().default(''),
		artistKey: text('artist_key').notNull().default(''),
		album: text('album'),
		durationMs: integer('duration_ms'),
		contentType: text('content_type').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		trackNumber: integer('track_number'),
		genre: text('genre'),
		year: integer('year'),
		lyricsLrc: text('lyrics_lrc'),
		lyricsStatus: text('lyrics_status', { enum: ['none', 'synced', 'plain', 'invalid'] })
			.notNull()
			.default('none'),
		audioHash: text('audio_hash'),
		originalSha256: text('original_sha256'),
		audioR2Key: text('audio_r2_key').notNull(),
		coverR2Key: text('cover_r2_key'),
		status: text('status', { enum: ['pending', 'ready'] }).notNull().default('pending'),
		createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
		deletedAt: integer('deleted_at', { mode: 'timestamp' })
	},
	(t) => [
		index('tracks_tenant_idx').on(t.tenantId, t.deletedAt, t.status),
		index('tracks_tenant_created_idx').on(t.tenantId, t.createdAt),
		index('tracks_tenant_title_idx').on(t.tenantId, t.title),
		index('tracks_tenant_album_idx').on(t.tenantId, t.album),
		index('tracks_pending_cleanup_idx').on(t.status, t.createdAt),
		index('tracks_audio_hash_idx').on(t.audioHash),
		index('tracks_original_sha256_idx').on(t.originalSha256),
		index('tracks_audio_r2_key_idx').on(t.audioR2Key),
		index('tracks_cover_r2_key_idx').on(t.coverR2Key),
		index('tracks_trash_idx')
			.on(t.deletedAt, t.id)
			.where(sql`${t.deletedAt} IS NOT NULL`),
		index('tracks_page_created_idx')
			.on(t.tenantId, t.createdAt, t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_page_title_idx')
			.on(t.tenantId, t.titleKey, t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_page_album_idx')
			.on(t.tenantId, albumSortKey(t.album), t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_page_duration_idx')
			.on(t.tenantId, durationSortKey(t.durationMs), t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_page_artist_idx')
			.on(t.artistKey, t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_shared_created_idx')
			.on(t.createdAt, t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_shared_title_idx')
			.on(t.titleKey, t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_shared_album_idx')
			.on(albumSortKey(t.album), t.id)
			.where(sql`${t.deletedAt} IS NULL`),
		index('tracks_shared_duration_idx')
			.on(durationSortKey(t.durationMs), t.id)
			.where(sql`${t.deletedAt} IS NULL`)
	]
);

export type TrackRow = typeof tracks.$inferSelect;
