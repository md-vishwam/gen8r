ALTER TABLE "brands" ADD COLUMN "image_packages" jsonb DEFAULT '["own"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "image_style" text DEFAULT 'photo' NOT NULL;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "source" text DEFAULT 'own' NOT NULL;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "credit" text;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "is_anchor" boolean DEFAULT false NOT NULL;