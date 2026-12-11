"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContactRound, Share2, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";

type Relationship = { id: string; resourceId: string; resourceName: string; memberName: string; memberEmail: string; permission: "viewer" | "editor"; type: "contact" | "group"; expiresAt?: Date | null };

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
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update sharing.");
      toast.success(action === "revoke" ? "Access revoked." : "Permission updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update sharing.");
    } finally {
      setBusy("");
    }
  }
  if (!relationships.length) {
    return (
      <EmptyState
        icon={Share2}
        title={direction === "incoming" ? "Nothing shared with you yet" : "Nothing shared by you yet"}
        description={direction === "incoming" ? "Contacts and groups shared with you will appear here." : "Share a contact or group and decide whether someone can view or edit it."}
      />
    );
  }
  return (
    <Card className="overflow-hidden">
      <div className="divide-y divide-line">
        {relationships.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink">
              {item.type === "contact" ? <ContactRound size={14} /> : <UsersRound size={14} />}
            </span>
            <div className="min-w-0 flex-1">
              <Link href={item.type === "contact" ? `/contacts/${item.resourceId}` : `/groups/${item.resourceId}`} className="block truncate text-[12.5px] font-medium text-ink hover:text-brand-ink">{item.resourceName}</Link>
              <p className="mt-0.5 truncate text-[10.5px] text-ink-muted">{direction === "incoming" ? `Shared by ${item.memberName} · ${item.memberEmail}` : `Shared with ${item.memberName} · ${item.memberEmail}`}{item.expiresAt ? ` · expires ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.expiresAt))}` : ""}</p>
            </div>
            <Badge variant="outline">{item.type}</Badge>
            {direction === "outgoing" ? (
              <>
                <Select aria-label={`Permission for ${item.resourceName}`} value={item.permission} onChange={(event) => change(item, "permission", event.target.value as "viewer" | "editor")} disabled={busy === item.id} className="h-8 w-auto text-[11.5px]">
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </Select>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Revoke access" title="Revoke access" onClick={() => change(item, "revoke")} disabled={busy === item.id}><Trash2 size={14} /></Button>
              </>
            ) : (
              <Badge variant={item.permission === "editor" ? "warning" : "brand"}>{item.permission}</Badge>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
