import { NextResponse } from "next/server";
import { requireMemberApi } from "@/lib/member-session";
import { apiError, toApiError } from "@/lib/http";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getMemberUsage } from "@/lib/subscriptions/usage";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireMemberApi();
  if (!access.member) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const plan = await getPlanDefinition(access.member.subscriptionPlan);
    const usage = await getMemberUsage(access.member.id);
    return NextResponse.json({
      plan,
      limits: plan.limits,
      features: plan.features,
      usage,
      paidPlansAvailable: false,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return toApiError(error);
  }
}
