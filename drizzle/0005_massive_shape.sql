CREATE TABLE `injury_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`body_part` text NOT NULL,
	`side` text DEFAULT 'bilateral' NOT NULL,
	`severity` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`notes` text,
	`resolved_date` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `injury_logs_status_date_idx` ON `injury_logs` (`status`,`date`);