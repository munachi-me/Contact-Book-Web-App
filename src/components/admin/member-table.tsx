"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, MoreHorizontal, Plus, Search, ShieldAlert, ShieldCheck, Trash2, UserRoundPlus, X, Copy } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FREE_PLAN_LIMITS, type SubscriptionPlanId } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";

type Member = { id: string; name: string; email: string; status: "active" | "suspended"; subscriptionPlan: SubscriptionPlanId; createdAt: Date; lastActiveAt: Date | null; timezone: string; usage: MemberUsage };

export function MemberTable({ members, total, page, pageSize, search = "", status = "", plan = "", usage = "" }: { members: Member[]; total: number; page: number; pageSize: number; search?: string; status?: string; plan?: string; usage?: string }) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busyId, setBusyId] = useState("");
  const [creating, setCreating] = useState(false);
  const [oneTimeCredential, setOneTimeCredential] = useState<{ password: string; email: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: "status" | "delete"; member: Member } | null>(null);

  async function createMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCreating(true);
    try {
      const response = await fetch("/api/admin/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not create member.");
      setOneTimeCredential({ password: data.initialPassword, email: data.member.email });
      setName(""); setEmail(""); setShowCreate(false); toast.success(data.linkedExistingProfile ? "Managed Auth identity linked to the existing profile." : "Managed Auth member account created."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create member."); }
    finally { setCreating(false); }
  }
  async function updateStatus(member: Member) {
    const nextStatus = member.status === "active" ? "suspended" : "active";
    setBusyId(member.id);
    try { const response = await fetch(`/api/admin/members/${member.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update account status."); toast.success(nextStatus === "active" ? "Member reactivated." : "Member suspended."); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not update account."); }
    finally { setBusyId(""); }
  }
  async function deleteMember(member: Member) {
    setBusyId(member.id);
    try { const response = await fetch(`/api/admin/members/${member.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: "DELETE" }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete member."); toast.success("Contact Book profile and owned data deleted. Neon identity retained."); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete member."); }
    finally { setBusyId(""); setConfirmAction(null); }
  }
  async function copyCredential() {
    if (!oneTimeCredential) return;
    try { await navigator.clipboard.writeText(oneTimeCredential.password); toast.success("Initial password copied."); }
    catch { toast.error("Clipboard access is unavailable. Select and copy the password manually."); }
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return <div>
    {oneTimeCredential ? <Card className="mb-5 border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/20"><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200"><KeyRound size={17} /></span><div><h2 className="text-[13px] font-semibold text-amber-950 dark:text-amber-100">One-time initial password</h2><p className="mt-1 text-[11.5px] text-amber-900/80 dark:text-amber-200/80">For {oneTimeCredential.email} · This password is not emailed; share it through a secure channel.</p></div></div><Button type="button" variant="ghost" size="icon" onClick={() => setOneTimeCredential(null)} aria-label="Dismiss one-time credential"><X size={16} /></Button></div><div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-white p-2 dark:border-amber-900 dark:bg-[#181b24]"><code className="min-w-0 flex-1 select-all break-all px-2 py-1 text-[13px] font-semibold tracking-wide">{oneTimeCredential.password}</code><Button size="sm" variant="secondary" onClick={copyCredential}><Copy size={14} /> Copy</Button></div><p className="mt-2 text-[10px] leading-5 text-amber-900/80 dark:text-amber-200/80">This credential is shown only once. Contact Book cannot enforce a first-login password change; ask the member to update it in Security settings after sign-in.</p></Card> : null}

    <Card className="mb-4 p-4"><div className="flex flex-wrap items-end justify-between gap-3"><form action="/admin/members" method="get" className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_130px_130px_130px_auto]">
      <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><Input name="q" defaultValue={search} placeholder="Search name or email" className="pl-9" /></div>
      <select name="status" aria-label="Filter by member status" defaultValue={status} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
      <select name="plan" aria-label="Filter by plan" defaultValue={plan} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All plans</option><option value="free">Free</option><option value="plus">Plus</option><option value="pro">Pro</option></select>
      <select name="usage" aria-label="Filter by usage level" defaultValue={usage} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All usage</option><option value="near">Near limit</option><option value="at">At limit</option></select>
      <Button type="submit" variant="secondary">Search</Button>
    </form><Button type="button" onClick={() => setShowCreate((value) => !value)}><UserRoundPlus size={15} /> Add member</Button></div>
      {showCreate ? <form onSubmit={createMember} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto]"><div><Label htmlFor="new-member-name">Name</Label><Input id="new-member-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} /></div><div><Label htmlFor="new-member-email">Email</Label><Input id="new-member-email" value={email} onChange={(event) => setEmail(event.target.value)} type="email" required maxLength={320} /></div><div className="flex items-end"><Button type="submit" disabled={creating}>{creating ? "Creating…" : "Create or link account"}<Plus size={14} /></Button></div><p className="text-[10px] text-ink-muted sm:col-span-3">A new email/password identity is created in Neon Managed Auth. If this email already has an unlinked local profile, that profile and its ownership data are preserved and linked. The generated password is shown once; this separate admin login cannot reset it later.</p></form> : null}
    </Card>

    <Card className="overflow-hidden">
      <div className="divide-y divide-line md:hidden">
        {members.map((member) => {
          const initials = member.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
          return <article key={member.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/admin/members/${member.id}`} className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{initials}</span>
                <span className="min-w-0"><strong className="block truncate text-[12.5px] font-medium">{member.name}</strong><small className="block truncate text-[10.5px] text-ink-muted">{member.email}</small></span>
              </Link>
              <Badge variant={member.status === "active" ? "green" : "red"} className="capitalize">{member.status}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant={member.subscriptionPlan === "free" ? "green" : "amber"} className="capitalize">{member.subscriptionPlan}</Badge>
              <span className="text-[10.5px] text-ink-muted">{member.usage.contacts}/{FREE_PLAN_LIMITS.contacts} contacts · {member.usage.groups}/{FREE_PLAN_LIMITS.groups} groups</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-ink-muted">
              <span>{member.usage.companies}/{FREE_PLAN_LIMITS.companies} companies</span>
              <span>CSV {member.usage.csvImportsPerMonth}/{FREE_PLAN_LIMITS.csvImportsPerMonth}</span>
              <span>vCard {member.usage.vcardImportsPerMonth}/{FREE_PLAN_LIMITS.vcardImportsPerMonth}</span>
              <span>{member.usage.storedImages} image{member.usage.storedImages === 1 ? "" : "s"}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="truncate text-[10px] text-ink-muted">Joined {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(member.createdAt)}</span>
              <div className="flex shrink-0 gap-1">
                <Button type="button" variant="ghost" size="icon" title={member.status === "active" ? "Suspend member" : "Reactivate member"} aria-label={member.status === "active" ? "Suspend member" : "Reactivate member"} onClick={() => setConfirmAction({ type: "status", member })} disabled={busyId === member.id}>{member.status === "active" ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />}</Button>
                <Button asChild variant="ghost" size="icon" title="Open member workspace" aria-label="Open member workspace"><Link href={`/admin/members/${member.id}`}><MoreHorizontal size={16} /></Link></Button>
                <Button type="button" variant="ghost" size="icon" title="Delete member" aria-label="Delete member" onClick={() => setConfirmAction({ type: "delete", member })} disabled={busyId === member.id}><Trash2 size={15} className="text-danger" /></Button>
              </div>
            </div>
          </article>;
        })}
        {!members.length ? <p className="p-8 text-center text-[12.5px] text-ink-muted">No members match these filters.</p> : null}
      </div>
      <div className="hidden table-scroll md:block"><table className="w-full border-collapse text-left"><thead><tr className="border-b border-line bg-surface-2/50 text-[9.5px] font-medium uppercase tracking-[0.07em] text-ink-muted"><th className="px-4 py-3">Member</th><th className="px-4 py-3">Plan & usage</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Registered</th><th className="px-4 py-3">Last activity</th><th className="px-4 py-3">Timezone</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-line">{members.map((member) => <tr key={member.id} className="group hover:bg-surface-2/50"><td className="px-4 py-3.5"><Link href={`/admin/members/${member.id}`} className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{member.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span className="min-w-0"><strong className="block max-w-56 truncate text-[11.5px] font-medium hover:text-brand">{member.name}</strong><small className="block max-w-56 truncate text-[10px] text-ink-muted">{member.email}</small></span></Link></td><td className="px-4 py-3.5"><Badge variant={member.subscriptionPlan === "free" ? "green" : "amber"} className="capitalize">{member.subscriptionPlan}</Badge><div className="mt-1 space-y-0.5 text-[10px] leading-4 text-ink-muted"><p className="whitespace-nowrap">{member.usage.contacts}/{FREE_PLAN_LIMITS.contacts} contacts · {member.usage.groups}/{FREE_PLAN_LIMITS.groups} groups</p><p className="whitespace-nowrap">{member.usage.companies}/{FREE_PLAN_LIMITS.companies} companies · {member.usage.storedImages} image{member.usage.storedImages === 1 ? "" : "s"}</p><p className="whitespace-nowrap">CSV {member.usage.csvImportsPerMonth}/{FREE_PLAN_LIMITS.csvImportsPerMonth} · vCard {member.usage.vcardImportsPerMonth}/{FREE_PLAN_LIMITS.vcardImportsPerMonth} this month</p></div></td><td className="px-4 py-3.5"><Badge variant={member.status === "active" ? "green" : "red"} className="capitalize">{member.status}</Badge></td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(member.createdAt)}</td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{member.lastActiveAt ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(member.lastActiveAt) : "—"}</td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{member.timezone}</td><td className="px-4 py-3.5"><div className="flex justify-end gap-1"><Button type="button" variant="ghost" size="icon" title={member.status === "active" ? "Suspend member" : "Reactivate member"} aria-label={member.status === "active" ? "Suspend member" : "Reactivate member"} onClick={() => setConfirmAction({ type: "status", member })} disabled={busyId === member.id}>{member.status === "active" ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />}</Button><Button asChild variant="ghost" size="icon" title="Open member workspace" aria-label="Open member workspace"><Link href={`/admin/members/${member.id}`}><MoreHorizontal size={16} /></Link></Button><Button type="button" variant="ghost" size="icon" title="Delete member" aria-label="Delete member" onClick={() => setConfirmAction({ type: "delete", member })} disabled={busyId === member.id}><Trash2 size={15} className="text-danger" /></Button></div></td></tr>)}{!members.length ? <tr><td colSpan={7} className="p-10 text-center text-[12.5px] text-ink-muted">No members match these filters.</td></tr> : null}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[11.5px] text-ink-muted"><span>{total} member{total === 1 ? "" : "s"} · Page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild variant="secondary" size="sm" disabled={page <= 1}><Link href={`/admin/members?page=${Math.max(1, page - 1)}${search ? `&q=${encodeURIComponent(search)}` : ""}${status ? `&status=${status}` : ""}${plan ? `&plan=${plan}` : ""}${usage ? `&usage=${usage}` : ""}`}>Previous</Link></Button><Button asChild variant="secondary" size="sm" disabled={page >= totalPages}><Link href={`/admin/members?page=${Math.min(totalPages, page + 1)}${search ? `&q=${encodeURIComponent(search)}` : ""}${status ? `&status=${status}` : ""}${plan ? `&plan=${plan}` : ""}${usage ? `&usage=${usage}` : ""}`}>Next</Link></Button></div></div></Card>
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "status") void updateStatus(confirmAction.member);
          else void deleteMember(confirmAction.member);
        }}
        title={confirmAction?.type === "delete" ? `Delete ${confirmAction?.member.name}?` : confirmAction?.member.status === "active" ? `Suspend ${confirmAction?.member.name}?` : `Reactivate ${confirmAction?.member.name}?`}
        description={confirmAction?.type === "delete" ? "The Contact Book profile and all owned contacts, groups, companies, notes and sharing data will be deleted. The separate Neon Auth identity remains and must be removed in Neon if desired." : confirmAction?.member.status === "active" ? "Contact Book access will be blocked. The Neon Managed Auth session remains active and the member's data stays intact." : "The member will be able to access their Contact Book workspace again."}
        confirmLabel={confirmAction?.type === "delete" ? "Delete profile" : confirmAction?.member.status === "active" ? "Suspend member" : "Reactivate member"}
        destructive={confirmAction?.type === "delete" || confirmAction?.member.status === "active"}
        loading={busyId === confirmAction?.member.id}
      />
    </div>;
}
