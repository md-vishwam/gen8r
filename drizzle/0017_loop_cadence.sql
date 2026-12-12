ALTER TABLE "brands" ADD COLUMN "focus_day" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "cadence" text DEFAULT 'weekly' NOT NULL;