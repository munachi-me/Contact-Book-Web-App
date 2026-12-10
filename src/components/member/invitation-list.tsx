"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Check, Clock3, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export type InvitationRow = { id: string; ownerId: string; ownerName?: string | null; recipientEmail: string; resourceType: "contact" | "group"; resourceId: string; resourceName: string; permission: "viewer" | "editor"; status: string; createdAt: Date };

export function InvitationList({ incoming, outgoing }: { incoming: InvitationRow[]; outgoing: InvitationRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function update(id: string, action: "accept" | "decline" | "cancel") {
    setBusyId(id);
    try {
      const response = action === "cancel"
        ? await fetch(`/api/sharing/invitations/${id}`, { method: "DELETE" })
        : await fetch(`/api/sharing/invitations/${id}/respond`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update invitation.");
      toast.success(action === "accept" ? "Invitation accepted." : action === "decline" ? "Invitation declined." : "Invitation cancelled.");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update invitation."); }
    finally { setBusyId(""); }
  }
  return <div className="space-y-7">
    <section><div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Waiting for you</h2><p className="mt-1 text-xs text-[var(--muted)]">An invitation is not active until you accept it.</p></div><Badge variant="blue">{incoming.length} pending</Badge></div>
      {incoming.length ? <div className="space-y-2">{incoming.map((item) => <Card key={item.id} className="flex flex-wrap items-center gap-4 p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><ArrowLeftRight size={18} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.resourceName}</p><p className="mt-1 text-[11px] text-[var(--muted)]">Shared by {item.ownerName || "a Contact Book member"} · {item.resourceType} · {item.permission}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.createdAt))}</p></div><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => update(item.id, "decline")} disabled={busyId === item.id}><X size={14} /> Decline</Button><Button size="sm" onClick={() => update(item.id, "accept")} disabled={busyId === item.id}>{busyId === item.id ? "Saving…" : <><Check size={14} /> Accept</>}</Button></div></Card>)}</div> : <EmptyState icon={ArrowLeftRight} title="No pending invitations" description="When someone shares a contact or group with your email, it will appear here." />}
    </section>
    <section><div className="mb-3"><h2 className="text-sm font-semibold">Invitations you sent</h2><p className="mt-1 text-xs text-[var(--muted)]">They appear in the recipient&apos;s account without sending email.</p></div>
      {outgoing.length ? <div className="space-y-2">{outgoing.map((item) => <Card key={item.id} className="flex flex-wrap items-center gap-4 p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><Clock3 size={17} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.resourceName}</p><p className="mt-1 text-[11px] text-[var(--muted)]">To {item.recipientEmail} · {item.resourceType} · {item.permission}</p></div><Badge variant="amber">Pending</Badge><Button size="sm" variant="ghost" onClick={() => update(item.id, "cancel")} disabled={busyId === item.id}>Cancel</Button></Card>)}</div> : <p className="rounded-2xl border border-dashed border-[var(--border)] px-5 py-6 text-center text-xs text-[var(--muted)]">No pending invitations sent.</p>}
    </section>
  </div>;
}
