CREATE TABLE `coach_conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `coach_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`suggested_workout_json` text,
	`model_used` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `coach_conversations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `coach_messages_conv_idx` ON `coach_messages` (`conversation_id`);--> statement-breakpoint
CREATE TABLE `plan_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`name` text NOT NULL,
	`phase` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`target_weekly_tss` integer DEFAULT 350 NOT NULL,
	`order_index` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `training_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plan_blocks_plan_idx` ON `plan_blocks` (`plan_id`);--> statement-breakpoint
CREATE TABLE `plan_workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`block_id` text,
	`date` text NOT NULL,
	`sport` text NOT NULL,
	`title` text NOT NULL,
	`notes` text,
	`planned_duration_sec` integer,
	`planned_distance_m` real,
	`planned_tss` real,
	`structure_json` text,
	`pushed_workout_id` text,
	FOREIGN KEY (`plan_id`) REFERENCES `training_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`block_id`) REFERENCES `plan_blocks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `plan_workouts_plan_date_idx` ON `plan_workouts` (`plan_id`,`date`);--> statement-breakpoint
CREATE TABLE `race_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sport` text NOT NULL,
	`race_date` text NOT NULL,
	`distance_m` real NOT NULL,
	`elevation_gain_m` real DEFAULT 0 NOT NULL,
	`elevation_loss_m` real DEFAULT 0 NOT NULL,
	`target_tier` text DEFAULT 'realistic' NOT NULL,
	`target_time_sec` integer NOT NULL,
	`pacing_strategy` text DEFAULT 'even_effort' NOT NULL,
	`carbs_g_per_hour` integer DEFAULT 60 NOT NULL,
	`hydration_ml_per_hour` integer DEFAULT 600 NOT NULL,
	`profile_points_json` text NOT NULL,
	`splits_json` text NOT NULL,
	`nutrition_plan_json` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `training_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sport` text NOT NULL,
	`goal_date` text NOT NULL,
	`status` text DEFAULT 'standby' NOT NULL,
	`notes` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE `athlete_profile` ADD `gemini_api_key_override` text;--> statement-breakpoint
ALTER TABLE `athlete_profile` ADD `gemini_model_override` text;--> statement-breakpoint
ALTER TABLE `nutrition_entries` ADD `composition_note` text;