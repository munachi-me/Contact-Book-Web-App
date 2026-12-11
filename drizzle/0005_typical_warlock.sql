CREATE TYPE "public"."custom_field_type" AS ENUM('text', 'number', 'date', 'dropdown', 'checkbox', 'url');--> statement-breakpoint
CREATE TYPE "public"."reminder_status" AS ENUM('pending', 'completed', 'cancelled');--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'reminder' BEFORE 'system';--> statement-breakpoint
CREATE TABLE "contact_custom_field_values" (
	"contact_id" uuid NOT NULL,
	"field_id" uuid NOT NULL,
	"value" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_custom_field_values_contact_id_field_id_pk" PRIMARY KEY("contact_id","field_id")
);
--> statement-breakpoint
CREATE TABLE "contact_merge_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"primary_contact_id" uuid NOT NULL,
	"secondary_contact_id" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "contact_reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text,
	"due_at" timestamp with time zone NOT NULL,
	"timezone" varchar(80) DEFAULT 'UTC' NOT NULL,
	"status" "reminder_status" DEFAULT 'pending' NOT NULL,
	"completed_at" timestamp with time zone,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_timeline_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"kind" varchar(40) DEFAULT 'interaction' NOT NULL,
	"title" varchar(160) NOT NULL,
	"content" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"visibility" "note_visibility" DEFAULT 'shared' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "custom_field_definitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"key" varchar(40) NOT NULL,
	"label" varchar(80) NOT NULL,
	"field_type" "custom_field_type" DEFAULT 'text' NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "duplicate_ignores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"contact_a_id" uuid NOT NULL,
	"contact_b_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_contact_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"name" varchar(80) NOT NULL,
	"filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contact_import_events" ADD COLUMN "file_name" varchar(255);--> statement-breakpoint
ALTER TABLE "contact_import_events" ADD COLUMN "status" varchar(20) DEFAULT 'completed' NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_import_events" ADD COLUMN "invalid_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_import_events" ADD COLUMN "skipped_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_shares" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "birthday_has_year" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "group_shares" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "share_invitations" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contact_custom_field_values" ADD CONSTRAINT "contact_custom_field_values_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_custom_field_values" ADD CONSTRAINT "contact_custom_field_values_field_id_custom_field_definitions_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."custom_field_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_merge_events" ADD CONSTRAINT "contact_merge_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_reminders" ADD CONSTRAINT "contact_reminders_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_reminders" ADD CONSTRAINT "contact_reminders_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_timeline_entries" ADD CONSTRAINT "contact_timeline_entries_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_timeline_entries" ADD CONSTRAINT "contact_timeline_entries_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_ignores" ADD CONSTRAINT "duplicate_ignores_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_ignores" ADD CONSTRAINT "duplicate_ignores_contact_a_id_contacts_id_fk" FOREIGN KEY ("contact_a_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duplicate_ignores" ADD CONSTRAINT "duplicate_ignores_contact_b_id_contacts_id_fk" FOREIGN KEY ("contact_b_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_contact_views" ADD CONSTRAINT "saved_contact_views_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_custom_values_field_idx" ON "contact_custom_field_values" USING btree ("field_id");--> statement-breakpoint
CREATE INDEX "contact_merge_owner_created_idx" ON "contact_merge_events" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "contact_reminders_owner_due_idx" ON "contact_reminders" USING btree ("owner_id","status","due_at");--> statement-breakpoint
CREATE INDEX "contact_reminders_contact_due_idx" ON "contact_reminders" USING btree ("contact_id","due_at");--> statement-breakpoint
CREATE INDEX "contact_timeline_contact_occurred_idx" ON "contact_timeline_entries" USING btree ("contact_id","occurred_at");--> statement-breakpoint
CREATE INDEX "contact_timeline_owner_created_idx" ON "contact_timeline_entries" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "custom_field_owner_key_idx" ON "custom_field_definitions" USING btree ("owner_id","key");--> statement-breakpoint
CREATE INDEX "custom_field_owner_order_idx" ON "custom_field_definitions" USING btree ("owner_id","display_order");--> statement-breakpoint
CREATE UNIQUE INDEX "duplicate_ignores_pair_idx" ON "duplicate_ignores" USING btree ("owner_id","contact_a_id","contact_b_id");--> statement-breakpoint
CREATE INDEX "duplicate_ignores_owner_idx" ON "duplicate_ignores" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_views_owner_name_idx" ON "saved_contact_views" USING btree ("owner_id","name");--> statement-breakpoint
CREATE INDEX "saved_views_owner_updated_idx" ON "saved_contact_views" USING btree ("owner_id","updated_at");