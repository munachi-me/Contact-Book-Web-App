"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GitMerge, ShieldQuestion, Undo2, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Contact = {
  id: string; firstName: string; middleName: string | null; lastName: string | null; displayName: string | null;
  jobTitle: string | null; website: string | null; birthday: string | null; companyId: string | null; companyName?: string | null;
  phones: { value: string; label: string }[]; emails: { value: string; label: string }[];
};
type Suggestion = { pairKey: string; score: number; reasons: string[]; contactA: Contact; contactB: Contact };
type MergeEvent = { id: string; primaryContactId: string; secondaryContactId: string; createdAt: Date; undoneAt: Date | null };
type SelectionField = "firstName" | "middleName" | "lastName" | "displayName" | "jobTitle" | "website" | "birthday" | "companyId" | "isFavorite";

function name(contact: Contact) {
  return contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ");
}

function reasonLabel(reason: string) {
  return ({ email: "Same email", phone: "Same phone", name: "Similar name", company: "Same company", birthday: "Same birthday" } as Record<string, string>)[reason] ?? reason;
}

const scalarFields: { key: SelectionField; label: string; get: (contact: Contact) => string }[] = [
  { key: "firstName", label: "First name", get: (contact) => contact.firstName },
  { key: "middleName", label: "Middle name", get: (contact) => contact.middleName || "" },
  { key: "lastName", label: "Last name", get: (contact) => contact.lastName || "" },
  { key: "displayName", label: "Display name", get: (contact) => contact.displayName || "" },
  { key: "jobTitle", label: "Job title", get: (contact) => contact.jobTitle || "" },
  { key: "website", label: "Website", get: (contact) => contact.website || "" },
  { key: "birthday", label: "Birthday", get: (contact) => contact.birthday || "" },
  { key: "companyId", label: "Company", get: (contact) => contact.companyName || (contact.companyId ? "Linked company" : "") },
];

export function DuplicateReview({ suggestions, recentMerges }: { suggestions: Suggestion[]; recentMerges: MergeEvent[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [selected, setSelected] = useState<Suggestion | null>(null);
  const [primary, setPrimary] = useState<"a" | "b">("a");
  const [selections, setSelections] = useState<Partial<Record<SelectionField, "primary" | "secondary">>>({});

  const primaryContact = selected ? (primary === "a" ? selected.contactA : selected.contactB) : null;
  const secondaryContact = selected ? (primary === "a" ? selected.contactB : selected.contactA) : null;
  const mergedPreview = useMemo(() => {
    if (!primaryContact || !secondaryContact) return null;
    return {
      emails: [...new Set([...primaryContact.emails.map((email) => email.value), ...secondaryContact.emails.map((email) => email.value)])],
      phones: [...new Set([...primaryContact.phones.map((phone) => phone.value), ...secondaryContact.phones.map((phone) => phone.value)])],
    };
  }, [primaryContact, secondaryContact]);

  function openMerge(suggestion: Suggestion) {
    setSelected(suggestion);
    setPrimary("a");
    setSelections({});
  }

  async function ignore(suggestion: Suggestion) {
    setBusy(suggestion.pairKey);
    try {
      const response = await fetch("/api/contacts/duplicates/ignore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactAId: suggestion.contactA.id, contactBId: suggestion.contactB.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not ignore this suggestion.");
      toast.success("Suggestion ignored.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not ignore this suggestion.");
    } finally {
      setBusy("");
    }
  }

  async function merge() {
    if (!selected) return;
    setBusy(selected.pairKey);
    try {
      const response = await fetch("/api/contacts/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ primaryId: primaryContact!.id, secondaryId: secondaryContact!.id, selections }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not merge these contacts.");
      toast.success("Contacts merged. Undo is available for seven days.");
      setSelected(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not merge these contacts.");
    } finally {
      setBusy("");
    }
  }

  async function undo(merge: MergeEvent) {
    if (!window.confirm("Undo this merge? Changes made after the merge to the surviving contact will be replaced by the original records.")) return;
    setBusy(merge.id);
    try {
      const response = await fetch(`/api/contacts/merge/${merge.id}/undo`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not undo this merge.");
      toast.success("Merge undone.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not undo this merge.");
    } finally {
      setBusy("");
    }
  }

  if (!suggestions.length) {
    return (
      <div className="space-y-4">
        <EmptyState icon={ShieldQuestion} title="No duplicate suggestions" description="Your contact book has no likely duplicates based on matching emails, phones, names, and companies." action={<Button asChild size="sm"><Link href="/contacts">Back to contacts</Link></Button>} />
        {recentMerges.length ? <RecentMerges merges={recentMerges} onUndo={undo} busy={busy} /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface-2/50 px-3.5 py-2.5 text-[11px] text-ink-muted">
        <GitMerge size={14} className="text-brand-ink" />
        {suggestions.length} possible duplicate pair{suggestions.length === 1 ? "" : "s"}. Similar names alone are never flagged.
      </div>

      {suggestions.map((suggestion) => (
        <Card key={suggestion.pairKey} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={suggestion.score >= 80 ? "danger" : "warning"}>{suggestion.score}% match</Badge>
              {suggestion.reasons.map((reason) => <Badge key={reason} variant="outline">{reasonLabel(reason)}</Badge>)}
            </div>
            <div className="flex gap-1.5">
              <Button type="button" size="sm" variant="ghost" onClick={() => ignore(suggestion)} disabled={busy === suggestion.pairKey}><X size={13} /> Keep both</Button>
              <Button type="button" size="sm" onClick={() => openMerge(suggestion)} disabled={busy === suggestion.pairKey}><GitMerge size={13} /> Review & merge</Button>
            </div>
          </div>
          <div className="grid gap-px bg-line md:grid-cols-2">
            {[suggestion.contactA, suggestion.contactB].map((contact) => (
              <div key={contact.id} className="bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/contacts/${contact.id}`} className="block truncate text-[13px] font-medium text-ink hover:text-brand-ink">{name(contact)}</Link>
                    <p className="truncate text-[10.5px] text-ink-muted">{contact.jobTitle || "No job title"}</p>
                  </div>
                  <UsersRound size={14} className="text-ink-muted" />
                </div>
                <dl className="mt-3 space-y-1.5 text-[11px]">
                  <div><dt className="text-ink-muted">Email</dt><dd className="truncate text-ink-soft">{contact.emails[0]?.value || "—"}</dd></div>
                  <div><dt className="text-ink-muted">Phone</dt><dd className="truncate text-ink-soft">{contact.phones[0]?.value || "—"}</dd></div>
                  <div><dt className="text-ink-muted">Birthday</dt><dd className="text-ink-soft">{contact.birthday || "—"}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        </Card>
      ))}

      {recentMerges.length ? <RecentMerges merges={recentMerges} onUndo={undo} busy={busy} /> : null}

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>Merge contacts</DialogTitle>
            <DialogDescription>Choose the surviving contact and which value to keep for each field. Emails, phones, addresses, labels, groups, notes, timeline entries, reminders, and shares are combined.</DialogDescription>
          </DialogHeader>
          <DialogBody className="max-h-[65vh] space-y-4 overflow-y-auto">
            <div className="grid gap-2 sm:grid-cols-2">
              {[selected?.contactA, selected?.contactB].map((contact, index) => contact ? (
                <button key={contact.id} type="button" onClick={() => setPrimary(index === 0 ? "a" : "b")} className={`rounded-md border p-3 text-left transition ${primary === (index === 0 ? "a" : "b") ? "border-brand/40 bg-brand-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                  <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">{primary === (index === 0 ? "a" : "b") ? "Surviving contact" : "Merged into the other"}</span>
                  <span className="mt-1 block text-[12.5px] font-medium text-ink">{name(contact)}</span>
                  <span className="mt-0.5 block truncate text-[10.5px] text-ink-muted">{contact.emails[0]?.value || contact.phones[0]?.value || "No contact details"}</span>
                </button>
              ) : null)}
            </div>

            <div className="space-y-2">
              {primaryContact && secondaryContact ? scalarFields.map((field) => {
                const left = field.get(primaryContact!);
                const right = field.get(secondaryContact!);
                if (!left && !right) return null;
                const chosen = selections[field.key] ?? "primary";
                return (
                  <div key={field.key} className="grid gap-2 rounded-md border border-line p-2.5 sm:grid-cols-[120px_1fr_1fr] sm:items-center">
                    <span className="text-[11px] font-medium text-ink-muted">{field.label}</span>
                    {(["primary", "secondary"] as const).map((side) => {
                      const value = side === "primary" ? left : right;
                      return (
                        <label key={side} className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11px] ${chosen === side ? "border-brand/40 bg-brand-soft text-ink" : "border-line text-ink-soft"}`}>
                          <input type="radio" name={`field-${field.key}`} checked={chosen === side} onChange={() => setSelections((previous) => ({ ...previous, [field.key]: side }))} className="size-3.5 accent-[var(--brand-ink)]" />
                          <span className="truncate">{value || "—"}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              }) : null}
            </div>

            {mergedPreview ? (
              <div className="rounded-md border border-line bg-surface-2/50 p-3 text-[11px] text-ink-muted">
                <p className="font-medium text-ink">Combined contact details</p>
                <p className="mt-1">Emails: {mergedPreview.emails.join(", ") || "—"}</p>
                <p className="mt-0.5">Phones: {mergedPreview.phones.join(", ") || "—"}</p>
              </div>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="button" size="sm" onClick={merge} disabled={!selected || busy === selected.pairKey}><GitMerge size={13} /> {busy === selected?.pairKey ? "Merging…" : "Merge contacts"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RecentMerges({ merges, onUndo, busy }: { merges: MergeEvent[]; onUndo: (merge: MergeEvent) => void; busy: string }) {
  const active = merges.filter((merge) => !merge.undoneAt).slice(0, 5);
  if (!active.length) return null;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div><h2 className="text-[12.5px] font-semibold text-ink">Recent merges</h2><p className="mt-0.5 text-[10.5px] text-ink-muted">Undo restores both original contact records for seven days.</p></div>
      </div>
      <div className="mt-3 divide-y divide-line">
        {active.map((merge) => (
          <div key={merge.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="flex-1 text-[11px] text-ink-muted">Merged {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(merge.createdAt))}</span>
            <Button type="button" size="xs" variant="ghost" onClick={() => onUndo(merge)} disabled={busy === merge.id}><Undo2 size={12} /> Undo</Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
