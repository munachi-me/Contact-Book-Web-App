import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";
import { requireAdminApi } from "@/lib/admin-guard";
import { isAdminAuthenticationConfigured } from "@/lib/server-config";

export async function GET() {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  const session = await getAdminSession();
  return NextResponse.json({
    username: access.admin.username,
    sessionExpiresAt: session?.expiresAt ?? null,
    sessionDurationHours: 8,
    security: { independentSession: true, httpOnlyCookie: true, loginRateLimit: "5 failures per 15 minutes per client address" },
    configuration: { administratorConfigured: isAdminAuthenticationConfigured() },
  });
}
