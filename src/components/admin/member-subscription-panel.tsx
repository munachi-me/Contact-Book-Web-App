"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { UsageMeters } from "@/components/subscriptions/usage-components";
import type { PlanDefinition, SubscriptionPlanId } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";

export function MemberSubscriptionPanel({
  memberId,
  initialPlan,
  plan,
  usage,
  plans,
}: {
  memberId: string;
  initialPlan: SubscriptionPlanId;
  plan: PlanDefinition;
  usage: MemberUsage;
  plans: PlanDefinition[];
}) {
  const router = useRouter();
  const [currentPlan, setCurrentPlan] = useState(initialPlan);
  const [targetPlan, setTargetPlan] = useState<SubscriptionPlanId>(initialPlan);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"reset" | "assign" | null>(null);

  async function update(body: Record<string, unknown>, mode: "reset" | "assign") {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/members/${memberId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this subscription.");
      setCurrentPlan(data.subscriptionPlan);
      toast.success(mode === "assign" ? "Manual plan override recorded and audited." : data.changed ? "Member reset to Free. Existing data remains unchanged." : "This member is already on Free.");
      setConfirm(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this subscription.");
    } finally {
      setBusy(false);
    }
  }

  const targetDefinition = plans.find((entry) => entry.id === targetPlan);

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Sparkles size={19} /></span>
            <div>
              <p className="text-[12.5px] font-bold">{plan.name} plan</p>
              <p className="mt-1 max-w-xl text-[11.5px] leading-5 text-ink-muted">{plan.description}</p>
              <p className="mt-1 text-[10.5px] text-ink-muted">{plan.priceDisplay}{plan.priceLabel ? ` · ${plan.priceLabel}` : ""} · no billing provider connected</p>
            </div>
          </div>
          <Badge variant={currentPlan === "free" ? "brand" : "amber"}>{currentPlan === "free" ? "Current · available" : "Manual override · coming soon"}</Badge>
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning"><ShieldAlert size={16} /></span>
          <div>
            <h2 className="text-[13px] font-semibold">Manual entitlement override</h2>
            <p className="mt-1 max-w-2xl text-[11.5px] leading-5 text-ink-muted">Paid plans are not purchasable. An administrator may assign a configured plan to this member only as an explicit override. The change is permission-controlled, labelled, and written to the audit log. No payment, invoice, or subscription transaction is created.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
          <Field label="Plan" htmlFor="member-plan-target">
            <Select id="member-plan-target" value={targetPlan} onChange={(event) => setTargetPlan(event.target.value as SubscriptionPlanId)}>
              {plans.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}{entry.comingSoon ? " (coming soon)" : ""}</option>)}
            </Select>
          </Field>
          <Field label="Override reason" htmlFor="member-plan-reason" hint="Required for the audit record.">
            <Input id="member-plan-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={240} placeholder="e.g. Support credit approved by operator" />
          </Field>
          <div className="flex items-end">
            <Button type="button" size="sm" disabled={busy || targetPlan === currentPlan || reason.trim().length < 3} onClick={() => setConfirm("assign")}>Assign plan</Button>
          </div>
        </div>
        {currentPlan !== "free" ? <div className="mt-3 flex justify-end"><Button type="button" variant="secondary" size="sm" onClick={() => setConfirm("reset")} disabled={busy}>Reset to Free</Button></div> : null}
      </Card>

      <div>
        <div className="mb-3"><h2 className="text-[13px] font-semibold">Current usage</h2><p className="mt-1 text-[11px] text-ink-muted">Counters are calculated from owned records and successful import events. Limits come from the live {plan.name} configuration.</p></div>
        <UsageMeters usage={usage} plan={plan} />
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        onConfirm={() => {
          if (confirm === "reset") void update({ action: "reset-to-free" }, "reset");
          if (confirm === "assign") void update({ action: "assign-plan", planId: targetPlan, reason: reason.trim(), override: true }, "assign");
        }}
        title={confirm === "assign" ? `Assign ${targetDefinition?.name ?? targetPlan} to this member?` : "Reset this member to Free?"}
        description={confirm === "assign"
          ? `This is a manual entitlement override. The member will immediately receive the configured ${targetDefinition?.name ?? targetPlan} limits. No payment is processed. Existing data is preserved.`
          : "Existing records and access are preserved. New creation requests will use the live Free limits."}
        confirmLabel={confirm === "assign" ? "Apply override" : "Reset to Free"}
        destructive={confirm === "reset"}
        loading={busy}
      />
    </div>
  );
}
