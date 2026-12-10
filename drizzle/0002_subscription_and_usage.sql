CREATE TYPE "public"."contact_import_format" AS ENUM('csv', 'vcard');--> statement-breakpoint
CREATE TYPE "public"."subscription_plan" AS ENUM('free', 'plus', 'pro');--> statement-breakpoint
CREATE TABLE "contact_import_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"format" "contact_import_format" NOT NULL,
	"imported_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "subscription_plan" "subscription_plan" DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_import_events" ADD CONSTRAINT "contact_import_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_import_events_user_created_idx" ON "contact_import_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "contact_import_events_user_format_created_idx" ON "contact_import_events" USING btree ("user_id","format","created_at");