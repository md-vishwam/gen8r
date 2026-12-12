ALTER TABLE "brands" ADD COLUMN "has_ready_emails" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "email_stop_key" text;