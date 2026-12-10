"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ContactRound, Download, Heart, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { listContacts } from "@/lib/contacts/repository";

export type ContactRow = Awaited<ReturnType<typeof listContacts>>["contacts"][number];

export function ContactList({ contacts, groups, companies }: { contacts: ContactRow[]; groups: { id: string; name: string }[]; companies: { id: string; name: string }[] }) {
  const router = useRouter();
  const [view, setView] = useState<"list" | "grid">("list");
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState("");
  const [groupId, setGroupId] = useState("");
  const [busy, setBusy] = useState(false);
  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company.name])), [companies]);
  const allSelected = contacts.length > 0 && contacts.every((contact) => selected.includes(contact.id));
  const countSelected = selected.length;

  function toggle(id: string) { setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); }
  function toggleAll() { setSelected(allSelected ? [] : contacts.map((contact) => contact.id)); }
  async function favorite(contact: ContactRow) {
    try {
      const response = await fetch(`/api/contacts/${contact.id}/favorite`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isFavorite: !contact.isFavorite }) });
      if (!response.ok) throw new Error("Could not update favorite.");
      router.refresh();
    } catch { toast.error("Could not update favorite."); }
  }
  async function deleteOne(contact: ContactRow) {
    if (!window.confirm(`Delete ${contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}? This cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete contact.");
      toast.success("Contact deleted.");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete contact."); }
  }
  async function runBulk() {
    if (!action || !selected.length) return;
    if (action === "add-to-group" || action === "remove-from-group") {
      if (!groupId) return toast.error("Choose a group first.");
    }
    if (action === "delete" && !window.confirm(`Delete ${selected.length} selected contact${selected.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const response = await fetch("/api/contacts/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ids: selected, ...(groupId ? { groupId } : {}) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Bulk action failed.");
      toast.success(`${result.affected} contact${result.affected === 1 ? "" : "s"} updated.`);
      setSelected([]);
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Bulk action failed."); }
    finally { setBusy(false); }
  }

  if (!contacts.length) return <EmptyState icon={ContactRound} title="No contacts match this view" description="Try a different search or add someone to your contact book." action={<Button asChild size="sm"><Link href="/contacts/new">Add a contact</Link></Button>} />;

  return <div>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-[var(--muted)]"><input type="checkbox" aria-label="Select all visible contacts" checked={allSelected} onChange={toggleAll} className="size-4 accent-[var(--accent)]" />{countSelected ? <strong className="text-[var(--text)]">{countSelected} selected</strong> : <span>{contacts.length} on this page</span>}</div>
      <div className="flex flex-wrap items-center gap-2">
        {countSelected ? <><select aria-label="Bulk action" value={action} onChange={(event) => setAction(event.target.value)} className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"><option value="">Bulk action…</option><option value="favorite">Add to favorites</option><option value="unfavorite">Remove from favorites</option><option value="add-to-group">Add to group</option><option value="remove-from-group">Remove from group</option><option value="delete">Delete</option></select>{action.includes("group") ? <select aria-label="Choose group" value={groupId} onChange={(event) => setGroupId(event.target.value)} className="h-9 max-w-36 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"><option value="">Choose group</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select> : null}<Button size="sm" onClick={runBulk} disabled={busy}>{busy ? "Applying…" : "Apply"}</Button><Button asChild size="sm" variant="secondary"><a href={`/api/export?format=csv&ids=${encodeURIComponent(selected.join(","))}`}><Download size={14} /> Export selected</a></Button></> : null}
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1"><button type="button" onClick={() => setView("list")} className={`rounded-md px-3 py-1.5 text-[11px] font-semibold ${view === "list" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)] hover:text-[var(--text)]"}`}>List</button><button type="button" onClick={() => setView("grid")} className={`rounded-md px-3 py-1.5 text-[11px] font-semibold ${view === "grid" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)] hover:text-[var(--text)]"}`}>Grid</button></div>
      </div>
    </div>
    {view === "list" ? <div className="table-scroll rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]"><table className="w-full border-collapse text-left"><thead><tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]"><th className="w-10 px-4 py-3"></th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Company</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{contacts.map((contact) => <tr key={contact.id} className="group transition hover:bg-[var(--surface-subtle)]"><td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${contact.displayName || contact.firstName}`} checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} className="size-4 accent-[var(--accent)]" /></td><td className="px-4 py-3"><Link href={`/contacts/${contact.id}`} className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span><span className="min-w-0"><strong className="block max-w-52 truncate text-xs font-semibold">{contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ")}</strong><small className="block max-w-48 truncate text-[10px] text-[var(--muted)]">{contact.jobTitle || "Contact"}</small></span></Link></td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.phones[0]?.value || "—"}{contact.phones.length > 1 ? <small className="ml-1">+{contact.phones.length - 1}</small> : null}</td><td className="max-w-52 truncate px-4 py-3 text-xs text-[var(--muted)]">{contact.emails[0]?.value || "—"}</td><td className="px-4 py-3 text-xs text-[var(--muted)]">{contact.companyId ? companyById.get(contact.companyId) || "—" : "—"}</td><td className="px-4 py-3"><div className="flex justify-end gap-1"><Button type="button" variant="ghost" size="icon" aria-label={contact.isFavorite ? "Remove favorite" : "Add favorite"} onClick={() => favorite(contact)}><Heart size={15} className={contact.isFavorite ? "fill-rose-500 text-rose-500" : ""} /></Button><Button asChild variant="ghost" size="icon" aria-label="Edit contact"><Link href={`/contacts/${contact.id}/edit`}><Pencil size={15} /></Link></Button><Button type="button" variant="ghost" size="icon" aria-label="Delete contact" onClick={() => deleteOne(contact)}><Trash2 size={15} /></Button><Button asChild variant="ghost" size="icon" aria-label="Open contact"><Link href={`/contacts/${contact.id}`}><ArrowUpRight size={15} /></Link></Button></div></td></tr>)}</tbody></table></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{contacts.map((contact) => <article key={contact.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] transition hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]"><div className="flex items-start gap-3"><input type="checkbox" aria-label={`Select ${contact.displayName || contact.firstName}`} checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} className="mt-1 size-4 accent-[var(--accent)]" /><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">{contact.firstName[0]}{contact.lastName?.[0] ?? ""}</span><div className="min-w-0 flex-1"><Link href={`/contacts/${contact.id}`} className="block truncate text-sm font-semibold hover:text-[var(--accent)]">{contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ")}</Link><p className="mt-1 truncate text-[11px] text-[var(--muted)]">{contact.jobTitle || "Contact"}{contact.companyId && companyById.get(contact.companyId) ? ` · ${companyById.get(contact.companyId)}` : ""}</p></div><Button type="button" variant="ghost" size="icon" aria-label="Favorite" onClick={() => favorite(contact)}><Heart size={15} className={contact.isFavorite ? "fill-rose-500 text-rose-500" : ""} /></Button></div><div className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]"><p>{contact.phones[0]?.value || "No phone number"}</p><p className="truncate">{contact.emails[0]?.value || "No email address"}</p></div><div className="mt-3 flex flex-wrap items-center gap-1.5">{contact.birthday ? <Badge variant="amber">Birthday {contact.birthday.slice(5)}</Badge> : null}{contact.labels.slice(0, 2).map((label) => <Badge key={label}>{label}</Badge>)}<Button asChild variant="ghost" size="sm" className="ml-auto"><Link href={`/contacts/${contact.id}`}>Open <ArrowUpRight size={13} /></Link></Button></div></article>)}</div>}
  </div>;
}
