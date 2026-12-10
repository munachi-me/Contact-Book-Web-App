import "server-only";
import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";

const SENSITIVE_KEYS = /password|secret|token|credential|hash|cookie/i;

function safeMetadata(value: Record<string, unknown> = {}) {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !SENSITIVE_KEYS.test(key)));
}

export async function recordAdminAction(input: {
  adminUsername: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  affectedMemberId?: string | null;
  metadata?: Record<string, unknown>;
  outcome?: "success" | "failure";
}) {
  await db.insert(adminAuditLogs).values({
    adminUsername: input.adminUsername,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    affectedMemberId: input.affectedMemberId ?? null,
    metadata: safeMetadata(input.metadata),
    outcome: input.outcome ?? "success",
  });
}
