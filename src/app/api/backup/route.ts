import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { requireUserApi } from "@/lib/user-session";
import { apiError, readJsonLimited, toApiError } from "@/lib/http";
import { exportBackup, previewRestore, restoreBackup } from "@/lib/contacts/backup";
import { assertPlanFeature, getUserPlanDefinition } from "@/lib/subscriptions/plan-service";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const plan = await getUserPlanDefinition(access.user.id);
    assertPlanFeature(plan, "exports");
    const document = await exportBackup(access.user.id);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "backup.exported", resourceType: "backup", metadata: { contacts: document.contacts.length } });
    return new NextResponse(JSON.stringify(document, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="contact-book-backup-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toApiError(error);
  }
}

const requestSchema = z.object({ backup: z.unknown(), dryRun: z.boolean().optional().default(false) });

export async function POST(request: NextRequest) {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", 401);
  try {
    const input = requestSchema.parse(await readJsonLimited(request, 25 * 1024 * 1024));
    if (input.dryRun) return NextResponse.json({ preview: await previewRestore(access.user.id, input.backup) });
    const result = await restoreBackup(access.user.id, input.backup, false);
    await db.insert(activityLogs).values({ userId: access.user.id, action: "backup.restored", resourceType: "backup", metadata: result.restored });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Backup file is invalid")) return apiError(error.message, 422);
    return toApiError(error);
  }
}
