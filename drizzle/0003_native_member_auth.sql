CREATE TABLE "member_login_attempts" (
	"key" varchar(128) PRIMARY KEY NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"first_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"blocked_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "member_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"user_agent" varchar(512),
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deleted_member_auth_users" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "member_auth_identities" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "deleted_member_auth_users" CASCADE;--> statement-breakpoint
DROP TABLE "member_auth_identities" CASCADE;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "password_hash" varchar(100);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "requires_credential_setup" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "credential_setup_token_hash" varchar(128);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "credential_setup_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "session_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "member_sessions" ADD CONSTRAINT "member_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "member_sessions_token_hash_idx" ON "member_sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "member_sessions_user_created_idx" ON "member_sessions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "member_sessions_expiry_idx" ON "member_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "user_credential_setup_token_idx" ON "user" USING btree ("credential_setup_token_hash");