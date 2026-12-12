ALTER TYPE "public"."member_status" RENAME TO "user_status";--> statement-breakpoint
ALTER TABLE "member_sessions" RENAME TO "user_sessions";--> statement-breakpoint
ALTER TABLE "member_login_attempts" RENAME TO "user_login_attempts";--> statement-breakpoint
ALTER TABLE "user_sessions" RENAME CONSTRAINT "member_sessions_user_id_user_id_fk" TO "user_sessions_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "user_sessions" RENAME CONSTRAINT "member_sessions_pkey" TO "user_sessions_pkey";--> statement-breakpoint
ALTER TABLE "user_login_attempts" RENAME CONSTRAINT "member_login_attempts_pkey" TO "user_login_attempts_pkey";--> statement-breakpoint
ALTER INDEX "member_sessions_token_hash_idx" RENAME TO "user_sessions_token_hash_idx";--> statement-breakpoint
ALTER INDEX "member_sessions_user_created_idx" RENAME TO "user_sessions_user_created_idx";--> statement-breakpoint
ALTER INDEX "member_sessions_expiry_idx" RENAME TO "user_sessions_expiry_idx";--> statement-breakpoint
ALTER TABLE "admin_audit_logs" RENAME COLUMN "affected_member_id" TO "affected_user_id";--> statement-breakpoint
ALTER TABLE "admin_audit_logs" RENAME CONSTRAINT "admin_audit_logs_affected_member_id_user_id_fk" TO "admin_audit_logs_affected_user_id_user_id_fk";--> statement-breakpoint
ALTER INDEX "admin_audit_member_idx" RENAME TO "admin_audit_user_idx";
