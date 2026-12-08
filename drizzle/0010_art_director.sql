ALTER TABLE "photos" ADD COLUMN "notes" jsonb;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "failed_at" timestamp with time zone;