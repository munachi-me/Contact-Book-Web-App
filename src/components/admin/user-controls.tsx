"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type User = { id: string; name: string; email: string; status: "active" | "suspended"; requiresCredentialSetup?: boolean };

export function UserControls({ user }: { user: User }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [setupLink, setSetupLink] = useState<{ url: string; expiresAt: string } | null>(null);

  async function setStatus(status: "active" | "suspended") {
    const label = status === "active" ? "Reactivate" : "Suspend";
    const explanation = status === "suspended"
      ? "Their active user sessions will be revoked immediately and they will be blocked from signing in."
      : "They will be able to sign in and access Contact Book again.";
    if (!window.confirm(`${label} ${user.name}? ${explanation}`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update account status.");
      toast.success(status === "active" ? "User reactivated." : "User suspended and sessions revoked."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update account status."); }
    finally { setBusy(false); }
  }

  async function issueSetupLink() {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/reset-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not issue a setup link.");
      setSetupLink({ url: data.setupUrl, expiresAt: data.setupExpiresAt });
      toast.success("One-time setup link issued. Previous sessions were revoked.");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not issue a setup link."); }
    finally { setBusy(false); }
  }

  async function copySetupLink() {
    if (!setupLink) return;
    try { await navigator.clipboard.writeText(setupLink.url); toast.success("Setup link copied."); }
    catch { toast.error("Clipboard access is unavailable. Select and copy the link manually."); }
  }

  async function deleteMember() {
    if (!window.confirm(`Delete ${user.name}'s profile, credentials, sessions, and all contacts, groups, companies, notes, and sharing data? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: "DELETE" }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete user.");
      toast.success("User profile, credentials, sessions, and owned data deleted."); router.replace("/admin/users"); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete user."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-3">
    {setupLink ? <Card className="border-warning/25 bg-warning-soft p-4"><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning"><KeyRound size={17} /></span><div><h2 className="text-[13px] font-semibold text-ink">One-time credential setup link</h2><p className="mt-1 text-[11.5px] text-ink-muted">For {user.email} · Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(setupLink.expiresAt))}. Share it through a secure channel.</p></div></div><Button type="button" variant="ghost" size="icon" onClick={() => setSetupLink(null)} aria-label="Dismiss setup link"><X size={16} /></Button></div><div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-warning/20 bg-surface p-2"><code className="min-w-0 flex-1 select-all break-all px-2 py-1 text-[11px]">{setupLink.url}</code><Button size="sm" variant="secondary" onClick={copySetupLink}><Copy size={14} /> Copy</Button></div><p className="mt-2 text-[10px] leading-5 text-ink-muted">The link works once and replaces the previous password. Contact Book never displays an existing password.</p></Card> : null}
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-[11.5px] font-medium">Account access</p><p className="mt-1 max-w-xl text-[11px] text-ink-muted">Suspension blocks sign-in and revokes active sessions. Password resets use a one-time setup link; administrators never see existing passwords.</p>{user.requiresCredentialSetup ? <p className="mt-1 text-[10.5px] font-medium text-warning">Credential setup is still required for this user.</p> : null}</div><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="secondary" onClick={issueSetupLink} disabled={busy}><KeyRound size={14} /> {user.requiresCredentialSetup ? "Issue setup link" : "Reset password"}</Button><Button type="button" size="sm" variant="secondary" onClick={() => setStatus(user.status === "active" ? "suspended" : "active")} disabled={busy}>{user.status === "active" ? <><ShieldAlert size={14} /> Suspend</> : <><ShieldCheck size={14} /> Reactivate</>}</Button><Button type="button" size="sm" variant="destructive" onClick={deleteMember} disabled={busy}><Trash2 size={14} /> Delete user</Button></div></Card>
  </div>;
}
