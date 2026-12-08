CREATE TABLE "runs" (
	"id" text PRIMARY KEY NOT NULL,
	"brand_id" text NOT NULL,
	"run_number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "runs_one_per_number" ON "runs" USING btree ("brand_id","run_number");--> statement-breakpoint
-- Lots made before this table are claimed as they stand.
INSERT INTO "runs" ("id", "brand_id", "run_number", "created_at")
SELECT 'run_' || md5("brand_id" || ':' || "run_number"), "brand_id", "run_number", min("created_at") FROM "pieces" GROUP BY "brand_id", "run_number";