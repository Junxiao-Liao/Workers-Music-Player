DROP INDEX `tracks_page_title_idx`;--> statement-breakpoint
ALTER TABLE `tracks` ADD `title_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `tracks_page_title_idx` ON `tracks` (`tenant_id`,`title_key`,`id`) WHERE "tracks"."deleted_at" IS NULL;--> statement-breakpoint
ALTER TABLE `artists` ADD `sort_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `tracks` SET `title_key` = case when lower(substr(trim(`title`), 1, 1)) between 'a' and 'z' then '' else '#' end || lower(trim(`title`));--> statement-breakpoint
UPDATE `artists` SET `sort_key` = case when lower(substr(trim(`name`), 1, 1)) between 'a' and 'z' then '' else '#' end || lower(trim(`name`));
