"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, MoreHorizontal, Pencil, Search, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";

type GroupRow = { id: string; name: string; description: string | null; color: string; icon: string | null; createdAt: Date; contactCount: number };

export function GroupsManager({ rows }: { rows: GroupRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("name");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((group) => !q || `${group.name} ${group.description ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => sort === "contacts" ? b.contactCount - a.contactCount : sort === "newest" ? +new Date(b.createdAt) - +new Date(a.createdAt) : a.name.localeCompare(b.name));
  }, [rows, query, sort]);

  const allSelected = visible.length > 0 && visible.every((group) => selected.includes(group.id));

  async function remove(ids: string[]) {
    setBusy(true);
    let removed = 0;
    for (const id of ids) {
      const response = await fetch(`/api/groups/${id}`, { method: "DELETE" });
      if (response.ok) removed += 1;
    }
    setBusy(false);
    setConfirm(null);
    setSelected([]);
    if (removed) toast.success(`${removed} group${removed === 1 ? "" : "s"} deleted.`);
    if (removed !== ids.length) toast.error("Some groups could not be deleted.");
    router.refresh();
  }

  if (!rows.length) {
    return <EmptyState icon={UsersRound} title="Start a group" description="Create a group for close friends, colleagues, or any collection that makes sense to you." />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search groups…" className="h-8 pl-8 text-[12px]" aria-label="Search groups" />
        </div>
        <Select value={sort} onChange={(event) => setSort(event.target.value)} className="h-8 w-auto text-[12px]" aria-label="Sort groups">
          <option value="name">Name A–Z</option>
          <option value="newest">Newest first</option>
          <option value="contacts">Most contacts</option>
        </Select>
      </div>

      {selected.length ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand/25 bg-brand-soft px-3 py-2">
          <span className="text-[11.5px] font-semibold text-brand-strong">{selected.length} selected</span>
          <Button size="xs" variant="destructive" className="ml-auto" onClick={() => setConfirm(selected)}>Delete</Button>
          <button onClick={() => setSelected([])} className="text-[11px] text-brand-strong hover:underline">Clear</button>
        </div>
      ) : null}

      <div className="hidden overflow-hidden rounded-xl border border-line bg-surface shadow-xs sm:block">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.06em] text-faint">
              <th className="w-10 px-3 py-2.5"><Checkbox aria-label="Select all groups" checked={allSelected} onChange={(event) => setSelected(event.target.checked ? visible.map((group) => group.id) : [])} /></th>
              <th className="px-3 py-2.5">Group</th>
              <th className="px-3 py-2.5">Contacts</th>
              <th className="px-3 py-2.5">Created</th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {visible.map((group) => (
              <tr key={group.id} className="group border-b border-line last:border-0 hover:bg-surface-2/50">
                <td className="px-3 py-2.5"><Checkbox aria-label={`Select ${group.name}`} checked={selected.includes(group.id)} onChange={() => setSelected((current) => current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id])} /></td>
                <td className="px-3 py-2.5">
                  <Link href={`/groups/${group.id}`} className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><UsersRound size={13} /></span>
                    <span className="min-w-0"><strong className="block truncate text-[12px] font-medium text-ink">{group.name}</strong><small className="block max-w-[360px] truncate text-[10.5px] text-ink-muted">{group.description || "No description"}</small></span>
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-[11.5px] text-ink-muted"><Badge variant="neutral">{group.contactCount} contacts</Badge></td>
                <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-ink-muted">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(group.createdAt)}</td>
                <td className="px-3 py-2.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${group.name}`}><MoreHorizontal size={14} /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild><Link href={`/groups/${group.id}`}><ArrowUpRight size={13} /> Open group</Link></DropdownMenuItem>
                      <DropdownMenuItem asChild><Link href={`/groups/${group.id}`}><Pencil size={13} /> Edit group</Link></DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setConfirm([group.id])} className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger"><Trash2 size={13} /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 sm:hidden">
        {visible.map((group) => (
          <div key={group.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-3">
            <Checkbox aria-label={`Select ${group.name}`} checked={selected.includes(group.id)} onChange={() => setSelected((current) => current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id])} />
            <Link href={`/groups/${group.id}`} className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-medium">{group.name}</p><p className="truncate text-[10.5px] text-ink-muted">{group.contactCount} contacts · {group.description || "No description"}</p></Link>
            <Button variant="ghost" size="icon-sm" onClick={() => setConfirm([group.id])} aria-label={`Delete ${group.name}`}><Trash2 size={13} className="text-danger" /></Button>
          </div>
        ))}
      </div>

      {!visible.length ? <EmptyState icon={Search} title="No groups match" description="Try a different search." action={<Button variant="secondary" size="sm" onClick={() => setQuery("")}>Clear search</Button>} /> : null}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        onConfirm={() => confirm && void remove(confirm)}
        title={`Delete ${confirm?.length === 1 ? "this group" : `${confirm?.length ?? 0} groups`}?`}
        description="The groups will be removed. Contacts inside them are not deleted and remain in your directory."
        confirmLabel="Delete group"
        destructive
        loading={busy}
      />
    </div>
  );
}
