"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LockKeyhole, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Preference = { theme: "light" | "dark" | "system"; timezone: string; birthdayReminderDays: number[]; inAppNotifications: boolean };

export function ProfileSettingsForm({ initialName, initialEmail }: { initialName: string; initialEmail: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const response = await fetch("/api/settings/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save profile.");
      toast.success("Profile updated."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save profile."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit}><Card><CardHeader><CardTitle>Profile information</CardTitle></CardHeader><CardContent className="space-y-4"><div><Label htmlFor="profile-name">Full name</Label><Input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} /></div><div><Label htmlFor="profile-email">Sign-in email</Label><Input id="profile-email" type="email" value={initialEmail} readOnly aria-readonly="true" /><p className="mt-1 text-[10px] text-[var(--muted)]">Neon Managed Better Auth owns this sign-in identity. Email changes are not supported by the current SDK. Sharing invitations are matched to this address.</p></div><div className="border-t border-[var(--border)] pt-4"><p className="text-xs font-semibold">Account identity</p><p className="mt-1 text-[11px] text-[var(--muted)]">Email and password sign-in only. Contact Book does not send verification or password-reset email.</p></div><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save profile"}</Button></CardContent></Card></form>;
}

export function PreferencesSettingsForm({ initial }: { initial: Preference }) {
  const { setTheme: applyTheme } = useTheme();
  const [theme, setTheme] = useState(initial.theme);
  const [timezone, setTimezone] = useState(initial.timezone || "UTC");
  const [days, setDays] = useState<number[]>(initial.birthdayReminderDays);
  const [inAppNotifications, setInAppNotifications] = useState(initial.inAppNotifications);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const response = await fetch("/api/settings/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme, timezone, birthdayReminderDays: days, inAppNotifications }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save preferences.");
      applyTheme(theme);
      toast.success("Preferences saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save preferences."); }
    finally { setBusy(false); }
  }
  function toggleDay(day: number) { setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort((a, b) => a - b)); }
  return <form onSubmit={submit} className="space-y-5"><Card><CardHeader><CardTitle>Appearance</CardTitle></CardHeader><CardContent><div className="grid gap-2 sm:grid-cols-3">{(["light", "dark", "system"] as const).map((choice) => <label key={choice} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-xs font-medium capitalize transition ${theme === choice ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border)] hover:bg-[var(--surface-subtle)]"}`}><input type="radio" name="theme" value={choice} checked={theme === choice} onChange={() => setTheme(choice)} className="size-4 accent-[var(--accent)]" />{choice}{theme === choice ? <Check size={14} className="ml-auto" /> : null}</label>)}</div></CardContent></Card>
    <Card><CardHeader><CardTitle>Time zone</CardTitle></CardHeader><CardContent><Label htmlFor="timezone">I live in</Label><select id="timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"><option value="UTC">UTC</option><option value="Africa/Lagos">Africa/Lagos (WAT)</option><option value="Europe/London">Europe/London</option><option value="America/New_York">America/New_York</option><option value="America/Los_Angeles">America/Los_Angeles</option><option value="Asia/Dubai">Asia/Dubai</option><option value="Asia/Kolkata">Asia/Kolkata</option><option value="Asia/Tokyo">Asia/Tokyo</option></select><p className="mt-2 text-[10px] text-[var(--muted)]">Birthday reminders use this timezone. Choose the closest match.</p></CardContent></Card>
    <Card><CardHeader><CardTitle>Birthday reminders</CardTitle></CardHeader><CardContent><p className="mb-3 text-xs text-[var(--muted)]">Show an in-app reminder on these days before a contact&apos;s birthday.</p><div className="flex flex-wrap gap-2">{[{ day: 0, label: "On the day" }, { day: 1, label: "1 day before" }, { day: 3, label: "3 days before" }, { day: 7, label: "7 days before" }].map(({ day, label }) => <label key={day} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[11px] font-medium transition ${days.includes(day) ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}><input type="checkbox" checked={days.includes(day)} onChange={() => toggleDay(day)} className="size-3.5 accent-[var(--accent)]" />{label}</label>)}</div><label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl bg-[var(--surface-subtle)] p-3 text-xs"><input type="checkbox" checked={inAppNotifications} onChange={(event) => setInAppNotifications(event.target.checked)} className="size-4 accent-[var(--accent)]" /><span><strong className="block">In-app notifications</strong><small className="mt-0.5 block text-[10px] text-[var(--muted)]">No email or push notifications are sent.</small></span></label></CardContent></Card><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save preferences"}</Button>
  </form>;
}

export function PasswordChangeForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirm) return toast.error("New passwords do not match.");
    if (newPassword.length < 12) return toast.error("Use at least 12 characters.");
    setBusy(true);
    try {
      const response = await fetch("/api/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not change password.");
      toast.success("Password changed successfully."); setCurrentPassword(""); setNewPassword(""); setConfirm(""); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not change password."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit}><Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardContent className="space-y-4"><div><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required maxLength={128} /></div><div><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={12} maxLength={128} required /><p className="mt-1 text-[10px] text-[var(--muted)]">Use 12 to 128 characters.</p></div><div><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} minLength={12} maxLength={128} required /></div><Button type="submit" disabled={busy || !currentPassword}>{busy ? "Updating…" : "Update password"} <LockKeyhole size={14} /></Button></CardContent></Card></form>;
}

export function SessionManager({ sessions, currentSessionId }: { sessions: { id: string; createdAt: Date; expiresAt: Date; userAgent: string | null; ipAddress: string | null }[]; currentSessionId: string }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function revoke(id: string) {
    setBusyId(id);
    try { const response = await fetch("/api/settings/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: id }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not revoke session."); toast.success("Session ended."); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not revoke session."); }
    finally { setBusyId(""); }
  }
  return <Card className="overflow-hidden"><CardHeader><CardTitle>Signed-in sessions</CardTitle><p className="text-xs text-[var(--muted)]">End any session you no longer recognize.</p></CardHeader>{sessions.length ? <div className="divide-y divide-[var(--border)]">{sessions.map((session) => <div key={session.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)]"><ShieldCheck size={16} /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{session.userAgent?.slice(0, 90) || "Browser session"}{session.id === currentSessionId ? <span className="ml-2 text-[var(--success)]">Current</span> : null}</p><p className="mt-1 text-[10px] text-[var(--muted)]">Started {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(session.createdAt)} · Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(session.expiresAt)}</p></div>{session.id !== currentSessionId ? <Button type="button" size="sm" variant="ghost" onClick={() => revoke(session.id)} disabled={busyId === session.id}>Revoke</Button> : null}</div>)}</div> : <CardContent><p className="text-xs text-[var(--muted)]">No active sessions found.</p></CardContent>}</Card>;
}

export function DeleteAccountForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm("This permanently deletes your contacts, groups, companies, notes, shares, and account. This cannot be undone.")) return;
    setBusy(true);
    try { const response = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: password, confirmation }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete account."); toast.success("Account deleted."); router.replace("/"); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete account."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={remove} className="rounded-2xl border border-rose-200 bg-[color-mix(in_srgb,var(--danger)_5%,var(--surface))] p-5 dark:border-rose-900"><div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--danger)_12%,var(--surface))] text-[var(--danger)]"><Trash2 size={16} /></span><div><h3 className="text-sm font-semibold text-[var(--danger)]">Delete account</h3><p className="mt-1 text-xs leading-5 text-[var(--muted)]">All your data will be deleted, and sharing relationships removed. This is permanent.</p></div></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div><Label htmlFor="delete-password">Current password</Label><Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div><div><Label htmlFor="delete-confirmation">Type DELETE to confirm</Label><Input id="delete-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></div></div><Button type="submit" variant="destructive" size="sm" className="mt-4" disabled={busy || confirmation !== "DELETE" || !password}>{busy ? "Deleting…" : "Permanently delete account"}</Button></form>;
}
