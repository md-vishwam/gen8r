ALTER TABLE "deliveries" ADD COLUMN "metrics" jsonb;--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "metrics_at" timestamp with time zone;