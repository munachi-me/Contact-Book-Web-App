"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

type Relationship = { id: string; resourceId: string; resourceName: string; memberName: string; memberEmail: string; permission: "viewer" | "editor"; type: "contact" | "group" };

export function SharedRelationshipList({ relationships, direction }: { relationships: Relationship[]; direction: "incoming" | "outgoing" }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  async function change(item: Relationship, action: "permission" | "revoke", permission?: "viewer" | "editor") {
    if (action === "revoke" && !window.confirm(`Revoke access to ${item.resourceName}?`)) return;
    setBusy(item.id);
    try {
      const path = `/api/sharing/${item.type === "contact" ? "contacts" : "groups"}/${item.id}`;
      const response = action === "permission"
        ? await fetch(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ permission }) })
        : await fetch(path, { method: "DELETE" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update sharing.");
      toast.success(action === "revoke" ? "Access revoked." : "Permission updated."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update sharing."); }
    finally { setBusy(""); }
  }
  if (!relationships.length) return <EmptyState icon={Share2} title={direction === "incoming" ? "Nothing shared with you yet" : "Nothing shared by you yet"} description={direction === "incoming" ? "Contacts and groups shared with you will appear here." : "Share a contact or group and decide whether someone can view or edit it."} />;
  return <div className="space-y-2">{relationships.map((item) => <Card key={item.id} className="flex flex-wrap items-center gap-3 p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Share2 size={17} /></span><div className="min-w-0 flex-1"><Link href={item.type === "contact" ? `/contacts/${item.resourceId}` : `/groups/${item.resourceId}`} className="block truncate text-sm font-semibold hover:text-[var(--accent)]">{item.resourceName}</Link><p className="mt-1 truncate text-[11px] text-[var(--muted)]">{direction === "incoming" ? `Shared by ${item.memberName} · ${item.memberEmail}` : `Shared with ${item.memberName} · ${item.memberEmail}`}</p></div>{direction === "outgoing" ? <><select aria-label={`Permission for ${item.resourceName}`} value={item.permission} onChange={(event) => change(item, "permission", event.target.value as "viewer" | "editor")} disabled={busy === item.id} className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"><option value="viewer">Viewer</option><option value="editor">Editor</option></select><Button type="button" variant="ghost" size="icon" aria-label="Revoke access" title="Revoke access" onClick={() => change(item, "revoke")} disabled={busy === item.id}><Trash2 size={16} /></Button></> : <Badge variant={item.permission === "editor" ? "amber" : "blue"}>{item.permission}</Badge>}</Card>)}</div>;
}
