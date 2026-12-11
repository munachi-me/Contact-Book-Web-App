import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, platformSettings } from "@/db/schema";
import { requireAdminApi } from "@/lib/admin-guard";
import { toApiError } from "@/lib/http";
import { getPlatformSettings } from "@/lib/subscriptions/plan-service";

const schema = z.object({
  platformName: z.string().trim().min(1).max(80),
  platformTagline: z.string().trim().max(160),
  supportEmail: z.union([z.literal(""), z.string().trim().email().max(254)]),
  registrationOpen: z.boolean(),
  maintenanceMode: z.boolean(),
  defaultPlan: z.literal("free"),
  globalMaxImageUploadBytes: z.number().int().min(0).max(20 * 1024 * 1024),
});

export async function GET() {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    return NextResponse.json({ settings: await getPlatformSettings() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  try {
    const data = schema.parse(await request.json());
    const values: Array<[string, unknown]> = [
      ["platform_name", data.platformName],
      ["platform_tagline", data.platformTagline],
      ["support_email", data.supportEmail],
      ["registration_open", data.registrationOpen],
      ["maintenance_mode", data.maintenanceMode],
      ["default_plan", data.defaultPlan],
      ["global_max_image_upload_bytes", data.globalMaxImageUploadBytes],
    ];
    await db.transaction(async (tx) => {
      for (const [key, value] of values) {
        await tx.insert(platformSettings).values({ key, value })
          .onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedAt: new Date() } });
      }
      await tx.insert(adminAuditLogs).values({
        adminUsername: access.admin!.username,
        action: "platform_settings.updated",
        resourceType: "platform_settings",
        metadata: data,
      });
    });
    return NextResponse.json({ settings: await getPlatformSettings() });
  } catch (error) {
    return toApiError(error);
  }
}
