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
import type { PlanLimits, SubscriptionPlanId } from "@/lib/subscriptions/plans";
import type { UserUsage } from "@/lib/subscriptions/usage";

type User = { id: string; name: string; email: string; status: "active" | "suspended"; subscriptionPlan: SubscriptionPlanId; createdAt: Date; lastActiveAt: Date | null; timezone: string; usage: UserUsage; limits: PlanLimits; planName: string };

export function UserTable({ users, total, page, pageSize, search = "", status = "", plan = "", usage = "" }: { users: User[]; total: number; page: number; pageSize: number; search?: string; status?: string; plan?: string; usage?: string }) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busyId, setBusyId] = useState("");
  const [creating, setCreating] = useState(false);
  const [oneTimeCredential, setOneTimeCredential] = useState<{ setupUrl: string; email: string; expiresAt: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: "status" | "delete"; user: User } | null>(null);

  async function createMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCreating(true);
    try {
      const response = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not create user.");
      setOneTimeCredential({ setupUrl: data.setupUrl, email: data.user.email, expiresAt: data.setupExpiresAt });
      setName(""); setEmail(""); setShowCreate(false); toast.success(data.linkedExistingProfile ? "One-time setup link issued for the existing profile." : "Native user account created."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create user."); }
    finally { setCreating(false); }
  }
  async function updateStatus(user: User) {
    const nextStatus = user.status === "active" ? "suspended" : "active";
    setBusyId(user.id);
    try { const response = await fetch(`/api/admin/users/${user.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update account status."); toast.success(nextStatus === "active" ? "User reactivated." : "User suspended."); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not update account."); }
    finally { setBusyId(""); }
  }
  async function deleteMember(user: User) {
    setBusyId(user.id);
    try { const response = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: "DELETE" }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete user."); toast.success("User profile, credentials, sessions, and owned data deleted."); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete user."); }
    finally { setBusyId(""); setConfirmAction(null); }
  }
  async function copyCredential() {
    if (!oneTimeCredential) return;
    try { await navigator.clipboard.writeText(oneTimeCredential.setupUrl); toast.success("Setup link copied."); }
    catch { toast.error("Clipboard access is unavailable. Select and copy the link manually."); }
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return <div>
    {oneTimeCredential ? <Card className="mb-5 border-warning/25 bg-warning-soft p-4"><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning"><KeyRound size={17} /></span><div><h2 className="text-[13px] font-semibold text-ink">One-time credential setup link</h2><p className="mt-1 text-[11.5px] text-ink-muted">For {oneTimeCredential.email} · Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(oneTimeCredential.expiresAt))}. Share it through a secure channel.</p></div></div><Button type="button" variant="ghost" size="icon" onClick={() => setOneTimeCredential(null)} aria-label="Dismiss setup link"><X size={16} /></Button></div><div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-warning/20 bg-surface p-2"><code className="min-w-0 flex-1 select-all break-all px-2 py-1 text-[11px]">{oneTimeCredential.setupUrl}</code><Button size="sm" variant="secondary" onClick={copyCredential}><Copy size={14} /> Copy</Button></div><p className="mt-2 text-[10px] leading-5 text-ink-muted">The user chooses their own password when they open this link. It works once, replaces any previous password, and expires after 24 hours.</p></Card> : null}

    <Card className="mb-4 p-4"><div className="flex flex-wrap items-end justify-between gap-3"><form action="/admin/users" method="get" className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_130px_130px_130px_auto]">
      <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><Input name="q" defaultValue={search} placeholder="Search name or email" className="pl-9" /></div>
      <select name="status" aria-label="Filter by user status" defaultValue={status} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
      <select name="plan" aria-label="Filter by plan" defaultValue={plan} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All plans</option><option value="free">Free</option><option value="plus">Plus</option><option value="pro">Pro</option></select>
      <select name="usage" aria-label="Filter by usage level" defaultValue={usage} className="h-10 rounded-lg border border-line bg-surface px-3 text-[11.5px]"><option value="">All usage</option><option value="near">Near limit</option><option value="at">At limit</option></select>
      <Button type="submit" variant="secondary">Search</Button>
    </form><Button type="button" onClick={() => setShowCreate((value) => !value)}><UserRoundPlus size={15} /> Add user</Button></div>
      {showCreate ? <form onSubmit={createMember} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto]"><div><Label htmlFor="new-user-name">Name</Label><Input id="new-user-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} /></div><div><Label htmlFor="new-user-email">Email</Label><Input id="new-user-email" value={email} onChange={(event) => setEmail(event.target.value)} type="email" required maxLength={320} /></div><div className="flex items-end"><Button type="submit" disabled={creating}>{creating ? "Creating…" : "Create or link account"}<Plus size={14} /></Button></div><p className="text-[10px] text-ink-muted sm:col-span-3">A native Contact Book account is created with the Free plan. If this email already has an unlinked legacy profile, its ID and ownership data are preserved. The administrator receives a one-time setup link; the user chooses their own password.</p></form> : null}
    </Card>

    <Card className="overflow-hidden">
      <div className="divide-y divide-line md:hidden">
        {users.map((user) => {
          const initials = user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
          return <article key={user.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/admin/users/${user.id}`} className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-ink">{initials}</span>
                <span className="min-w-0"><strong className="block truncate text-[12.5px] font-medium">{user.name}</strong><small className="block truncate text-[10.5px] text-ink-muted">{user.email}</small></span>
              </Link>
              <Badge variant={user.status === "active" ? "green" : "red"} className="capitalize">{user.status}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant={user.subscriptionPlan === "free" ? "brand" : "amber"}>{user.planName}</Badge>
              <span className="text-[10.5px] text-ink-muted">{user.usage.contacts}/{user.limits.contacts} contacts · {user.usage.groups}/{user.limits.groups} groups</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-ink-muted">
              <span>{user.usage.companies}/{user.limits.companies} companies</span>
              <span>CSV {user.usage.csvImportsPerMonth}/{user.limits.csvImportsPerMonth}</span>
              <span>vCard {user.usage.vcardImportsPerMonth}/{user.limits.vcardImportsPerMonth}</span>
              <span>{user.usage.storedImages} image{user.usage.storedImages === 1 ? "" : "s"}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="truncate text-[10px] text-ink-muted">Joined {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(user.createdAt)}</span>
              <div className="flex shrink-0 gap-1">
                <Button type="button" variant="ghost" size="icon" title={user.status === "active" ? "Suspend user" : "Reactivate user"} aria-label={user.status === "active" ? "Suspend user" : "Reactivate user"} onClick={() => setConfirmAction({ type: "status", user })} disabled={busyId === user.id}>{user.status === "active" ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />}</Button>
                <Button asChild variant="ghost" size="icon" title="Open user workspace" aria-label="Open user workspace"><Link href={`/admin/users/${user.id}`}><MoreHorizontal size={16} /></Link></Button>
                <Button type="button" variant="ghost" size="icon" title="Delete user" aria-label="Delete user" onClick={() => setConfirmAction({ type: "delete", user })} disabled={busyId === user.id}><Trash2 size={15} className="text-danger" /></Button>
              </div>
            </div>
          </article>;
        })}
        {!users.length ? <p className="p-8 text-center text-[12.5px] text-ink-muted">No users match these filters.</p> : null}
      </div>
      <div className="hidden table-scroll md:block"><table className="w-full border-collapse text-left"><thead><tr className="border-b border-line bg-surface-2/50 text-[9.5px] font-medium uppercase tracking-[0.07em] text-ink-muted"><th className="px-4 py-3">User</th><th className="px-4 py-3">Plan & usage</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Registered</th><th className="px-4 py-3">Last activity</th><th className="px-4 py-3">Timezone</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-line">{users.map((user) => <tr key={user.id} className="group hover:bg-surface-2/50"><td className="px-4 py-3.5"><Link href={`/admin/users/${user.id}`} className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-ink">{user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span className="min-w-0"><strong className="block max-w-56 truncate text-[11.5px] font-medium hover:text-brand-ink">{user.name}</strong><small className="block max-w-56 truncate text-[10px] text-ink-muted">{user.email}</small></span></Link></td><td className="px-4 py-3.5"><Badge variant={user.subscriptionPlan === "free" ? "brand" : "amber"}>{user.planName}</Badge><div className="mt-1 space-y-0.5 text-[10px] leading-4 text-ink-muted"><p className="whitespace-nowrap">{user.usage.contacts}/{user.limits.contacts} contacts · {user.usage.groups}/{user.limits.groups} groups</p><p className="whitespace-nowrap">{user.usage.companies}/{user.limits.companies} companies · {user.usage.storedImages} image{user.usage.storedImages === 1 ? "" : "s"}</p><p className="whitespace-nowrap">CSV {user.usage.csvImportsPerMonth}/{user.limits.csvImportsPerMonth} · vCard {user.usage.vcardImportsPerMonth}/{user.limits.vcardImportsPerMonth} this month</p></div></td><td className="px-4 py-3.5"><Badge variant={user.status === "active" ? "green" : "red"} className="capitalize">{user.status}</Badge></td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(user.createdAt)}</td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{user.lastActiveAt ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(user.lastActiveAt) : "—"}</td><td className="px-4 py-3.5 text-[11.5px] text-ink-muted">{user.timezone}</td><td className="px-4 py-3.5"><div className="flex justify-end gap-1"><Button type="button" variant="ghost" size="icon" title={user.status === "active" ? "Suspend user" : "Reactivate user"} aria-label={user.status === "active" ? "Suspend user" : "Reactivate user"} onClick={() => setConfirmAction({ type: "status", user })} disabled={busyId === user.id}>{user.status === "active" ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />}</Button><Button asChild variant="ghost" size="icon" title="Open user workspace" aria-label="Open user workspace"><Link href={`/admin/users/${user.id}`}><MoreHorizontal size={16} /></Link></Button><Button type="button" variant="ghost" size="icon" title="Delete user" aria-label="Delete user" onClick={() => setConfirmAction({ type: "delete", user })} disabled={busyId === user.id}><Trash2 size={15} className="text-danger" /></Button></div></td></tr>)}{!users.length ? <tr><td colSpan={7} className="p-10 text-center text-[12.5px] text-ink-muted">No users match these filters.</td></tr> : null}</tbody></table></div><div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[11.5px] text-ink-muted"><span>{total} user{total === 1 ? "" : "s"} · Page {page} of {totalPages}</span><div className="flex gap-2"><Button asChild variant="secondary" size="sm" disabled={page <= 1}><Link href={`/admin/users?page=${Math.max(1, page - 1)}${search ? `&q=${encodeURIComponent(search)}` : ""}${status ? `&status=${status}` : ""}${plan ? `&plan=${plan}` : ""}${usage ? `&usage=${usage}` : ""}`}>Previous</Link></Button><Button asChild variant="secondary" size="sm" disabled={page >= totalPages}><Link href={`/admin/users?page=${Math.min(totalPages, page + 1)}${search ? `&q=${encodeURIComponent(search)}` : ""}${status ? `&status=${status}` : ""}${plan ? `&plan=${plan}` : ""}${usage ? `&usage=${usage}` : ""}`}>Next</Link></Button></div></div></Card>
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "status") void updateStatus(confirmAction.user);
          else void deleteMember(confirmAction.user);
        }}
        title={confirmAction?.type === "delete" ? `Delete ${confirmAction?.user.name}?` : confirmAction?.user.status === "active" ? `Suspend ${confirmAction?.user.name}?` : `Reactivate ${confirmAction?.user.name}?`}
        description={confirmAction?.type === "delete" ? "The user profile, credentials, sessions, and all owned contacts, groups, companies, notes and sharing data will be deleted. This cannot be undone." : confirmAction?.user.status === "active" ? "Sign-in will be blocked and active user sessions will be revoked immediately. The user's data stays intact." : "The user will be able to sign in and access their Contact Book workspace again."}
        confirmLabel={confirmAction?.type === "delete" ? "Delete profile" : confirmAction?.user.status === "active" ? "Suspend user" : "Reactivate user"}
        destructive={confirmAction?.type === "delete" || confirmAction?.user.status === "active"}
        loading={busyId === confirmAction?.user.id}
      />
    </div>;
}
