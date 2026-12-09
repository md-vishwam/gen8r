ALTER TABLE "brands" ADD COLUMN "time_zone" text;--> statement-breakpoint
ALTER TABLE "pieces" ADD COLUMN "goes_out_at" timestamp with time zone;