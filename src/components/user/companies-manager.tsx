"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, BriefcaseBusiness, Globe2, MoreHorizontal, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";

type CompanyRow = { id: string; name: string; industry: string | null; website: string | null; city: string | null; country: string | null; contactsCount: number };

export function CompaniesManager({ rows }: { rows: CompanyRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("name");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((company) => !q || `${company.name} ${company.industry ?? ""} ${company.city ?? ""} ${company.country ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => sort === "contacts" ? b.contactsCount - a.contactsCount : a.name.localeCompare(b.name));
  }, [rows, query, sort]);

  const allSelected = visible.length > 0 && visible.every((company) => selected.includes(company.id));

  async function remove(ids: string[]) {
    setBusy(true);
    let removed = 0;
    for (const id of ids) {
      const response = await fetch(`/api/companies/${id}`, { method: "DELETE" });
      if (response.ok) removed += 1;
    }
    setBusy(false);
    setConfirm(null);
    setSelected([]);
    if (removed) toast.success(`${removed} compan${removed === 1 ? "y" : "ies"} deleted.`);
    if (removed !== ids.length) toast.error("Some companies could not be deleted.");
    router.refresh();
  }

  if (!rows.length) {
    return <EmptyState icon={BriefcaseBusiness} title="No companies yet" description="Create a company record and associate contacts with it." />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies…" className="h-8 pl-8 text-[12px]" aria-label="Search companies" />
        </div>
        <Select value={sort} onChange={(event) => setSort(event.target.value)} className="h-8 w-auto text-[12px]" aria-label="Sort companies">
          <option value="name">Name A–Z</option>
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
              <th className="w-10 px-3 py-2.5"><Checkbox aria-label="Select all companies" checked={allSelected} onChange={(event) => setSelected(event.target.checked ? visible.map((company) => company.id) : [])} /></th>
              <th className="px-3 py-2.5">Company</th>
              <th className="px-3 py-2.5">Location</th>
              <th className="px-3 py-2.5">Contacts</th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {visible.map((company) => (
              <tr key={company.id} className="group border-b border-line last:border-0 hover:bg-surface-2/50">
                <td className="px-3 py-2.5"><Checkbox aria-label={`Select ${company.name}`} checked={selected.includes(company.id)} onChange={() => setSelected((current) => current.includes(company.id) ? current.filter((id) => id !== company.id) : [...current, company.id])} /></td>
                <td className="px-3 py-2.5">
                  <Link href={`/companies/${company.id}`} className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><BriefcaseBusiness size={13} /></span>
                    <span className="min-w-0"><strong className="block truncate text-[12px] font-medium text-ink">{company.name}</strong><small className="block truncate text-[10.5px] text-ink-muted">{company.industry || "Organization"}</small></span>
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-[11px] text-ink-muted">{[company.city, company.country].filter(Boolean).join(", ") || "—"}{company.website ? <span className="mt-0.5 flex items-center gap-1 text-[10px] text-brand-ink"><Globe2 size={9} />{company.website.replace(/^https?:\/\//, "")}</span> : null}</td>
                <td className="px-3 py-2.5"><Badge variant="neutral">{company.contactsCount} contacts</Badge></td>
                <td className="px-3 py-2.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${company.name}`}><MoreHorizontal size={14} /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild><Link href={`/companies/${company.id}`}><ArrowUpRight size={13} /> Open company</Link></DropdownMenuItem>
                      <DropdownMenuItem asChild><Link href={`/companies/${company.id}`}><Pencil size={13} /> Edit company</Link></DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setConfirm([company.id])} className="text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger"><Trash2 size={13} /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 sm:hidden">
        {visible.map((company) => (
          <div key={company.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-3">
            <Checkbox aria-label={`Select ${company.name}`} checked={selected.includes(company.id)} onChange={() => setSelected((current) => current.includes(company.id) ? current.filter((id) => id !== company.id) : [...current, company.id])} />
            <Link href={`/companies/${company.id}`} className="min-w-0 flex-1"><p className="truncate text-[12.5px] font-medium">{company.name}</p><p className="truncate text-[10.5px] text-ink-muted">{company.industry || "Organization"} · {company.contactsCount} contacts</p></Link>
            <Button variant="ghost" size="icon-sm" onClick={() => setConfirm([company.id])} aria-label={`Delete ${company.name}`}><Trash2 size={13} className="text-danger" /></Button>
          </div>
        ))}
      </div>

      {!visible.length ? <EmptyState icon={Search} title="No companies match" description="Try a different search." action={<Button variant="secondary" size="sm" onClick={() => setQuery("")}>Clear search</Button>} /> : null}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        onConfirm={() => confirm && void remove(confirm)}
        title={`Delete ${confirm?.length === 1 ? "this company" : `${confirm?.length ?? 0} companies`}?`}
        description="The company records will be removed. Associated contacts remain in your directory without a company."
        confirmLabel="Delete company"
        destructive
        loading={busy}
      />
    </div>
  );
}
