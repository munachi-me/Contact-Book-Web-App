"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, NotebookPen, Pencil, Share2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Permission = "owner" | "viewer" | "editor";

export function ContactDetailActions({ contactId, contactName, permission, isFavorite }: { contactId: string; contactName: string; permission: Permission; isFavorite: boolean }) {
  const router = useRouter();
  const isOwner = permission === "owner";
  const canEdit = permission !== "viewer";
  const [shareOpen, setShareOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [level, setLevel] = useState<"viewer" | "editor">("viewer");
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [busy, setBusy] = useState(false);

  async function favorite() {
    try {
      const response = await fetch(`/api/contacts/${contactId}/favorite`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isFavorite: !isFavorite }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update favorite.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update favorite.");
    }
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
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete contact.");
    }
  }
  async function share() {
    setBusy(true);
    try {
      const response = await fetch("/api/sharing/invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, resourceType: "contact", resourceId: contactId, permission: level, expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create invitation.");
      toast.success("Invitation is ready in the recipient's Contact Book inbox.");
      setEmail("");
      setShareOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create invitation.");
    } finally {
      setBusy(false);
    }
  }
  async function addNote() {
    setBusy(true);
    try {
      const response = await fetch(`/api/contacts/${contactId}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: note, visibility }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save note.");
      toast.success(visibility === "private" ? "Private note saved." : "Shared note saved.");
      setNote("");
      setNoteOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save note.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="secondary" size="sm"><Link href="/contacts"><ArrowLeft size={13} /> Contacts</Link></Button>
        {canEdit ? <Button asChild size="sm"><Link href={`/contacts/${contactId}/edit`}><Pencil size={13} /> Edit</Link></Button> : null}
        {isOwner ? <Button type="button" variant="secondary" size="sm" onClick={favorite}><Star size={13} className={isFavorite ? "fill-warning text-warning" : ""} /> {isFavorite ? "Favorited" : "Favorite"}</Button> : null}
        {isOwner ? <Button type="button" variant="secondary" size="sm" onClick={() => setShareOpen(true)}><Share2 size={13} /> Share</Button> : null}
        {isOwner ? <Button type="button" variant="secondary" size="sm" onClick={() => setNoteOpen(true)}><NotebookPen size={13} /> Add note</Button> : null}
        {isOwner ? <Button type="button" variant="ghost" size="icon-sm" onClick={remove} aria-label="Delete contact"><Trash2 size={14} className="text-ink-muted" /></Button> : null}
      </div>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Share this contact</DialogTitle>
            <DialogDescription>Invite a registered member. No email is sent; the invitation appears in their inbox.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Field label="Member email" htmlFor="share-email">
              <Input id="share-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" />
            </Field>
            <Field label="Permission" htmlFor="share-level">
              <Select id="share-level" value={level} onChange={(event) => setLevel(event.target.value as "viewer" | "editor")}>
                <option value="viewer">Can view</option>
                <option value="editor">Can edit</option>
              </Select>
            </Field>
            <Field label="Access expires" htmlFor="share-expiry" hint="Optional. Leave blank for ongoing access.">
              <Input id="share-expiry" type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
            </Field>
            <div className="flex items-start gap-2 rounded-md border border-line bg-surface-2/50 px-2.5 py-2 text-[10.5px] leading-4 text-ink-muted">
              <Badge variant="brand" className="shrink-0">Invitation only</Badge>
              Private notes never travel with a share.
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setShareOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={share} disabled={busy || !email}>{busy ? <><Loader2 size={13} className="animate-spin" /> Sending…</> : "Send invitation"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Add a note</DialogTitle>
            <DialogDescription>Private notes are only visible to you. Shared notes are visible to people you share this contact with.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <Field label="Note" htmlFor="note-content">
              <Textarea id="note-content" value={note} onChange={(event) => setNote(event.target.value)} placeholder="A detail worth remembering…" maxLength={10000} />
            </Field>
            <Field label="Visibility" htmlFor="note-visibility">
              <Select id="note-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "shared")}>
                <option value="private">Private to me</option>
                <option value="shared">Visible to people I share with</option>
              </Select>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setNoteOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={addNote} disabled={busy || !note.trim()}>{busy ? "Saving…" : "Save note"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
