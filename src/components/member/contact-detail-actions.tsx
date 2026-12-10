"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Heart, Pencil, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type Permission = "owner" | "viewer" | "editor";

export function ContactDetailActions({ contactId, contactName, permission, isFavorite }: { contactId: string; contactName: string; permission: Permission; isFavorite: boolean }) {
  const router = useRouter();
  const isOwner = permission === "owner";
  const [shareOpen, setShareOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [level, setLevel] = useState<"viewer" | "editor">("viewer");
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [busy, setBusy] = useState(false);

  async function favorite() {
    try {
      const response = await fetch(`/api/contacts/${contactId}/favorite`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isFavorite: !isFavorite }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update favorite.");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update favorite."); }
  }
  async function remove() {
    if (!window.confirm(`Delete ${contactName}? This cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/contacts/${contactId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete contact.");
      toast.success("Contact deleted.");
      router.replace("/contacts");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete contact."); }
  }
  async function share() {
    setBusy(true);
    try {
      const response = await fetch("/api/sharing/invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, resourceType: "contact", resourceId: contactId, permission: level }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create invitation.");
      toast.success("Invitation is ready in the recipient's Contact Book inbox.");
      setEmail(""); setShareOpen(false); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create invitation."); }
    finally { setBusy(false); }
  }
  async function addNote() {
    setBusy(true);
    try {
      const response = await fetch(`/api/contacts/${contactId}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: note, visibility }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save note.");
      toast.success(visibility === "private" ? "Private note saved." : "Shared note saved.");
      setNote(""); setNoteOpen(false); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save note."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="secondary"><Link href="/contacts"><ArrowLeft size={15} /> Back to contacts</Link></Button>
      {permission !== "viewer" ? <Button asChild variant="secondary"><Link href={`/contacts/${contactId}/edit`}><Pencil size={15} /> Edit</Link></Button> : null}
      {isOwner ? <Button type="button" variant="secondary" onClick={favorite}><Heart size={15} className={isFavorite ? "fill-rose-500 text-rose-500" : ""} /> {isFavorite ? "Favorited" : "Favorite"}</Button> : null}
      {isOwner ? <Button type="button" variant="secondary" onClick={() => setShareOpen((value) => !value)}><Share2 size={15} /> Share</Button> : null}
      {isOwner ? <Button type="button" variant="destructive" onClick={remove}><Trash2 size={15} /> Delete</Button> : null}
    </div>
    {isOwner && shareOpen ? <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Share this contact</h2><Badge variant="blue">Invitation only</Badge></div><div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px_auto]"><div><Label htmlFor="share-email">Member email</Label><Input id="share-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" required /></div><div><Label htmlFor="share-level">Permission</Label><select id="share-level" value={level} onChange={(event) => setLevel(event.target.value as "viewer" | "editor")} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"><option value="viewer">Can view</option><option value="editor">Can edit</option></select></div><div className="flex items-end"><Button type="button" onClick={share} disabled={busy || !email}>{busy ? "Sending…" : "Invite"}</Button></div></div><p className="mt-2 text-[10px] text-[var(--muted)]">No email is sent. The invitation appears in the matching member account.</p></section> : null}
    {isOwner ? <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold">Notes</h2><p className="mt-1 text-[10px] text-[var(--muted)]">Private notes are never shared automatically.</p></div><Button type="button" size="sm" variant="secondary" onClick={() => setNoteOpen((value) => !value)}>Add note</Button></div>{noteOpen ? <div className="mt-4 space-y-3"><Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="A detail worth remembering…" maxLength={10000} /><div className="flex flex-wrap items-center justify-between gap-2"><select value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "shared")} className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"><option value="private">Private to me</option><option value="shared">Visible to people I share with</option></select><Button size="sm" onClick={addNote} disabled={busy || !note.trim()}>{busy ? "Saving…" : "Save note"}</Button></div></div> : null}</section> : null}
  </div>;
}
