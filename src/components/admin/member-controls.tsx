"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Member = { id: string; name: string; email: string; status: "active" | "suspended" };

export function MemberControls({ member }: { member: Member }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function setStatus(status: "active" | "suspended") {
    const label = status === "active" ? "reactivate" : "suspend";
    const explanation = status === "suspended"
      ? "Their Contact Book access will be blocked, but their Neon Managed Auth session will remain active."
      : "They will be able to access Contact Book again.";
    if (!window.confirm(`${label === "suspend" ? "Suspend" : "Reactivate"} ${member.name}? ${explanation}`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/members/${member.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update account status.");
      toast.success(status === "active" ? "Member reactivated." : "Member suspended."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update account status."); }
    finally { setBusy(false); }
  }

  async function deleteMember() {
    if (!window.confirm(`Delete ${member.name}'s Contact Book profile and all of their contacts, groups, companies, notes, and sharing data? Their separate Neon Auth identity will remain and must be removed from Neon if desired.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/members/${member.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: "DELETE" }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete member.");
      toast.success("Contact Book profile and owned data deleted. Neon identity retained."); router.replace("/admin/members"); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete member."); }
    finally { setBusy(false); }
  }

  return <Card className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-xs font-semibold">Account status</p><p className="mt-1 max-w-xl text-[11px] text-[var(--muted)]">Suspension blocks Contact Book access. Neon Managed Auth identity and sessions are managed separately.</p></div><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => setStatus(member.status === "active" ? "suspended" : "active")} disabled={busy}>{member.status === "active" ? <><ShieldAlert size={14} /> Suspend</> : <><ShieldCheck size={14} /> Reactivate</>}</Button><Button type="button" size="sm" variant="destructive" onClick={deleteMember} disabled={busy}><Trash2 size={14} /> Delete profile & data</Button></div></Card>;
}
