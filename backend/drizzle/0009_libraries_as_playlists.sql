PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `kept_users` AS SELECT `id`, `username`, `password_hash`, `is_admin`, `is_active`, `created_at`, `updated_at`, `deleted_at` FROM `users`;--> statement-breakpoint
CREATE TABLE `kept_memberships` AS SELECT `id`, `user_id`, `tenant_id`, `role`, `created_at`, `updated_at`, `deleted_at` FROM `memberships`;--> statement-breakpoint
CREATE TABLE `kept_preferences` AS SELECT `user_id`, `language`, `theme`, `auto_play_next`, `show_mini_player`, `prefer_synced_lyrics`, `default_library_sort`, `updated_at` FROM `user_preferences`;--> statement-breakpoint
CREATE TABLE `kept_sessions` AS SELECT `token_hash`, `user_id`, `expires_at`, `last_refreshed_at`, `created_at`, `user_agent`, `ip` FROM `sessions`;--> statement-breakpoint
CREATE TABLE `kept_activity_actors` AS SELECT `id`, `actor_id` FROM `storage_activity` WHERE `actor_id` IS NOT NULL;--> statement-breakpoint
CREATE TABLE `kept_history` AS SELECT `user_id`, `track_id`, max(`last_played_at`) AS `last_played_at`, `last_position_ms`, `updated_at` FROM `playback_history` GROUP BY `user_id`, `track_id`;--> statement-breakpoint
CREATE TABLE `kept_queue` AS
SELECT `id`, `user_id`, `track_id`,
	row_number() OVER (PARTITION BY `user_id` ORDER BY `library_used_at` DESC, `tenant_id`, `position_frac`, `id`) AS `position_frac`,
	CASE WHEN `is_current` = 1 AND row_number() OVER (PARTITION BY `user_id` ORDER BY `is_current` DESC, `updated_at` DESC, `id` DESC) = 1 THEN 1 ELSE 0 END AS `is_current`,
	`added_at`, `updated_at`
FROM (
	SELECT *, max(`updated_at`) OVER (PARTITION BY `user_id`, `tenant_id`) AS `library_used_at`
	FROM `queue_items`
	WHERE `deleted_at` IS NULL
);--> statement-breakpoint
DROP TABLE `playback_history`;--> statement-breakpoint
DROP TABLE `queue_items`;--> statement-breakpoint
DROP TABLE `sessions`;--> statement-breakpoint
DROP TABLE `playlist_tracks`;--> statement-breakpoint
DROP TABLE `playlists`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`is_admin` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
INSERT INTO `users` (`id`, `username`, `password_hash`, `is_admin`, `is_active`, `created_at`, `updated_at`, `deleted_at`) SELECT `id`, `username`, `password_hash`, `is_admin`, `is_active`, `created_at`, `updated_at`, `deleted_at` FROM `kept_users`;--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_uq` ON `users` (`username`) WHERE "users"."deleted_at" IS NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `memberships` (`id`, `user_id`, `tenant_id`, `role`, `created_at`, `updated_at`, `deleted_at`) SELECT `id`, `user_id`, `tenant_id`, `role`, `created_at`, `updated_at`, `deleted_at` FROM `kept_memberships`;--> statement-breakpoint
INSERT OR IGNORE INTO `user_preferences` (`user_id`, `language`, `theme`, `auto_play_next`, `show_mini_player`, `prefer_synced_lyrics`, `default_library_sort`, `updated_at`) SELECT `user_id`, `language`, `theme`, `auto_play_next`, `show_mini_player`, `prefer_synced_lyrics`, `default_library_sort`, `updated_at` FROM `kept_preferences`;--> statement-breakpoint
UPDATE `storage_activity` SET `actor_id` = (SELECT `actor_id` FROM `kept_activity_actors` WHERE `kept_activity_actors`.`id` = `storage_activity`.`id`) WHERE `actor_id` IS NULL;--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`last_refreshed_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`user_agent` text,
	`ip` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `sessions` (`token_hash`, `user_id`, `expires_at`, `last_refreshed_at`, `created_at`, `user_agent`, `ip`) SELECT `token_hash`, `user_id`, `expires_at`, `last_refreshed_at`, `created_at`, `user_agent`, `ip` FROM `kept_sessions`;--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `playback_history` (
	`user_id` text NOT NULL,
	`track_id` text NOT NULL,
	`last_played_at` integer NOT NULL,
	`last_position_ms` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `track_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`track_id`) REFERENCES `tracks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `playback_history` (`user_id`, `track_id`, `last_played_at`, `last_position_ms`, `updated_at`) SELECT `user_id`, `track_id`, `last_played_at`, `last_position_ms`, `updated_at` FROM `kept_history`;--> statement-breakpoint
CREATE INDEX `playback_recent_idx` ON `playback_history` (`user_id`,`last_played_at`);--> statement-breakpoint
CREATE TABLE `queue_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`track_id` text NOT NULL,
	`position_frac` real NOT NULL,
	`is_current` integer DEFAULT false NOT NULL,
	`added_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`track_id`) REFERENCES `tracks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `queue_items` (`id`, `user_id`, `track_id`, `position_frac`, `is_current`, `added_at`, `updated_at`) SELECT `id`, `user_id`, `track_id`, `position_frac`, `is_current`, `added_at`, `updated_at` FROM `kept_queue`;--> statement-breakpoint
CREATE INDEX `queue_items_user_position_idx` ON `queue_items` (`user_id`,`deleted_at`,`position_frac`);--> statement-breakpoint
CREATE INDEX `queue_items_track_idx` ON `queue_items` (`track_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `queue_items_one_current_uq` ON `queue_items` (`user_id`,`is_current`) WHERE "queue_items"."deleted_at" IS NULL AND "queue_items"."is_current" = 1;--> statement-breakpoint
DROP TABLE `kept_users`;--> statement-breakpoint
DROP TABLE `kept_memberships`;--> statement-breakpoint
DROP TABLE `kept_preferences`;--> statement-breakpoint
DROP TABLE `kept_sessions`;--> statement-breakpoint
DROP TABLE `kept_activity_actors`;--> statement-breakpoint
DROP TABLE `kept_history`;--> statement-breakpoint
DROP TABLE `kept_queue`;--> statement-breakpoint
ALTER TABLE `tracks` ADD `artist_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `tracks` SET `artist_key` = coalesce((SELECT group_concat(`sort_key`, char(31)) FROM (SELECT `artists`.`sort_key` AS `sort_key` FROM `track_artists` INNER JOIN `artists` ON `artists`.`id` = `track_artists`.`artist_id` WHERE `track_artists`.`track_id` = `tracks`.`id` AND `artists`.`deleted_at` IS NULL ORDER BY `track_artists`.`position`)), '');--> statement-breakpoint
CREATE INDEX `tracks_page_artist_idx` ON `tracks` (`artist_key`,`id`) WHERE "tracks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `tracks_shared_created_idx` ON `tracks` (`created_at`,`id`) WHERE "tracks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `tracks_shared_title_idx` ON `tracks` (`title_key`,`id`) WHERE "tracks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `tracks_shared_album_idx` ON `tracks` (case when "album" is null then '' else "album" end,`id`) WHERE "tracks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `tracks_shared_duration_idx` ON `tracks` (case when "duration_ms" is null then -1 else "duration_ms" end,`id`) WHERE "tracks"."deleted_at" IS NULL;
