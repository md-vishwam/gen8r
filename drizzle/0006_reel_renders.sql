CREATE TABLE "renders" (
	"id" text PRIMARY KEY NOT NULL,
	"brand_id" text NOT NULL,
	"piece_id" text NOT NULL,
	"input_key" text NOT NULL,
	"runner" text NOT NULL,
	"state" text DEFAULT 'rendering' NOT NULL,
	"video_key" text,
	"fail_reason" text,
	"encode_seconds" real,
	"checked_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "renders" ADD CONSTRAINT "renders_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "renders" ADD CONSTRAINT "renders_piece_id_pieces_id_fk" FOREIGN KEY ("piece_id") REFERENCES "public"."pieces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "renders_one_live_per_input" ON "renders" USING btree ("piece_id","input_key") WHERE state <> 'failed';