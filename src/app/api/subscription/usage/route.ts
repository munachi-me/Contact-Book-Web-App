import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/user-session";
import { apiError, toApiError } from "@/lib/http";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { getUserUsage } from "@/lib/subscriptions/usage";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireUserApi();
  if (!access.user) return apiError(access.error ?? "Sign in required.", access.status);
  try {
    const plan = await getPlanDefinition(access.user.subscriptionPlan);
    const usage = await getUserUsage(access.user.id);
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
