CREATE TABLE `storage_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`actor_id` text,
	`tenant_id` text,
	`track_id` text,
	`title` text,
	`size_bytes` integer,
	`reason` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `storage_activity_created_idx` ON `storage_activity` (`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `storage_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`object_key` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `storage_claims_object_idx` ON `storage_claims` (`object_key`);--> statement-breakpoint
CREATE INDEX `storage_claims_created_idx` ON `storage_claims` (`created_at`);--> statement-breakpoint
CREATE TABLE `storage_usage` (
	`id` integer PRIMARY KEY NOT NULL,
	`used_bytes` integer NOT NULL,
	`reconciled_through_key` text,
	`reconciled_day` text
);
--> statement-breakpoint
CREATE TABLE `stored_objects` (
	`key` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`state` text NOT NULL,
	`origin` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `stored_objects_state_idx` ON `stored_objects` (`state`,`updated_at`);--> statement-breakpoint
ALTER TABLE `tracks` ADD `original_sha256` text;--> statement-breakpoint
CREATE INDEX `tracks_original_sha256_idx` ON `tracks` (`original_sha256`);--> statement-breakpoint
CREATE INDEX `tracks_audio_r2_key_idx` ON `tracks` (`audio_r2_key`);--> statement-breakpoint
CREATE INDEX `tracks_cover_r2_key_idx` ON `tracks` (`cover_r2_key`);--> statement-breakpoint
CREATE INDEX `tracks_trash_idx` ON `tracks` (`deleted_at`,`id`) WHERE "tracks"."deleted_at" IS NOT NULL;--> statement-breakpoint
INSERT INTO `stored_objects` (`key`, `kind`, `size_bytes`, `state`, `origin`, `created_at`, `updated_at`) SELECT `audio_r2_key`, 'audio', max(`size_bytes`), 'stored', 'recorded', min(`created_at`), min(`created_at`) FROM `tracks` GROUP BY `audio_r2_key`;--> statement-breakpoint
INSERT INTO `stored_objects` (`key`, `kind`, `size_bytes`, `state`, `origin`, `created_at`, `updated_at`) SELECT `cover_r2_key`, 'cover', 0, 'stored', 'recorded', min(`created_at`), min(`created_at`) FROM `tracks` WHERE `cover_r2_key` IS NOT NULL GROUP BY `cover_r2_key`;--> statement-breakpoint
INSERT INTO `storage_usage` (`id`, `used_bytes`) SELECT 1, coalesce(sum(`size_bytes`), 0) FROM `stored_objects`;
