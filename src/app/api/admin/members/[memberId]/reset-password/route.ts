import { NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { apiError } from "@/lib/http";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const access = await requireAdminApi();
  if (!access.admin) return access.response;
  await params;
  return apiError("Password resets are managed by Neon Auth and are not available through the separate Contact Book administrator identity.", 501);
}
