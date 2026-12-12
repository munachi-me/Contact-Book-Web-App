"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ContactRound, Download, LayoutGrid, List, Mail, MoreHorizontal, Pencil, Phone, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import type { listContacts } from "@/lib/contacts/repository";

export type ContactRow = Awaited<ReturnType<typeof listContacts>>["contacts"][number];

function contactName(contact: ContactRow) {
  return contact.displayName || [contact.firstName, contact.middleName, contact.lastName].filter(Boolean).join(" ");
}

export function ContactList({ contacts, groups, companies }: { contacts: ContactRow[]; groups: { id: string; name: string }[]; companies: { id: string; name: string }[] }) {
  const router = useRouter();
  const [view, setView] = useState<"list" | "grid">("list");
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState("");
  const [groupId, setGroupId] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ type: "one"; contact: ContactRow } | { type: "bulk" } | null>(null);
  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company.name])), [companies]);
  const allSelected = contacts.length > 0 && contacts.every((contact) => selected.includes(contact.id));
  const countSelected = selected.length;

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }
  function toggleAll() {
    setSelected(allSelected ? [] : contacts.map((contact) => contact.id));
  }
  async function favorite(contact: ContactRow) {
    try {
      const response = await fetch(`/api/contacts/${contact.id}/favorite`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: !contact.isFavorite }),
      });
      if (!response.ok) throw new Error("Could not update favorite.");
      router.refresh();
    } catch {
      toast.error("Could not update favorite.");
    }
  }
  async function deleteOne(contact: ContactRow) {
    setBusy(true);
    try {
      const response = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete contact.");
      toast.success("Contact deleted.");
      setConfirm(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete contact.");
    } finally {
      setBusy(false);
    }
  }
  function requestBulk() {
    if (!action || !selected.length) return;
    if ((action === "add-to-group" || action === "remove-from-group") && !groupId) {
      toast.error("Choose a group first.");
      return;
    }
    if (action === "delete") {
      setConfirm({ type: "bulk" });
      return;
    }
    void runBulk();
  }
  async function runBulk() {
    if (!action || !selected.length) return;
    setBusy(true);
    try {
      const response = await fetch("/api/contacts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selected, ...(groupId ? { groupId } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Bulk action failed.");
      toast.success(`${result.affected} contact${result.affected === 1 ? "" : "s"} updated.`);
      setSelected([]);
      setAction("");
      setConfirm(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bulk action failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!contacts.length) {
    return (
      <EmptyState
        icon={ContactRound}
        title="No contacts match this view"
        description="Try a different search or add someone to your contact book."
        action={<Button asChild size="sm"><Link href="/contacts/new">Add a contact</Link></Button>}
      />
    );
  }

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-[11.5px] text-ink-muted">
          <input type="checkbox" aria-label="Select all visible contacts" checked={allSelected} onChange={toggleAll} className="size-3.5 accent-[var(--brand-ink)]" />
          {countSelected ? <strong className="font-medium text-ink">{countSelected} selected</strong> : <span>{contacts.length} on this page</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {countSelected ? (
            <>
              <Select aria-label="Bulk action" value={action} onChange={(event) => setAction(event.target.value)} className="h-8 w-auto text-[11.5px]">
                <option value="">Bulk action…</option>
                <option value="favorite">Add to favorites</option>
                <option value="unfavorite">Remove from favorites</option>
                <option value="add-to-group">Add to group</option>
                <option value="remove-from-group">Remove from group</option>
                <option value="delete">Delete</option>
              </Select>
              {action.includes("group") ? (
                <Select aria-label="Choose group" value={groupId} onChange={(event) => setGroupId(event.target.value)} className="h-8 w-auto max-w-36 text-[11.5px]">
                  <option value="">Choose group</option>
                  {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </Select>
              ) : null}
              <Button size="sm" onClick={requestBulk} disabled={busy}>{busy ? "Applying…" : "Apply"}</Button>
              <Button asChild size="sm" variant="secondary">
                <a href={`/api/export?format=csv&ids=${encodeURIComponent(selected.join(","))}`}><Download size={13} /> Export</a>
              </Button>
            </>
          ) : null}
          <div className="inline-flex rounded-md border border-line bg-surface p-0.5">
            <button type="button" onClick={() => setView("list")} aria-label="List view" aria-pressed={view === "list"} className={cn("flex size-7 items-center justify-center rounded-[5px] transition", view === "list" ? "bg-surface-2 text-ink shadow-xs" : "text-ink-muted hover:text-ink")}>
              <List size={14} />
            </button>
            <button type="button" onClick={() => setView("grid")} aria-label="Grid view" aria-pressed={view === "grid"} className={cn("flex size-7 items-center justify-center rounded-[5px] transition", view === "grid" ? "bg-surface-2 text-ink shadow-xs" : "text-ink-muted hover:text-ink")}>
              <LayoutGrid size={14} />
            </button>
          </div>
        </div>
      </div>

      {view === "list" ? (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-line bg-surface shadow-xs md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-medium uppercase tracking-[0.07em] text-ink-muted">
                  <th className="w-9 px-3 py-2.5"></th>
                  <th className="px-2 py-2.5">Contact</th>
                  <th className="px-2 py-2.5">Company</th>
                  <th className="px-2 py-2.5">Phone</th>
                  <th className="px-2 py-2.5">Email</th>
                  <th className="px-2 py-2.5">Labels</th>
                  <th className="w-24 px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {contacts.map((contact) => {
                  const name = contactName(contact);
                  return (
                    <tr key={contact.id} className="group transition-colors hover:bg-surface-2/40">
                      <td className="px-3 py-2.5 align-middle">
                        <input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} className="size-3.5 accent-[var(--brand-ink)]" />
                      </td>
                      <td className="px-2 py-2.5">
                        <Link href={`/contacts/${contact.id}`} className="flex items-center gap-2.5">
                          <Avatar name={name} size="sm" />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <strong className="block max-w-44 truncate text-[12px] font-medium text-ink">{name}</strong>
                              {contact.isFavorite ? <Star size={10} className="fill-warning text-warning" /> : null}
                            </span>
                            <small className="block max-w-44 truncate text-[10.5px] text-ink-muted">{contact.jobTitle || "Contact"}</small>
                          </span>
                        </Link>
                      </td>
                      <td className="max-w-40 truncate px-2 py-2.5 text-[11.5px] text-ink-soft">{contact.companyId ? companyById.get(contact.companyId) || "—" : "—"}</td>
                      <td className="px-2 py-2.5 text-[11.5px] text-ink-soft">
                        {contact.phones[0]?.value ? <span className="flex items-center gap-1.5"><Phone size={11} className="text-ink-muted" />{contact.phones[0].value}</span> : <span className="text-ink-muted">—</span>}
                      </td>
                      <td className="max-w-44 truncate px-2 py-2.5 text-[11.5px] text-ink-soft">
                        {contact.emails[0]?.value ? <span className="flex items-center gap-1.5"><Mail size={11} className="text-ink-muted" />{contact.emails[0].value}</span> : <span className="text-ink-muted">—</span>}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex max-w-36 flex-wrap gap-1">
                          {contact.labels.slice(0, 2).map((label) => <Badge key={label} variant="neutral">{label}</Badge>)}
                          {contact.birthday ? <Badge variant="warning">Birthday</Badge> : null}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-0.5">
                          <Button type="button" variant="ghost" size="icon-sm" aria-label={contact.isFavorite ? "Remove favorite" : "Add favorite"} onClick={() => favorite(contact)}>
                            <Star size={13} className={contact.isFavorite ? "fill-warning text-warning" : ""} />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`}><MoreHorizontal size={14} /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild><Link href={`/contacts/${contact.id}`}><ArrowUpRight size={13} /> Open contact</Link></DropdownMenuItem>
                              <DropdownMenuItem asChild><Link href={`/contacts/${contact.id}/edit`}><Pencil size={13} /> Edit</Link></DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => setConfirm({ type: "one", contact })} className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger"><Trash2 size={13} /> Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 md:hidden">
            {contacts.map((contact) => {
              const name = contactName(contact);
              return (
                <div key={contact.id} className="rounded-lg border border-line bg-surface p-3 shadow-xs">
                  <div className="flex items-start gap-2.5">
                    <input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} className="mt-1.5 size-3.5 accent-[var(--brand-ink)]" />
                    <Avatar name={name} size="md" />
                    <Link href={`/contacts/${contact.id}`} className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink">{name}{contact.isFavorite ? <Star size={10} className="fill-warning text-warning" /> : null}</p>
                      <p className="truncate text-[10.5px] text-ink-muted">{contact.jobTitle || "Contact"}{contact.companyId ? ` · ${companyById.get(contact.companyId) || ""}` : ""}</p>
                    </Link>
                    <button type="button" onClick={() => favorite(contact)} aria-label="Toggle favorite" className="p-1 text-ink-muted"><Star size={14} className={contact.isFavorite ? "fill-warning text-warning" : ""} /></button>
                  </div>
                  <div className="mt-2.5 space-y-1 border-t border-line pt-2.5 text-[11px] text-ink-muted">
                    {contact.phones[0]?.value ? <p className="flex items-center gap-1.5"><Phone size={11} />{contact.phones[0].value}</p> : null}
                    {contact.emails[0]?.value ? <p className="flex items-center gap-1.5 truncate"><Mail size={11} />{contact.emails[0].value}</p> : null}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">{contact.labels.slice(0, 2).map((label) => <Badge key={label} variant="neutral">{label}</Badge>)}</div>
                    <div className="flex gap-1">
                      <Button asChild variant="ghost" size="xs"><Link href={`/contacts/${contact.id}/edit`}><Pencil size={12} /> Edit</Link></Button>
                      <Button variant="ghost" size="xs" onClick={() => setConfirm({ type: "one", contact })} aria-label="Delete contact"><Trash2 size={12} /></Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {contacts.map((contact) => {
            const name = contactName(contact);
            return (
              <article key={contact.id} className="rounded-lg border border-line bg-surface p-3.5 shadow-xs transition-colors hover:border-line-strong">
                <div className="flex items-start gap-2.5">
                  <input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} className="mt-1.5 size-3.5 accent-[var(--brand-ink)]" />
                  <Avatar name={name} size="md" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/contacts/${contact.id}`} className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink hover:text-brand-ink">
                      {name}{contact.isFavorite ? <Star size={10} className="shrink-0 fill-warning text-warning" /> : null}
                    </Link>
                    <p className="truncate text-[10.5px] text-ink-muted">{contact.jobTitle || "Contact"}</p>
                    <p className="truncate text-[10.5px] text-ink-muted">{contact.companyId ? companyById.get(contact.companyId) || "—" : "Independent"}</p>
                  </div>
                  <button type="button" onClick={() => favorite(contact)} aria-label="Toggle favorite" className="p-1 text-ink-muted"><Star size={14} className={contact.isFavorite ? "fill-warning text-warning" : ""} /></button>
                </div>
                <div className="mt-3 space-y-1 border-t border-line pt-2.5 text-[11px] text-ink-muted">
                  {contact.phones[0]?.value ? <p className="flex items-center gap-1.5"><Phone size={11} />{contact.phones[0].value}</p> : <p className="flex items-center gap-1.5"><Phone size={11} />No phone</p>}
                  {contact.emails[0]?.value ? <p className="flex items-center gap-1.5 truncate"><Mail size={11} />{contact.emails[0].value}</p> : <p className="flex items-center gap-1.5"><Mail size={11} />No email</p>}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">{contact.labels.slice(0, 2).map((label) => <Badge key={label} variant="neutral">{label}</Badge>)}</div>
                  <Button asChild variant="ghost" size="xs"><Link href={`/contacts/${contact.id}`}>Open <ArrowUpRight size={11} /></Link></Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.type === "one") void deleteOne(confirm.contact);
          else void runBulk();
        }}
        title={confirm?.type === "one" ? `Delete ${contactName(confirm.contact)}?` : `Delete ${selected.length} selected contact${selected.length === 1 ? "" : "s"}?`}
        description="The contact record, its details and any associated images will be permanently removed. This cannot be undone."
        confirmLabel="Delete permanently"
        destructive
        loading={busy}
      />
    </div>
  );
}
