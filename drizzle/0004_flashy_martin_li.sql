CREATE TABLE "plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"tagline" varchar(160) DEFAULT '' NOT NULL,
	"description" varchar(1000) DEFAULT '' NOT NULL,
	"display_label" varchar(80) DEFAULT '' NOT NULL,
	"badge_label" varchar(40),
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"assignable" boolean DEFAULT true NOT NULL,
	"coming_soon" boolean DEFAULT false NOT NULL,
	"registration_open" boolean DEFAULT false NOT NULL,
	"purchase_available" boolean DEFAULT false NOT NULL,
	"price_display" varchar(80) DEFAULT '' NOT NULL,
	"price_label" varchar(80),
	"price_note" varchar(240) DEFAULT '' NOT NULL,
	"billing_interval" varchar(20),
	"limits" jsonb NOT NULL,
	"features" jsonb NOT NULL,
	"storage_limit_bytes" bigint,
	"max_image_upload_bytes" integer DEFAULT 2097152 NOT NULL,
	"max_profile_pictures" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"key" varchar(80) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "plans" ("id", "name", "tagline", "description", "display_label", "badge_label", "display_order", "is_active", "is_public", "assignable", "coming_soon", "registration_open", "purchase_available", "price_display", "price_label", "price_note", "billing_interval", "limits", "features", "storage_limit_bytes", "max_image_upload_bytes", "max_profile_pictures")
VALUES
  ('free', 'Free', 'For your personal network', 'A thoughtful home for your personal network.', 'Free forever', 'Available', 0, true, true, true, false, true, false, '$0', 'Free forever', 'No card, no trial, no expiry.', NULL, $json${"contacts":100,"groups":5,"companies":10,"activeSharingRelationships":20,"pendingInvitations":10,"csvImportsPerMonth":3,"vcardImportsPerMonth":3,"imageUploadBytes":2097152,"profilePictures":1}$json$::jsonb, $json${"contactPhotos":true,"memberProfilePhoto":true,"sharing":true,"csvImport":true,"vcardImport":true,"exports":true,"birthdayReminders":true,"searchFiltering":true,"contactNotes":true,"groupManagement":true,"companyManagement":true,"advancedOrganization":false,"prioritySupport":false}$json$::jsonb, NULL, 2097152, 1),
  ('plus', 'Plus', 'For a growing circle', 'More room for a growing circle and richer workflows.', 'Plus', 'Coming soon', 1, true, true, true, true, false, false, 'Coming soon', NULL, 'Pricing not announced.', 'month', $json${"contacts":1000,"groups":25,"companies":100,"activeSharingRelationships":100,"pendingInvitations":50,"csvImportsPerMonth":20,"vcardImportsPerMonth":20,"imageUploadBytes":2097152,"profilePictures":1}$json$::jsonb, $json${"contactPhotos":true,"memberProfilePhoto":true,"sharing":true,"csvImport":true,"vcardImport":true,"exports":true,"birthdayReminders":true,"searchFiltering":true,"contactNotes":true,"groupManagement":true,"companyManagement":true,"advancedOrganization":true,"prioritySupport":false}$json$::jsonb, 5368709120, 2097152, 1),
  ('pro', 'Pro', 'For power users', 'Planned tools for people who manage a larger network.', 'Pro', 'Coming soon', 2, true, true, true, true, false, false, 'Coming soon', NULL, 'Pricing not announced.', 'month', $json${"contacts":10000,"groups":100,"companies":500,"activeSharingRelationships":500,"pendingInvitations":250,"csvImportsPerMonth":100,"vcardImportsPerMonth":100,"imageUploadBytes":2097152,"profilePictures":1}$json$::jsonb, $json${"contactPhotos":true,"memberProfilePhoto":true,"sharing":true,"csvImport":true,"vcardImport":true,"exports":true,"birthdayReminders":true,"searchFiltering":true,"contactNotes":true,"groupManagement":true,"companyManagement":true,"advancedOrganization":true,"prioritySupport":true}$json$::jsonb, 26843545600, 2097152, 1);
--> statement-breakpoint
INSERT INTO "platform_settings" ("key", "value")
VALUES
  ('platform_name', '"Contact Book"'::jsonb),
  ('platform_tagline', '"Your people, clearly organized."'::jsonb),
  ('support_email', '""'::jsonb),
  ('registration_open', 'true'::jsonb),
  ('default_plan', '"free"'::jsonb),
  ('global_max_image_upload_bytes', '2097152'::jsonb),
  ('maintenance_mode', 'false'::jsonb);
--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "subscription_plan" SET DATA TYPE text USING "subscription_plan"::text;--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "subscription_plan" SET DEFAULT 'free';--> statement-breakpoint
CREATE INDEX "plans_display_order_idx" ON "plans" USING btree ("display_order");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_subscription_plan_plans_id_fk" FOREIGN KEY ("subscription_plan") REFERENCES "public"."plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
DROP TYPE "public"."subscription_plan";