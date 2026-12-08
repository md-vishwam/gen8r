ALTER TABLE "channels" ADD COLUMN "provider_profile_key" text;--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "provider_post_key" text;--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "permalink" text;--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "checked_at" timestamp with time zone;