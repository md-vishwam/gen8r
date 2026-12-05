CREATE TABLE "help_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"brand_id" text NOT NULL,
	"note" text NOT NULL,
	"is_call_requested" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "help_requests" ADD CONSTRAINT "help_requests_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE no action ON UPDATE no action;