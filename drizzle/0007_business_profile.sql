ALTER TABLE "brands" ADD COLUMN "profile" jsonb;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "follow_ups" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "understood_at" timestamp with time zone;--> statement-breakpoint
-- Brands made before this column were understood when they were made.
UPDATE "brands" SET "understood_at" = "created_at" WHERE "understood_at" IS NULL;