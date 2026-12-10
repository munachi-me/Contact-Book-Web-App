"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Permission = "viewer" | "editor";
type ShareRow = { id: string; contactName?: string | null; groupName?: string; ownerId: string; ownerName: string; ownerEmail: string; recipientId: string; recipientName: string; recipientEmail: string; permission: Permission; createdAt: string };
type InvitationRow = { id: string; ownerId: string; ownerEmail: string; recipientEmail: string; resourceType: "contact" | "group"; resourceId: string; permission: Permission; status: "pending" | "accepted" | "declined" | "cancelled"; createdAt: string };
type Data = { contacts: ShareRow[]; groups: ShareRow[]; invitations: InvitationRow[]; totals: { contacts: number; groups: number; invitations: number }; page: number; pageSize: number };
type Tab = "contacts" | "groups" | "invitations";

export function SharingManager() {
  const [tab, setTab] = useState<Tab>("contacts");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const load = useCallback(async (targetPage: number) => {
    try {
      const response = await fetch(`/api/admin/sharing?page=${targetPage}&pageSize=25`, { cache: "no-store" });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not load sharing records.");
      setData(result); setPage(targetPage);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load sharing records."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(1); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function mutate(kind: "contacts" | "groups" | "invitations", id: string, method: "PATCH" | "DELETE", body?: Record<string, unknown>, confirmMessage?: string) {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setBusyId(id);
    try {
      const path = kind === "contacts" ? `/api/admin/sharing/contacts/${id}` : kind === "groups" ? `/api/admin/sharing/groups/${id}` : `/api/admin/sharing/invitations/${id}`;
      const response = await fetch(path, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not update sharing record.");
      toast.success(kind === "invitations" ? "Invitation updated." : method === "DELETE" ? "Share revoked." : "Share permission updated."); setLoading(true); await load(page);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update sharing record."); }
    finally { setBusyId(""); }
  }
  const total = data?.totals[tab] ?? 0; const totalPages = Math.max(1, Math.ceil(total / (data?.pageSize ?? 25)));
  const tabs: { id: Tab; label: string }[] = [{ id: "contacts", label: "Contact shares" }, { id: "groups", label: "Group shares" }, { id: "invitations", label: "Invitations" }];
  return <div><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">{tabs.map((item) => <button type="button" key={item.id} onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === item.id ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)] hover:text-[var(--text)]"}`}>{item.label} {data ? `(${data.totals[item.id]})` : ""}</button>)}</div><Button type="button" size="sm" variant="secondary" onClick={() => { setLoading(true); void load(page); }} disabled={loading}><RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh</Button></div>
    <Card className="overflow-hidden">{loading && !data ? <div className="p-10 text-center text-xs text-[var(--muted)]">Loading sharing records…</div> : tab === "contacts" || tab === "groups" ? <div className="table-scroll"><table className="w-full text-left"><thead><tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase text-[var(--muted)]"><th className="px-4 py-3">Resource</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Permission</th><th className="px-4 py-3">Since</th><th className="px-4 py-3" /></tr></thead><tbody className="divide-y divide-[var(--border)]">{(tab === "contacts" ? data?.contacts : data?.groups)?.map((row) => <tr key={row.id} className="hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><span className="text-xs font-semibold">{row.contactName || row.groupName || "Contact"}</span><p className="mt-1 break-all text-[10px] text-[var(--muted)]">{tab === "contacts" ? "Contact" : "Group"} · {row.id}</p></td><td className="px-4 py-3"><p className="text-xs font-medium">{row.ownerName}</p><p className="text-[10px] text-[var(--muted)]">{row.ownerEmail}</p></td><td className="px-4 py-3"><p className="text-xs font-medium">{row.recipientName}</p><p className="text-[10px] text-[var(--muted)]">{row.recipientEmail}</p></td><td className="px-4 py-3"><select aria-label="Share permission" value={row.permission} onChange={(event) => mutate(tab, row.id, "PATCH", { permission: event.target.value })} disabled={busyId === row.id} className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"><option value="viewer">Viewer</option><option value="editor">Editor</option></select></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(row.createdAt))}</td><td className="px-4 py-3 text-right"><Button type="button" size="sm" variant="destructive" onClick={() => mutate(tab, row.id, "DELETE", undefined, `Revoke this ${tab === "contacts" ? "contact" : "group"} share? The recipient will lose access immediately.`)} disabled={busyId === row.id}><XCircle size={13} /> Revoke</Button></td></tr>)}{!(tab === "contacts" ? data?.contacts : data?.groups)?.length ? <tr><td colSpan={6} className="p-10 text-center text-sm text-[var(--muted)]">No {tab === "contacts" ? "contact shares" : "group shares"} recorded.</td></tr> : null}</tbody></table></div> : <div className="divide-y divide-[var(--border)]">{data?.invitations.map((invitation) => <div key={invitation.id} className="flex flex-wrap items-center gap-3 px-4 py-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><ShieldCheck size={16} /></span><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{invitation.resourceType === "contact" ? "Contact share invitation" : "Group share invitation"}</p><p className="mt-1 break-all text-[10px] text-[var(--muted)]">{invitation.ownerEmail} → {invitation.recipientEmail} · resource {invitation.resourceId}</p><p className="mt-1 text-[10px] text-[var(--muted)]">Created {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(invitation.createdAt))}</p></div><Badge variant={invitation.status === "accepted" ? "green" : invitation.status === "pending" ? "amber" : "neutral"}>{invitation.status}</Badge><select aria-label="Invitation permission" value={invitation.permission} onChange={(event) => mutate("invitations", invitation.id, "PATCH", { permission: event.target.value })} disabled={busyId === invitation.id || invitation.status !== "pending"} className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"><option value="viewer">Viewer</option><option value="editor">Editor</option></select>{invitation.status === "pending" ? <Button type="button" size="sm" variant="destructive" onClick={() => mutate("invitations", invitation.id, "PATCH", { cancel: true }, "Cancel this pending invitation?")} disabled={busyId === invitation.id}><XCircle size={13} /> Cancel</Button> : null}</div>)}{!data?.invitations.length ? <div className="p-10 text-center text-sm text-[var(--muted)]">No invitations recorded.</div> : null}</div>}
    <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]"><span>{total} records · page {page} of {totalPages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => { setLoading(true); void load(page - 1); }}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); void load(page + 1); }}>Next</Button></div></div></Card></div>;
}
