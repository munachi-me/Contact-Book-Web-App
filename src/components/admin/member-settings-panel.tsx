"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Member = { id: string; name: string; email: string; timezone: string; status: "active" | "suspended" };
type Preferences = { theme: string; timezone: string; birthdayReminderDays: number[]; inAppNotifications: boolean } | null;

export function MemberSettingsPanel({ member, preferences }: { member: Member; preferences: Preferences }) {
  const router = useRouter();
  const [timezone, setTimezone] = useState(preferences?.timezone ?? member.timezone);
  const [preference, setPreference] = useState({ theme: preferences?.theme ?? "system", timezone: preferences?.timezone ?? member.timezone, birthdayReminderDays: preferences?.birthdayReminderDays ?? [0, 1, 3, 7], inAppNotifications: preferences?.inAppNotifications ?? true });
  const [busy, setBusy] = useState("");

  async function saveTimezone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("timezone");
    try {
      const response = await fetch(`/api/admin/members/${member.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone }) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save timezone.");
      toast.success("Contact Book timezone updated."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save timezone."); }
    finally { setBusy(""); }
  }

  async function savePreferences(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("preferences");
    try {
      const response = await fetch(`/api/admin/members/${member.id}/settings`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preference) }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save member preferences.");
      toast.success("Member preferences updated."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save preferences."); }
    finally { setBusy(""); }
  }

  function toggleDay(day: number) {
    setPreference((current) => ({ ...current, birthdayReminderDays: current.birthdayReminderDays.includes(day) ? current.birthdayReminderDays.filter((item) => item !== day) : [...current.birthdayReminderDays, day].sort((a, b) => a - b) }));
  }

  return <div className="space-y-5">
    <Card><CardHeader><CardTitle>Managed Auth identity</CardTitle><p className="text-[11.5px] text-ink-muted">Name, email, and password belong to Neon Managed Better Auth. This separate Contact Book administrator can view but cannot change those identity fields.</p></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="member-name">Name</Label><Input id="member-name" value={member.name} readOnly aria-readonly="true" /></div><div><Label htmlFor="member-email">Email</Label><Input id="member-email" type="email" value={member.email} readOnly aria-readonly="true" /></div></CardContent></Card>

    <Card><CardHeader><CardTitle>Contact Book settings</CardTitle><p className="text-[11.5px] text-ink-muted">The timezone controls local date display. Suspending a member blocks their Contact Book access but does not revoke Neon sessions.</p></CardHeader><CardContent><form onSubmit={saveTimezone} className="grid gap-4 sm:grid-cols-[1fr_auto]"><div><Label htmlFor="member-timezone">Timezone</Label><Input id="member-timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} required maxLength={80} placeholder="Africa/Lagos" /></div><div className="flex items-end"><Button type="submit" disabled={busy !== ""}>{busy === "timezone" ? "Saving…" : "Save timezone"}<Save size={14} /></Button></div></form></CardContent></Card>

    <Card><CardHeader><CardTitle>Preferences</CardTitle><p className="text-[11.5px] text-ink-muted">Theme, local birthday reminder schedule, and in-app notifications.</p></CardHeader><CardContent><form onSubmit={savePreferences} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="preference-theme">Theme</Label><select id="preference-theme" value={preference.theme} onChange={(event) => setPreference((current) => ({ ...current, theme: event.target.value }))} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-[12.5px]"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></div><div><Label htmlFor="preference-timezone">Timezone</Label><Input id="preference-timezone" value={preference.timezone} onChange={(event) => setPreference((current) => ({ ...current, timezone: event.target.value }))} required maxLength={80} placeholder="Africa/Lagos" /></div></div><fieldset><legend className="mb-2 text-[11.5px] font-medium">Birthday reminders</legend><div className="flex flex-wrap gap-2">{[0, 1, 3, 7].map((day) => <label key={day} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[11.5px]"><input type="checkbox" checked={preference.birthdayReminderDays.includes(day)} onChange={() => toggleDay(day)} className="size-4 accent-[var(--brand-ink)]" />{day === 0 ? "On the day" : `${day} day${day === 1 ? "" : "s"} before`}</label>)}</div></fieldset><label className="flex items-center gap-2 text-[11.5px]"><input type="checkbox" checked={preference.inAppNotifications} onChange={(event) => setPreference((current) => ({ ...current, inAppNotifications: event.target.checked }))} className="size-4 accent-[var(--brand-ink)]" />Enable in-app notifications</label><Button type="submit" disabled={busy !== ""}>{busy === "preferences" ? "Saving…" : "Save preferences"}<Settings2 size={14} /></Button></form></CardContent></Card>
  </div>;
}
