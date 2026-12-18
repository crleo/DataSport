CREATE TABLE `weekly_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`week_start` text NOT NULL,
	`plan_id` text,
	`plan_workout_id` text,
	`sport` text NOT NULL,
	`title` text NOT NULL,
	`notes` text,
	`planned_duration_sec` integer,
	`planned_distance_m` real,
	`planned_tss` real,
	`structure_json` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`matched_workout_id` text,
	`dismissed_workout_ids_json` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `training_plans`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`matched_workout_id`) REFERENCES `workouts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `weekly_targets_week_idx` ON `weekly_targets` (`week_start`);--> statement-breakpoint
ALTER TABLE `plan_workouts` ADD `is_flexible` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `training_plans` ADD `distance_km` real;--> statement-breakpoint
ALTER TABLE `training_plans` ADD `elevation_gain_m` real;--> statement-breakpoint
ALTER TABLE `training_plans` ADD `location` text;