"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

const colors = ["blue", "violet", "emerald", "amber", "rose", "slate"] as const;
const icons = ["users", "briefcase", "heart", "star", "home", "sparkles"] as const;
type Group = { id: string; name: string; description: string | null; color: string; icon: string };
type ContactOption = { id: string; firstName: string; lastName: string | null; displayName: string | null };

const swatches: Record<string, string> = {
  blue: "bg-brand",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-500",
};

export function GroupCreateForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<(typeof colors)[number]>("blue");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, color, icon: "users", contactIds: [] }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create group.");
      toast.success("Group created.");
      setName("");
      setDescription("");
      router.push(`/groups/${data.group.id}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Create a group</CardTitle><p className="text-[11.5px] text-ink-muted">Bring related people together.</p></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name" htmlFor="group-name"><Input id="group-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Close friends" required maxLength={100} /></Field>
          <Field label="Description" htmlFor="group-description"><Textarea id="group-description" className="min-h-16" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional details" maxLength={500} /></Field>
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-ink-soft">Color</p>
            <div className="flex flex-wrap gap-1.5">
              {colors.map((item) => (
                <button key={item} type="button" onClick={() => setColor(item)} aria-label={item} aria-pressed={color === item} className={cn("flex size-7 items-center justify-center rounded-md border transition", color === item ? "border-ink/30 ring-2 ring-brand/20" : "border-line")}>
                  <span className={cn("size-3.5 rounded-full", swatches[item])} />
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={busy || !name.trim()} className="w-full">{busy ? <><Loader2 size={13} className="animate-spin" /> Creating…</> : <><Plus size={14} /> Create group</>}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GroupEditor({ group, contacts, selectedIds, adminMode = false, canDelete = true, sharedMode = false }: { group: Group; contacts: ContactOption[]; selectedIds: string[]; adminMode?: boolean; canDelete?: boolean; sharedMode?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [color, setColor] = useState<(typeof colors)[number]>(colors.includes(group.color as (typeof colors)[number]) ? (group.color as (typeof colors)[number]) : "blue");
  const [icon, setIcon] = useState<(typeof icons)[number]>(icons.includes(group.icon as (typeof icons)[number]) ? (group.icon as (typeof icons)[number]) : "users");
  const [selected, setSelected] = useState(selectedIds);
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const endpoint = adminMode ? `/api/admin/groups/${group.id}` : `/api/groups/${group.id}`;
      const response = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, color, icon, contactIds: selected }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update group.");
      toast.success("Group updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update group.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!window.confirm(`Delete group “${group.name}”? Contacts in this group will not be deleted.`)) return;
    setBusy(true);
    try {
      const endpoint = adminMode ? `/api/admin/groups/${group.id}` : `/api/groups/${group.id}`;
      const response = await fetch(endpoint, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete group.");
      toast.success("Group deleted. Contacts are still in the book.");
      router.replace(adminMode ? "/admin/groups" : "/groups");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Group details</CardTitle></CardHeader>
        <CardContent className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Name" htmlFor="group-name-edit"><Input id="group-name-edit" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} /></Field>
          <Field label="Color" htmlFor="group-color-edit">
            <Select id="group-color-edit" value={color} onChange={(event) => setColor(event.target.value as (typeof colors)[number])}>
              {colors.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}
            </Select>
          </Field>
          <Field label="Description" htmlFor="group-description-edit" className="sm:col-span-2"><Textarea id="group-description-edit" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} /></Field>
          <Field label="Icon" htmlFor="group-icon-edit">
            <Select id="group-icon-edit" value={icon} onChange={(event) => setIcon(event.target.value as (typeof icons)[number])}>
              {icons.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Group members <span className="font-normal text-ink-muted">({selected.length})</span></CardTitle>
          {sharedMode ? <p className="text-[11px] text-ink-muted">Editor access can remove contacts from this shared group. Only the owner can add new contacts.</p> : null}
        </CardHeader>
        <CardContent>
          {contacts.length ? (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {contacts.map((contact) => {
                const active = selected.includes(contact.id);
                const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
                return (
                  <label key={contact.id} className={cn("flex cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-2 transition", active ? "border-brand/30 bg-brand-soft/60" : "border-line hover:bg-surface-2/60")}>
                    <input type="checkbox" checked={active} onChange={(event) => setSelected((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))} className="size-3.5 accent-[var(--brand)]" />
                    <Avatar name={name} size="xs" />
                    <span className="truncate text-[11.5px] font-medium text-ink">{name}</span>
                  </label>
                );
              })}
            </div>
          ) : <p className="text-[11.5px] text-ink-muted">Create contacts before adding them to a group.</p>}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        {canDelete ? <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={busy}><Trash2 size={13} /> Delete group</Button> : <span className="text-[10.5px] text-ink-muted">Only the owner can delete this group.</span>}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" asChild><Link href={adminMode ? "/admin/groups" : "/groups"}>Cancel</Link></Button>
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save group"}</Button>
        </div>
      </div>
    </form>
  );
}
