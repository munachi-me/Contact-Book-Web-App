"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LockKeyhole, Monitor, Moon, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";

type Preference = { theme: "light" | "dark" | "system"; timezone: string; birthdayReminderDays: number[]; inAppNotifications: boolean };

export function ProfileSettingsForm({ initialName, initialEmail }: { initialName: string; initialEmail: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/settings/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save profile.");
      toast.success("Profile updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader><CardTitle>Profile information</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3.5">
          <Field label="Full name" htmlFor="profile-name"><Input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} /></Field>
          <Field label="Sign-in email" htmlFor="profile-email" hint="Neon Managed Better Auth owns this sign-in identity. Email changes are not supported by the current SDK. Sharing invitations are matched to this address.">
            <Input id="profile-email" type="email" value={initialEmail} readOnly aria-readonly="true" />
          </Field>
          <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2.5 text-[10.5px] leading-4 text-ink-muted">
            Email and password sign-in only. Contact Book does not send verification or password-reset email.
          </div>
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save profile"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function PreferencesSettingsForm({ initial }: { initial: Preference }) {
  const { setTheme: applyTheme } = useTheme();
  const [theme, setTheme] = useState(initial.theme);
  const [timezone, setTimezone] = useState(initial.timezone || "UTC");
  const [days, setDays] = useState<number[]>(initial.birthdayReminderDays);
  const [inAppNotifications, setInAppNotifications] = useState(initial.inAppNotifications);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/settings/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme, timezone, birthdayReminderDays: days, inAppNotifications }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save preferences.");
      applyTheme(theme);
      toast.success("Preferences saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save preferences.");
    } finally {
      setBusy(false);
    }
  }
  function toggleDay(day: number) {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort((a, b) => a - b)));
  }
  const themeOptions = [
    { value: "light" as const, label: "Light", icon: Sun },
    { value: "dark" as const, label: "Dark", icon: Moon },
    { value: "system" as const, label: "System", icon: Monitor },
  ];

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Appearance</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-3">
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <label key={value} className={`flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 text-[11.5px] font-medium transition ${theme === value ? "border-brand/40 bg-brand-soft text-brand-ink" : "border-line text-ink-soft hover:bg-surface-2"}`}>
                <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="size-3.5 accent-[var(--brand-ink)]" />
                <Icon size={14} /> {label}
                {theme === value ? <Check size={12} className="ml-auto" /> : null}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Time zone</CardTitle></CardHeader>
        <CardContent>
          <Field label="I live in" htmlFor="timezone" hint="Birthday reminders use this timezone. Choose the closest match.">
            <Select id="timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)}>
              <option value="UTC">UTC</option>
              <option value="Africa/Lagos">Africa/Lagos (WAT)</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="Asia/Tokyo">Asia/Tokyo</option>
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Birthday reminders</CardTitle></CardHeader>
        <CardContent>
          <p className="mb-2.5 text-[11.5px] text-ink-muted">Show an in-app reminder on these days before a contact&apos;s birthday.</p>
          <div className="flex flex-wrap gap-1.5">
            {[{ day: 0, label: "On the day" }, { day: 1, label: "1 day before" }, { day: 3, label: "3 days before" }, { day: 7, label: "7 days before" }].map(({ day, label }) => (
              <label key={day} className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition ${days.includes(day) ? "border-brand/40 bg-brand-soft text-brand-ink" : "border-line text-ink-muted hover:bg-surface-2"}`}>
                <input type="checkbox" checked={days.includes(day)} onChange={() => toggleDay(day)} className="size-3.5 accent-[var(--brand-ink)]" />
                {label}
              </label>
            ))}
          </div>
          <label className="mt-3.5 flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-surface-2/50 px-3 py-2.5 text-[11.5px]">
            <input type="checkbox" checked={inAppNotifications} onChange={(event) => setInAppNotifications(event.target.checked)} className="size-3.5 accent-[var(--brand-ink)]" />
            <span><strong className="block font-medium text-ink">In-app notifications</strong><small className="mt-0.5 block text-[10px] text-ink-muted">No email or push notifications are sent.</small></span>
          </label>
        </CardContent>
      </Card>

      <Button type="submit" size="sm" disabled={busy}>{busy ? <><Loader2 size={13} className="animate-spin" /> Saving…</> : "Save preferences"}</Button>
    </form>
  );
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
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not change password.");
      toast.success("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change password.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3.5">
          <Field label="Current password" htmlFor="current-password"><Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required maxLength={128} /></Field>
          <Field label="New password" htmlFor="new-password" hint="Use 12 to 128 characters."><Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={12} maxLength={128} required /></Field>
          <Field label="Confirm new password" htmlFor="confirm-password"><Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} minLength={12} maxLength={128} required /></Field>
          <Button type="submit" size="sm" disabled={busy || !currentPassword}>{busy ? "Updating…" : <><LockKeyhole size={13} /> Update password</>}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SessionManager({ sessions, currentSessionId }: { sessions: { id: string; createdAt: Date; expiresAt: Date; userAgent: string | null; ipAddress: string | null }[]; currentSessionId: string }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  async function revoke(id: string) {
    setBusyId(id);
    try {
      const response = await fetch("/api/settings/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not revoke session.");
      toast.success("Session ended.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not revoke session.");
    } finally {
      setBusyId("");
    }
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader><CardTitle>Signed-in sessions</CardTitle><p className="text-[11px] text-ink-muted">End any session you no longer recognize.</p></CardHeader>
      {sessions.length ? (
        <div className="divide-y divide-line">
          {sessions.map((session) => (
            <div key={session.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><ShieldCheck size={14} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-ink">{session.userAgent?.slice(0, 90) || "Browser session"}{session.id === currentSessionId ? <span className="ml-1.5 text-[10px] font-normal text-success">Current</span> : null}</p>
                <p className="mt-0.5 text-[10px] text-ink-muted">Started {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(session.createdAt)} · Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(session.expiresAt)}</p>
              </div>
              {session.id !== currentSessionId ? <Button type="button" size="xs" variant="ghost" onClick={() => revoke(session.id)} disabled={busyId === session.id}>Revoke</Button> : null}
            </div>
          ))}
        </div>
      ) : <CardContent><p className="text-[11.5px] text-ink-muted">No active sessions found.</p></CardContent>}
    </Card>
  );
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
    try {
      const response = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: password, confirmation }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete account.");
      toast.success("Account deleted.");
      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete account.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-lg border border-danger/25 bg-danger-soft/40 p-4">
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-danger-soft text-danger"><Trash2 size={14} /></span>
        <div>
          <h3 className="text-[12.5px] font-semibold text-danger">Delete account</h3>
          <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">All your data will be deleted, and sharing relationships removed. This is permanent.</p>
        </div>
      </div>
      <form onSubmit={remove} className="mt-3.5 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Current password" htmlFor="delete-password"><Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
          <Field label="Type DELETE to confirm" htmlFor="delete-confirmation"><Input id="delete-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></Field>
        </div>
        <Button type="submit" variant="destructive" size="sm" disabled={busy || confirmation !== "DELETE" || !password}>{busy ? "Deleting…" : "Permanently delete account"}</Button>
      </form>
    </div>
  );
}
