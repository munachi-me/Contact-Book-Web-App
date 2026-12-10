CREATE TABLE "deleted_member_auth_users" (
	"auth_user_id" text PRIMARY KEY NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_auth_identities" (
	"auth_user_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_auth_identities_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
DROP TABLE "account" CASCADE;--> statement-breakpoint
DROP TABLE "rateLimit" CASCADE;--> statement-breakpoint
DROP TABLE "session" CASCADE;--> statement-breakpoint
DROP TABLE "verification" CASCADE;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "image_key" varchar(512);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "avatar_key" varchar(512);--> statement-breakpoint
ALTER TABLE "member_auth_identities" ADD CONSTRAINT "member_auth_identities_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "must_change_password";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "temporary_password_expires_at";