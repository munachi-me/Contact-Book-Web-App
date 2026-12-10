"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Note = { id: string; contactId: string; content: string; visibility: "private" | "shared"; createdAt: string; updatedAt: string; contactName: string | null; contactFirstName: string; contactLastName: string | null };
type ContactOption = { id: string; name: string };
const PAGE_SIZE = 25;

export function MemberNotesManager({ memberId, contacts }: { memberId: string; contacts: ContactOption[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [contactId, setContactId] = useState(contacts[0]?.id ?? "");
  const [newContent, setNewContent] = useState("");
  const [newVisibility, setNewVisibility] = useState<"private" | "shared">("private");

  const load = useCallback(async (targetPage: number) => {
    try {
      const response = await fetch(`/api/admin/members/${memberId}/notes?page=${targetPage}&pageSize=${PAGE_SIZE}`, { cache: "no-store" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load notes.");
      setNotes(data.notes); setTotal(data.total); setPage(data.page);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load notes."); }
    finally { setLoading(false); }
  }, [memberId]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(1); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function createNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!contactId) return toast.error("Select a contact first.");
    setBusyId("new");
    try {
      const response = await fetch(`/api/admin/members/${memberId}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId, content: newContent, visibility: newVisibility }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not create note.");
      setNewContent(""); toast.success("Note created."); setLoading(true); await load(1); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create note."); }
    finally { setBusyId(""); }
  }
  async function saveNote(note: Note) {
    setBusyId(note.id);
    try {
      const response = await fetch(`/api/admin/notes/${note.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: note.content, visibility: note.visibility }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not update note.");
      toast.success("Note updated."); setLoading(true); await load(page);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update note."); }
    finally { setBusyId(""); }
  }
  async function deleteNote(note: Note) {
    if (!window.confirm(`Delete this ${note.visibility} note for ${note.contactName || note.contactFirstName}? This cannot be undone.`)) return;
    setBusyId(note.id);
    try {
      const response = await fetch(`/api/admin/notes/${note.id}`, { method: "DELETE" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete note.");
      toast.success("Note deleted."); setLoading(true); await load(page); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete note."); }
    finally { setBusyId(""); }
  }
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return <div className="space-y-5">
    <Card className="border-amber-200 dark:border-amber-900"><CardHeader><div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"><LockKeyhole size={16} /></span><div><CardTitle>Private member notes</CardTitle><p className="mt-1 text-xs leading-5 text-[var(--muted)]">Administrator access is explicitly privileged. Reading this list and each sensitive change is recorded in the audit log.</p></div></div></CardHeader></Card>
    <Card><CardHeader><CardTitle>Add a note</CardTitle><p className="text-xs text-[var(--muted)]">Notes are attached to this member’s own contact record.</p></CardHeader><CardContent><form onSubmit={createNote} className="space-y-3"><div className="grid gap-3 sm:grid-cols-[1fr_180px]"><div><Label htmlFor="note-contact">Contact</Label><select id="note-contact" value={contactId} onChange={(event) => setContactId(event.target.value)} required disabled={!contacts.length} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}</select></div><div><Label htmlFor="note-visibility">Visibility</Label><select id="note-visibility" value={newVisibility} onChange={(event) => setNewVisibility(event.target.value as "private" | "shared")} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"><option value="private">Private</option><option value="shared">Shared</option></select></div></div><Textarea aria-label="New note" value={newContent} onChange={(event) => setNewContent(event.target.value)} required minLength={1} maxLength={10000} placeholder="Write a note…" /><Button type="submit" size="sm" disabled={busyId === "new" || !contacts.length || !newContent.trim()}>{busyId === "new" ? "Saving…" : "Add note"}<Plus size={14} /></Button></form>{!contacts.length ? <p className="mt-3 text-xs text-[var(--muted)]">Create a contact for this member before adding notes.</p> : null}</CardContent></Card>
    <div className="space-y-3">{loading ? <Card className="p-8 text-center text-xs text-[var(--muted)]"><RefreshCw size={15} className="mx-auto mb-2 animate-spin" />Loading notes…</Card> : notes.length ? notes.map((note) => <Card key={note.id} className="p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold">{note.contactName || [note.contactFirstName, note.contactLastName].filter(Boolean).join(" ")}</p><p className="mt-1 text-[10px] text-[var(--muted)]">Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(note.updatedAt))}</p></div><Badge variant={note.visibility === "private" ? "amber" : "blue"}>{note.visibility}</Badge></div><Textarea aria-label={`Note for ${note.contactName || note.contactFirstName}`} value={note.content} onChange={(event) => setNotes((current) => current.map((item) => item.id === note.id ? { ...item, content: event.target.value } : item))} maxLength={10000} /><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><label className="flex items-center gap-2 text-[11px] text-[var(--muted)]">Visibility<select value={note.visibility} onChange={(event) => setNotes((current) => current.map((item) => item.id === note.id ? { ...item, visibility: event.target.value as "private" | "shared" } : item))} className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2"><option value="private">Private</option><option value="shared">Shared</option></select></label><div className="flex gap-2"><Button type="button" size="sm" variant="destructive" onClick={() => deleteNote(note)} disabled={busyId === note.id}><Trash2 size={13} /> Delete</Button><Button type="button" size="sm" onClick={() => saveNote(note)} disabled={busyId === note.id}>{busyId === note.id ? "Saving…" : "Save"}<Save size={13} /></Button></div></div></Card>) : <Card className="p-8 text-center text-xs text-[var(--muted)]">No notes have been added for this member.</Card>}</div>
    {totalPages > 1 ? <div className="flex items-center justify-between text-xs text-[var(--muted)]"><span>{total} notes · page {page} of {totalPages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => load(page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => load(page + 1)}>Next</Button></div></div> : null}
  </div>;
}
