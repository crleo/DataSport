CREATE TABLE `athlete_profile` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`birth_date` text DEFAULT '1992-01-01' NOT NULL,
	`sex` text DEFAULT 'M' NOT NULL,
	`height_cm` real DEFAULT 178 NOT NULL,
	`weight_kg` real DEFAULT 70 NOT NULL,
	`run_lt1_hr` real DEFAULT 148 NOT NULL,
	`run_lt2_hr` real DEFAULT 172 NOT NULL,
	`run_lt1_pace_sec` integer DEFAULT 300 NOT NULL,
	`run_lt2_pace_sec` integer DEFAULT 245 NOT NULL,
	`vdot` real DEFAULT 50 NOT NULL,
	`bike_lt1_hr` real DEFAULT 140 NOT NULL,
	`bike_lt2_hr` real DEFAULT 165 NOT NULL,
	`bike_lt1_watts` integer DEFAULT 200 NOT NULL,
	`bike_lt2_watts` integer DEFAULT 265 NOT NULL,
	`swim_css_sec_100m` integer DEFAULT 105 NOT NULL,
	`resting_hr` integer DEFAULT 48 NOT NULL,
	`max_hr` integer DEFAULT 190 NOT NULL,
	`posture_factor` real DEFAULT 1.1 NOT NULL,
	`cycling_efficiency` real DEFAULT 0.23 NOT NULL,
	`tef_mode` text DEFAULT 'fixed_point' NOT NULL,
	`target_prot_g_kg` real DEFAULT 1.8 NOT NULL,
	`min_fat_g_kg` real DEFAULT 1.1 NOT NULL,
	`min_fat_dej_pct` real DEFAULT 0.2 NOT NULL,
	`kcal_offset` integer DEFAULT 0 NOT NULL,
	`auto_deduct_sport_steps` integer DEFAULT true NOT NULL,
	`dej_constants_json` text,
	`goal_name` text,
	`goal_date` text,
	`goal_sport` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `daily_met_activities` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`compendium_code` text,
	`label` text NOT NULL,
	`category` text NOT NULL,
	`met` real NOT NULL,
	`duration_min` integer NOT NULL,
	`is_ambulatory` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`date`) REFERENCES `daily_nutrition`(`date`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `daily_met_activities_date_idx` ON `daily_met_activities` (`date`);--> statement-breakpoint
CREATE TABLE `daily_nutrition` (
	`date` text PRIMARY KEY NOT NULL,
	`tef_mode_override` text,
	`kcal_offset_override` integer,
	`auto_deduct_steps_override` integer,
	`notes` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `daily_wellness` (
	`date` text PRIMARY KEY NOT NULL,
	`sleep_duration_min` integer,
	`sleep_quality` integer,
	`resting_hr` integer,
	`hrv_ms` real,
	`energy` integer,
	`soreness` integer,
	`weight_kg` real,
	`raw_steps` integer,
	`notes` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nutrition_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`logged_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`label` text NOT NULL,
	`entry_type` text NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`protein_g` real DEFAULT 0 NOT NULL,
	`carbs_meal_g` real DEFAULT 0 NOT NULL,
	`carbs_effort_g` real DEFAULT 0 NOT NULL,
	`fat_g` real DEFAULT 0 NOT NULL,
	`direct_kcal` real DEFAULT 0 NOT NULL,
	FOREIGN KEY (`date`) REFERENCES `daily_nutrition`(`date`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `nutrition_entries_date_idx` ON `nutrition_entries` (`date`);--> statement-breakpoint
CREATE TABLE `nutrition_favorites` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`entry_type` text NOT NULL,
	`protein_g` real DEFAULT 0 NOT NULL,
	`carbs_meal_g` real DEFAULT 0 NOT NULL,
	`carbs_effort_g` real DEFAULT 0 NOT NULL,
	`fat_g` real DEFAULT 0 NOT NULL,
	`direct_kcal` real DEFAULT 0 NOT NULL,
	`usage_count` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `oauth_tokens` (
	`provider` text PRIMARY KEY NOT NULL,
	`athlete_external_id` text,
	`access_token` text NOT NULL,
	`refresh_token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`scope` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `threshold_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`effective_date` text NOT NULL,
	`run_lt1_hr` real NOT NULL,
	`run_lt2_hr` real NOT NULL,
	`run_lt1_pace_sec` integer NOT NULL,
	`run_lt2_pace_sec` integer NOT NULL,
	`bike_lt1_hr` real NOT NULL,
	`bike_lt2_hr` real NOT NULL,
	`bike_lt1_watts` integer NOT NULL,
	`bike_lt2_watts` integer NOT NULL,
	`swim_css_sec_100m` integer NOT NULL,
	`resting_hr` integer NOT NULL,
	`max_hr` integer NOT NULL,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `threshold_history_effective_date_unique` ON `threshold_history` (`effective_date`);--> statement-breakpoint
CREATE TABLE `workout_streams` (
	`workout_id` text PRIMARY KEY NOT NULL,
	`sample_count` integer DEFAULT 0 NOT NULL,
	`streams_json` text NOT NULL,
	FOREIGN KEY (`workout_id`) REFERENCES `workouts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `workout_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sport` text NOT NULL,
	`description` text,
	`estimated_duration_sec` integer,
	`estimated_distance_m` real,
	`estimated_tss` real,
	`structure_json` text,
	`strength_sets_json` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`started_at` text,
	`sport` text NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`title` text NOT NULL,
	`notes` text,
	`planned_duration_sec` integer,
	`planned_distance_m` real,
	`planned_elevation_m` real,
	`planned_tss` real,
	`structure_json` text,
	`duration_sec` integer,
	`moving_duration_sec` integer,
	`distance_m` real,
	`elevation_gain_m` real,
	`avg_hr` real,
	`max_hr` real,
	`avg_power_w` real,
	`normalized_power_w` real,
	`work_kj` real,
	`avg_pace_sec_km` real,
	`ngp_sec_km` real,
	`avg_cadence` real,
	`tss` real,
	`intensity_factor` real,
	`trimp` real,
	`rpe` integer,
	`srpe` real,
	`calories_kcal` real,
	`strength_sets_json` text,
	`analytics_version` integer DEFAULT 0 NOT NULL,
	`analytics_json` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`external_id` text,
	`file_hash` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workouts_date_sport_idx` ON `workouts` (`date`,`sport`);--> statement-breakpoint
CREATE INDEX `workouts_status_date_idx` ON `workouts` (`status`,`date`);--> statement-breakpoint
CREATE UNIQUE INDEX `workouts_source_external_uidx` ON `workouts` (`source`,`external_id`) WHERE "workouts"."external_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `workouts_file_hash_uidx` ON `workouts` (`file_hash`) WHERE "workouts"."file_hash" IS NOT NULL;