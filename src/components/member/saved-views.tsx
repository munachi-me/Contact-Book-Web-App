"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type SavedView = { id: string; name: string; filters: Record<string, string | boolean | number | null>; isPinned: boolean };

function viewHref(filters: Record<string, string | boolean | number | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === "" || value === false) continue;
    params.set(key, String(value));
  }
  return `/contacts${params.size ? `?${params.toString()}` : ""}`;
}

export function SavedViews({ views, currentFilters }: { views: SavedView[]; currentFilters: Record<string, string | boolean | number | null> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const [renaming, setRenaming] = useState<SavedView | null>(null);
  const [renameValue, setRenameValue] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("save");
    try {
      const response = await fetch("/api/saved-views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, filters: currentFilters }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this view.");
      toast.success("View saved.");
      setOpen(false);
      setName("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this view.");
    } finally {
      setBusy("");
    }
  }

  function openRename(view: SavedView) {
    setRenaming(view);
    setRenameValue(view.name);
  }

  async function saveRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renaming || !renameValue.trim() || renameValue.trim() === renaming.name) { setRenaming(null); return; }
    setBusy(renaming.id);
    try {
      const response = await fetch(`/api/saved-views/${renaming.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: renameValue.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not rename this view.");
      toast.success("View renamed.");
      setRenaming(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rename this view.");
    } finally {
      setBusy("");
    }
  }

  async function remove(view: SavedView) {
    if (!window.confirm(`Delete the saved view “${view.name}”?`)) return;
    setBusy(view.id);
    try {
      const response = await fetch(`/api/saved-views/${view.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete this view.");
      toast.success("View deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this view.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-ink-muted"><Bookmark size={11} /> Saved views</span>
      {views.map((view) => (
        <span key={view.id} className="inline-flex items-center overflow-hidden rounded-md border border-line bg-surface text-[10.5px]">
          <Link href={viewHref(view.filters)} className="px-2 py-1 font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink">{view.name}</Link>
          <button type="button" onClick={() => openRename(view)} disabled={busy === view.id} className="border-l border-line px-1.5 py-1 text-ink-muted hover:bg-surface-2" aria-label={`Rename ${view.name}`}>Rename</button>
          <button type="button" onClick={() => remove(view)} disabled={busy === view.id} className="border-l border-line px-1.5 py-1 text-danger hover:bg-danger-soft" aria-label={`Delete ${view.name}`}><Trash2 size={10} /></button>
        </span>
      ))}
      {!views.length ? <span className="text-[10.5px] text-ink-muted">Save your frequent filters for one-click access.</span> : null}
      <Button type="button" variant="ghost" size="xs" onClick={() => setOpen(true)}><Plus size={11} /> Save current view</Button>
      {Object.values(currentFilters).some(Boolean) ? <Badge variant="brand">Filtered</Badge> : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Save this view</DialogTitle></DialogHeader>
          <form onSubmit={save}>
            <DialogBody>
              <Input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Clients needing follow-up" required maxLength={80} aria-label="Saved view name" />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy === "save"}>{busy === "save" ? "Saving…" : "Save view"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!renaming} onOpenChange={(next) => { if (!next) setRenaming(null); }}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Rename saved view</DialogTitle></DialogHeader>
          <form onSubmit={saveRename}>
            <DialogBody>
              <Input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)} required maxLength={80} aria-label="Saved view name" />
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRenaming(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={!!renaming && busy === renaming.id}>{renaming && busy === renaming.id ? "Saving…" : "Rename"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
