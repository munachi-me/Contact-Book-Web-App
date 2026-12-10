"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const colors = ["blue", "violet", "emerald", "amber", "rose", "slate"] as const;
const icons = ["users", "briefcase", "heart", "star", "home", "sparkles"] as const;
type Group = { id: string; name: string; description: string | null; color: string; icon: string };
type ContactOption = { id: string; firstName: string; lastName: string | null; displayName: string | null };

export function GroupCreateForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<(typeof colors)[number]>("blue");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const response = await fetch("/api/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, color, icon: "users", contactIds: [] }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not create group.");
      toast.success("Group created."); setName(""); setDescription(""); router.push(`/groups/${data.group.id}`); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create group."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"><h2 className="text-sm font-semibold">Create a group</h2><p className="mt-1 text-[11px] text-[var(--muted)]">A simple way to bring related people together.</p><div className="mt-4 space-y-3"><div><Label htmlFor="group-name">Name</Label><Input id="group-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Close friends" required maxLength={100} /></div><div><Label htmlFor="group-description">Description</Label><Textarea id="group-description" className="min-h-20" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional details" maxLength={500} /></div><div><Label htmlFor="group-color">Color</Label><select id="group-color" value={color} onChange={(event) => setColor(event.target.value as (typeof colors)[number])} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{colors.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}</select></div><Button type="submit" disabled={busy || !name.trim()} className="w-full">{busy ? "Creating…" : "Create group"} <Plus size={15} /></Button></div></form>;
}

export function GroupEditor({ group, contacts, selectedIds, adminMode = false, canDelete = true, sharedMode = false }: { group: Group; contacts: ContactOption[]; selectedIds: string[]; adminMode?: boolean; canDelete?: boolean; sharedMode?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [color, setColor] = useState<(typeof colors)[number]>(colors.includes(group.color as (typeof colors)[number]) ? group.color as (typeof colors)[number] : "blue");
  const [icon, setIcon] = useState<(typeof icons)[number]>(icons.includes(group.icon as (typeof icons)[number]) ? group.icon as (typeof icons)[number] : "users");
  const [selected, setSelected] = useState(selectedIds);
  const [busy, setBusy] = useState(false);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const endpoint = adminMode ? `/api/admin/groups/${group.id}` : `/api/groups/${group.id}`;
      const response = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, color, icon, contactIds: selected }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update group.");
      toast.success("Group updated."); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update group."); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!window.confirm(`Delete group “${group.name}”? Contacts in this group will not be deleted.`)) return;
    setBusy(true);
    try {
      const endpoint = adminMode ? `/api/admin/groups/${group.id}` : `/api/groups/${group.id}`;
      const response = await fetch(endpoint, { method: "DELETE" }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete group.");
      toast.success("Group deleted. Contacts are still in the member’s book."); router.replace(adminMode ? "/admin/groups" : "/groups"); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete group."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-5"><Card><CardHeader><CardTitle>Group details</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="group-name-edit">Name</Label><Input id="group-name-edit" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} /></div><div><Label htmlFor="group-color-edit">Color</Label><select id="group-color-edit" value={color} onChange={(event) => setColor(event.target.value as (typeof colors)[number])} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{colors.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}</select></div><div className="sm:col-span-2"><Label htmlFor="group-description-edit">Description</Label><Textarea id="group-description-edit" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} /></div><div><Label htmlFor="group-icon-edit">Icon</Label><select id="group-icon-edit" value={icon} onChange={(event) => setIcon(event.target.value as (typeof icons)[number])} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{icons.map((item) => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}</select></div></CardContent></Card>
    <Card><CardHeader><CardTitle>Group members <span className="font-normal text-[var(--muted)]">({selected.length})</span></CardTitle>{sharedMode ? <p className="text-[11px] text-[var(--muted)]">Editor access can remove contacts from this shared group. Only the owner can add new contacts.</p> : null}</CardHeader><CardContent>{contacts.length ? <div className="grid gap-2 sm:grid-cols-2">{contacts.map((contact) => <label key={contact.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] p-3 transition hover:bg-[var(--surface-subtle)]"><input type="checkbox" checked={selected.includes(contact.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))} className="size-4 accent-[var(--accent)]" /><span className="flex size-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span><span className="truncate text-xs font-medium">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</span></label>)}</div> : <p className="text-xs text-[var(--muted)]">Create contacts before adding them to a group.</p>}</CardContent></Card>
    <div className="flex flex-wrap justify-between gap-3">{canDelete ? <Button type="button" variant="destructive" onClick={remove} disabled={busy}><Trash2 size={15} /> Delete group</Button> : <span className="self-center text-[10px] text-[var(--muted)]">Only the owner can delete this group.</span>}<div className="flex gap-2"><Button type="button" variant="ghost" asChild><Link href={adminMode ? "/admin/groups" : "/groups"}>Cancel</Link></Button><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save group"}</Button></div></div>
  </form>;
}
