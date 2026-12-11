"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PlanDefinition } from "@/lib/subscriptions/plans";
import type { PlatformSettings } from "@/lib/subscriptions/plan-service";

export function PlatformSettingsForm({ settings, plans }: { settings: PlatformSettings; plans: PlanDefinition[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ ...settings, maxImageMb: Math.round(settings.globalMaxImageUploadBytes / 1024 ** 2) });
  const [busy, setBusy] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformName: form.platformName,
          platformTagline: form.platformTagline,
          supportEmail: form.supportEmail,
          registrationOpen: form.registrationOpen,
          maintenanceMode: form.maintenanceMode,
          defaultPlan: form.defaultPlan,
          globalMaxImageUploadBytes: form.maxImageMb * 1024 ** 2,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save platform settings.");
      toast.success("Platform settings saved.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save platform settings.");
    } finally {
      setBusy(false);
    }
  }

  const selectedPlan = plans.find((plan) => plan.id === form.defaultPlan);
  const registrationBlocked = !selectedPlan?.isActive || !selectedPlan?.assignable || !selectedPlan?.registrationOpen;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Settings2 size={16} /></span>
        <div>
          <h2 className="text-[13.5px] font-semibold text-ink">Platform configuration</h2>
          <p className="mt-0.5 text-[10.5px] text-ink-muted">Public identity, registration, and global upload ceilings.</p>
        </div>
      </div>
      <form onSubmit={save} className="space-y-5 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Platform name" htmlFor="platform-name"><Input id="platform-name" value={form.platformName} onChange={(event) => set("platformName", event.target.value)} maxLength={80} required /></Field>
          <Field label="Support email" htmlFor="support-email" hint="Optional. Shown where support contact is appropriate."><Input id="support-email" type="email" value={form.supportEmail} onChange={(event) => set("supportEmail", event.target.value)} maxLength={254} placeholder="support@example.com" /></Field>
          <Field label="Platform tagline" htmlFor="platform-tagline" className="sm:col-span-2"><Input id="platform-tagline" value={form.platformTagline} onChange={(event) => set("platformTagline", event.target.value)} maxLength={160} /></Field>
          <Field label="Default plan for new members" htmlFor="default-plan" hint="New registrations receive Free. Paid plans are never auto-assigned."><Select id="default-plan" value="free" disabled><option value="free">Free</option></Select></Field>
          <Field label="Global image upload ceiling" htmlFor="global-image" hint="A hard ceiling across every plan. Plan limits can be lower."><Input id="global-image" type="number" min={0} max={20} step={0.5} value={form.maxImageMb} onChange={(event) => set("maxImageMb", Number(event.target.value))} /></Field>
        </div>

        <div className="grid gap-2 rounded-lg border border-line bg-canvas/40 p-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2.5 text-[11.5px] text-ink-soft"><span>Registration open</span><Switch checked={form.registrationOpen} onCheckedChange={(value) => set("registrationOpen", value)} aria-label="Registration open" /></label>
          <label className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2.5 text-[11.5px] text-ink-soft"><span>Maintenance mode</span><Switch checked={form.maintenanceMode} onCheckedChange={(value) => set("maintenanceMode", value)} aria-label="Maintenance mode" /></label>
        </div>

        {form.registrationOpen && registrationBlocked ? <p className="rounded-md border border-warning/20 bg-warning-soft px-3 py-2 text-[10.5px] leading-4 text-warning">The selected default plan is inactive, unassignable, or has registration disabled. Registration will remain blocked until that changes.</p> : null}
        {form.maintenanceMode ? <p className="rounded-md border border-warning/20 bg-warning-soft px-3 py-2 text-[10.5px] leading-4 text-warning">Maintenance mode blocks new registrations. Existing members keep access to their data.</p> : null}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[10.5px] text-ink-muted">Changes are audited with the administrator username and timestamp.</p>
          <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving…" : <><Save size={13} /> Save settings</>}</Button>
        </div>
      </form>
    </Card>
  );
}
