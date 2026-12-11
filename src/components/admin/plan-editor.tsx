"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, RotateCcw, Save, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  FEATURE_LABELS,
  PLAN_FEATURES,
  type PlanDefinition,
  type PlanFeature,
} from "@/lib/subscriptions/plans";
import type { PlanAnalytics } from "@/lib/subscriptions/usage";

type EditablePlan = {
  name: string;
  tagline: string;
  description: string;
  displayLabel: string;
  badgeLabel: string;
  displayOrder: number;
  isActive: boolean;
  isPublic: boolean;
  assignable: boolean;
  comingSoon: boolean;
  registrationOpen: boolean;
  priceDisplay: string;
  priceLabel: string;
  priceNote: string;
  billingInterval: "month" | null;
  storageLimitGb: number;
  maxImageUploadMb: number;
  maxProfilePictures: number;
  limits: PlanDefinition["limits"];
  features: PlanDefinition["features"];
};

function toEditable(plan: PlanDefinition): EditablePlan {
  return {
    name: plan.name,
    tagline: plan.tagline,
    description: plan.description,
    displayLabel: plan.displayLabel,
    badgeLabel: plan.badgeLabel ?? "",
    displayOrder: plan.displayOrder,
    isActive: plan.isActive,
    isPublic: plan.isPublic,
    assignable: plan.assignable,
    comingSoon: plan.comingSoon,
    registrationOpen: plan.registrationOpen,
    priceDisplay: plan.priceDisplay,
    priceLabel: plan.priceLabel ?? "",
    priceNote: plan.priceNote,
    billingInterval: plan.billingInterval,
    storageLimitGb: plan.storageLimitBytes ? Math.round(plan.storageLimitBytes / 1024 ** 3) : 0,
    maxImageUploadMb: Math.round(plan.limits.imageUploadBytes / 1024 ** 2),
    maxProfilePictures: plan.limits.profilePictures,
    limits: { ...plan.limits },
    features: { ...plan.features },
  };
}

export function PlanEditor({ plan, analytics }: { plan: PlanDefinition; analytics: PlanAnalytics }) {
  const router = useRouter();
  const initial = useMemo(() => toEditable(plan), [plan]);
  const [form, setForm] = useState<EditablePlan>(initial);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof EditablePlan>(key: K, value: EditablePlan[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setLimit<K extends keyof EditablePlan["limits"]>(key: K, value: number) {
    setForm((current) => ({ ...current, limits: { ...current.limits, [key]: value } }));
  }

  function setFeature(key: PlanFeature, value: boolean) {
    setForm((current) => ({ ...current, features: { ...current.features, [key]: value } }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const body = {
        name: form.name,
        tagline: form.tagline,
        description: form.description,
        displayLabel: form.displayLabel,
        badgeLabel: form.badgeLabel || null,
        displayOrder: form.displayOrder,
        isActive: form.isActive,
        isPublic: form.isPublic,
        assignable: form.assignable,
        comingSoon: form.comingSoon,
        registrationOpen: form.registrationOpen,
        priceDisplay: form.priceDisplay,
        priceLabel: form.priceLabel || null,
        priceNote: form.priceNote,
        billingInterval: form.billingInterval,
        storageLimitBytes: form.storageLimitGb > 0 ? form.storageLimitGb * 1024 ** 3 : null,
        maxImageUploadBytes: form.maxImageUploadMb * 1024 ** 2,
        maxProfilePictures: form.maxProfilePictures,
        limits: {
          ...form.limits,
          imageUploadBytes: form.maxImageUploadMb * 1024 ** 2,
          profilePictures: form.maxProfilePictures,
        },
        features: form.features,
      };
      const response = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save plan configuration.");
      toast.success(`${form.name} plan saved. Limits apply immediately.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save plan configuration.");
    } finally {
      setBusy(false);
    }
  }

  const limitFields: { key: keyof EditablePlan["limits"]; label: string; hint?: string }[] = [
    { key: "contacts", label: "Maximum contacts" },
    { key: "groups", label: "Maximum groups" },
    { key: "companies", label: "Maximum companies" },
    { key: "activeSharingRelationships", label: "Active sharing relationships" },
    { key: "pendingInvitations", label: "Pending invitations" },
    { key: "csvImportsPerMonth", label: "CSV imports / month" },
    { key: "vcardImportsPerMonth", label: "vCard imports / month" },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><Users size={16} /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14px] font-semibold text-ink">{plan.name}</h2>
              <Badge variant={plan.comingSoon ? "warning" : plan.isActive ? "success" : "neutral"}>
                {plan.comingSoon ? "Coming soon" : plan.isActive ? "Active" : "Inactive"}
              </Badge>
              {!plan.isPublic ? <Badge variant="neutral">Private</Badge> : null}
            </div>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {analytics.members} member{analytics.members === 1 ? "" : "s"} · {analytics.activeMembers} active · {analytics.contacts.toLocaleString("en-US")} contacts
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <Badge variant={analytics.nearLimit ? "warning" : "neutral"}>{analytics.nearLimit} near limit</Badge>
          <Badge variant={analytics.atLimit ? "danger" : "neutral"}>{analytics.atLimit} at limit</Badge>
          <Badge variant={analytics.exceeding ? "danger" : "neutral"}>{analytics.exceeding} exceeding</Badge>
        </div>
      </div>

      <form onSubmit={save} className="space-y-6 p-4 sm:p-5">
        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">General information</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Plan name" htmlFor={`${plan.id}-name`}><Input id={`${plan.id}-name`} value={form.name} onChange={(event) => set("name", event.target.value)} required maxLength={80} /></Field>
            <Field label="Display label" htmlFor={`${plan.id}-display-label`}><Input id={`${plan.id}-display-label`} value={form.displayLabel} onChange={(event) => set("displayLabel", event.target.value)} maxLength={80} /></Field>
            <Field label="Badge label" htmlFor={`${plan.id}-badge`}><Input id={`${plan.id}-badge`} value={form.badgeLabel} onChange={(event) => set("badgeLabel", event.target.value)} maxLength={40} placeholder="Optional" /></Field>
            <Field label="Display order" htmlFor={`${plan.id}-order`}><Input id={`${plan.id}-order`} type="number" min={0} max={999} value={form.displayOrder} onChange={(event) => set("displayOrder", Number(event.target.value))} /></Field>
            <Field label="Tagline" htmlFor={`${plan.id}-tagline`} className="sm:col-span-2"><Input id={`${plan.id}-tagline`} value={form.tagline} onChange={(event) => set("tagline", event.target.value)} maxLength={160} /></Field>
            <Field label="Price display" htmlFor={`${plan.id}-price`}><Input id={`${plan.id}-price`} value={form.priceDisplay} onChange={(event) => set("priceDisplay", event.target.value)} maxLength={80} /></Field>
            <Field label="Billing interval" htmlFor={`${plan.id}-interval`}><Select id={`${plan.id}-interval`} value={form.billingInterval ?? ""} onChange={(event) => set("billingInterval", event.target.value === "month" ? "month" : null)}><option value="">None</option><option value="month">Monthly</option></Select></Field>
            <Field label="Price label" htmlFor={`${plan.id}-price-label`}><Input id={`${plan.id}-price-label`} value={form.priceLabel} onChange={(event) => set("priceLabel", event.target.value)} maxLength={80} placeholder="Optional" /></Field>
            <Field label="Price note" htmlFor={`${plan.id}-price-note`} className="sm:col-span-2"><Input id={`${plan.id}-price-note`} value={form.priceNote} onChange={(event) => set("priceNote", event.target.value)} maxLength={240} /></Field>
            <Field label="Description" htmlFor={`${plan.id}-description`} className="sm:col-span-2 xl:col-span-4"><Textarea id={`${plan.id}-description`} className="min-h-16" value={form.description} onChange={(event) => set("description", event.target.value)} maxLength={1000} /></Field>
          </div>
          <div className="mt-4 grid gap-2 rounded-lg border border-line bg-canvas/40 p-3 sm:grid-cols-2 xl:grid-cols-5">
            <Toggle label="Active" checked={form.isActive} onChange={(value) => set("isActive", value)} />
            <Toggle label="Publicly visible" checked={form.isPublic} onChange={(value) => set("isPublic", value)} />
            <Toggle label="Assignable" checked={form.assignable} onChange={(value) => set("assignable", value)} />
            <Toggle label="Coming soon" checked={form.comingSoon} onChange={(value) => set("comingSoon", value)} />
            <Toggle label="Registration open" checked={form.registrationOpen} onChange={(value) => set("registrationOpen", value)} />
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Contact limits</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {limitFields.map((field) => (
              <Field key={field.key} label={field.label} htmlFor={`${plan.id}-${field.key}`} hint={field.hint}>
                <Input id={`${plan.id}-${field.key}`} type="number" min={0} max={1_000_000_000} value={form.limits[field.key]} onChange={(event) => setLimit(field.key, Number(event.target.value))} required />
              </Field>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Storage and media</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Image upload limit" htmlFor={`${plan.id}-image-mb`} hint="Applied per uploaded image."><Input id={`${plan.id}-image-mb`} type="number" min={0} max={20} step={0.5} value={form.maxImageUploadMb} onChange={(event) => set("maxImageUploadMb", Number(event.target.value))} /></Field>
            <Field label="Member profile photos" htmlFor={`${plan.id}-profile-count`} hint="Replacements are allowed within the count."><Input id={`${plan.id}-profile-count`} type="number" min={0} max={100} value={form.maxProfilePictures} onChange={(event) => set("maxProfilePictures", Number(event.target.value))} /></Field>
            <Field label="Storage allowance" htmlFor={`${plan.id}-storage`} hint="0 means no separate storage quota."><Input id={`${plan.id}-storage`} type="number" min={0} max={1024} value={form.storageLimitGb} onChange={(event) => set("storageLimitGb", Number(event.target.value))} /></Field>
            <div className="rounded-lg border border-line bg-canvas/40 p-3 text-[11px] leading-5 text-ink-muted">
              {form.limits.imageUploadBytes === 0 ? "Images are disabled by a zero byte limit." : `${form.maxImageUploadMb} MB per image, ${form.maxProfilePictures} profile photo${form.maxProfilePictures === 1 ? "" : "s"}.`}
            </div>
          </div>
          <div className="mt-3 grid gap-2 rounded-lg border border-line bg-canvas/40 p-3 sm:grid-cols-2 xl:grid-cols-4">
            <Toggle label="Contact photos" checked={form.features.contactPhotos} onChange={(value) => setFeature("contactPhotos", value)} />
            <Toggle label="Member profile photo" checked={form.features.memberProfilePhoto} onChange={(value) => setFeature("memberProfilePhoto", value)} />
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Features</h3>
          <div className="grid gap-2 rounded-lg border border-line bg-canvas/40 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {PLAN_FEATURES.map((feature) => (
              <Toggle key={feature} label={FEATURE_LABELS[feature]} checked={form.features[feature]} onChange={(value) => setFeature(feature, value)} />
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="max-w-xl text-[10.5px] leading-4 text-ink-muted">Changes apply immediately to every member on this plan. Reducing a limit below current usage preserves existing records and blocks new creations until usage returns below the limit.</p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setForm(initial)} disabled={busy}><RotateCcw size={13} /> Reset</Button>
            <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving…" : <><Save size={13} /> Save plan</>}</Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-2.5 py-2 text-[11.5px] text-ink-soft">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

export function PlanSummary({ plan }: { plan: PlanDefinition }) {
  return (
    <div className="flex items-center gap-2 text-[10.5px] text-ink-muted">
      {plan.comingSoon ? <Clock3 size={11} /> : <Check size={11} className="text-success" />}
      {plan.priceDisplay}
    </div>
  );
}
