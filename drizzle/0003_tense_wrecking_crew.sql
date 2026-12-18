ALTER TABLE `athlete_profile` ADD `ai_provider` text DEFAULT 'gemini' NOT NULL;--> statement-breakpoint
ALTER TABLE `athlete_profile` ADD `openai_base_url` text;--> statement-breakpoint
ALTER TABLE `athlete_profile` ADD `openai_api_key_override` text;--> statement-breakpoint
ALTER TABLE `athlete_profile` ADD `openai_model` text;