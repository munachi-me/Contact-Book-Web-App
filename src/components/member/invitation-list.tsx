"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Check, Clock3, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export type InvitationRow = { id: string; ownerId: string; ownerName?: string | null; recipientEmail: string; resourceType: "contact" | "group"; resourceId: string; resourceName: string; permission: "viewer" | "editor"; status: string; createdAt: Date; expiresAt: Date | null };

export function InvitationList({ incoming, outgoing }: { incoming: InvitationRow[]; outgoing: InvitationRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function update(id: string, action: "accept" | "decline" | "cancel") {
    setBusyId(id);
    try {
      const response = action === "cancel"
        ? await fetch(`/api/sharing/invitations/${id}`, { method: "DELETE" })
        : await fetch(`/api/sharing/invitations/${id}/respond`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update invitation.");
      toast.success(action === "accept" ? "Invitation accepted." : action === "decline" ? "Invitation declined." : "Invitation cancelled.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update invitation.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Waiting for you</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">An invitation is not active until you accept it.</p>
          </div>
          <Badge variant="brand">{incoming.length} pending</Badge>
        </div>
        {incoming.length ? (
          <div className="space-y-2">
            {incoming.map((item) => (
              <Card key={item.id} className="flex flex-wrap items-center gap-3 p-3.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink"><ArrowLeftRight size={15} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">{item.resourceName}</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-muted">Shared by {item.ownerName || "a Contact Book member"} · {item.resourceType} · {item.permission}</p>
                  <p className="mt-0.5 text-[10px] text-ink-muted">Received {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.createdAt))}{item.expiresAt ? ` · expires ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.expiresAt))}` : ""}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => update(item.id, "decline")} disabled={busyId === item.id}><X size={13} /> Decline</Button>
                  <Button size="sm" onClick={() => update(item.id, "accept")} disabled={busyId === item.id}>{busyId === item.id ? "Saving…" : <><Check size={13} /> Accept</>}</Button>
                </div>
              </Card>
            ))}
          </div>
        ) : <EmptyState icon={ArrowLeftRight} title="No pending invitations" description="When someone shares a contact or group with your email, it will appear here." />}
      </section>

      <section>
        <div className="mb-2.5">
          <h2 className="text-[13px] font-semibold text-ink">Invitations you sent</h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">They appear in the recipient&apos;s account without sending email.</p>
        </div>
        {outgoing.length ? (
          <Card className="overflow-hidden">
            <div className="divide-y divide-line">
              {outgoing.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Clock3 size={14} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink">{item.resourceName}</p>
                    <p className="mt-0.5 text-[10.5px] text-ink-muted">To {item.recipientEmail} · {item.resourceType} · {item.permission}{item.expiresAt ? ` · expires ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.expiresAt))}` : ""}</p>
                  </div>
                  <Badge variant="warning">Pending</Badge>
                  <Button size="sm" variant="ghost" onClick={() => update(item.id, "cancel")} disabled={busyId === item.id}>Cancel</Button>
                </div>
              ))}
            </div>
          </Card>
        ) : <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[11px] text-ink-muted">No pending invitations sent.</p>}
      </section>
    </div>
  );
}
