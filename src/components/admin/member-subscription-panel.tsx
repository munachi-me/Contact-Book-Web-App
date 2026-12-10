"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UsageMeters } from "@/components/subscriptions/usage-components";
import { PLAN_CATALOG, type SubscriptionPlanId } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";
import { toast } from "sonner";

export function MemberSubscriptionPanel({ memberId, initialPlan, usage }: { memberId: string; initialPlan: SubscriptionPlanId; usage: MemberUsage }) {
  const router = useRouter();
  const [plan, setPlan] = useState(initialPlan);
  const [busy, setBusy] = useState(false);
  const metadata = PLAN_CATALOG[plan];

  async function resetToFree() {
    if (!window.confirm("Reset this member to the Free plan? Existing records and access are preserved; new creation requests will use Free limits.")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/members/${memberId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset-to-free" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this subscription.");
      setPlan(data.subscriptionPlan);
      toast.success(data.changed ? "Member reset to Free. Existing data remains unchanged." : "This member is already on Free.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this subscription.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5">
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Sparkles size={19} /></span><div><p className="text-sm font-bold">{metadata.name} plan</p><p className="mt-1 text-xs leading-5 text-[var(--muted)]">{metadata.description}</p></div></div>
        <Badge variant={plan === "free" ? "green" : "amber"}>{plan === "free" ? "Current · available" : "Coming soon · not activated"}</Badge>
      </div>
      <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
        <p className="text-xs font-semibold">Subscription controls</p>
        <p className="mt-1 text-[11px] leading-5 text-[var(--muted)]">Paid plans cannot be assigned from the admin console. When an account is reset to Free, quota enforcement applies to future creation and import requests only; existing data is not removed.</p>
        {plan !== "free" ? <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={resetToFree} disabled={busy}>{busy ? "Updating…" : "Reset to Free"}</Button> : <p className="mt-3 text-[10px] font-semibold text-[var(--success)]">No paid entitlement is active. There is no payment or checkout operation.</p>}
      </div>
    </Card>
    <div><div className="mb-3"><h2 className="text-sm font-semibold">Current usage</h2><p className="mt-1 text-[11px] text-[var(--muted)]">Counters are calculated from owned records and successful import events.</p></div><UsageMeters usage={usage} /></div>
  </div>;
}
