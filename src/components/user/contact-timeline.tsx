"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";

type TimelineEntry = { id: string; ownerId: string; kind: string; title: string; content: string | null; occurredAt: Date; visibility: "private" | "shared"; createdAt: Date };
type Reminder = { id: string; title: string; description: string | null; dueAt: Date; status: "pending" | "completed" | "cancelled"; timezone: string };

const kindLabels: Record<string, string> = {
  note: "Note",
  interaction: "Interaction",
  met: "Met in person",
  call: "Phone call",
  email: "Sent an email",
  meeting: "Meeting",
  follow_up: "Follow-up",
  other: "Other",
};

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function localInput(value: Date) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function ContactTimeline({ contactId, entries, permission, currentMemberId }: { contactId: string; entries: TimelineEntry[]; permission: "owner" | "viewer" | "editor"; currentMemberId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("interaction");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [occurredAt, setOccurredAt] = useState(localInput(new Date()));
  const [visibility, setVisibility] = useState<"private" | "shared">("shared");
  const canEdit = permission !== "viewer";

  async function addEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch(`/api/contacts/${contactId}/timeline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, title, content: content || null, occurredAt: new Date(occurredAt).toISOString(), visibility }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this interaction.");
      toast.success("Timeline entry added.");
      setOpen(false);
      setTitle("");
      setContent("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this interaction.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: TimelineEntry) {
    if (!window.confirm("Delete this timeline entry?")) return;
    try {
      const response = await fetch(`/api/contacts/${contactId}/timeline/${entry.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this entry.");
      toast.success("Timeline entry deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this entry.");
    }
  }

  return (
    <Panel
      title="Relationship timeline"
      description="Calls, meetings, follow-ups, and the context worth remembering."
      action={canEdit ? <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}><Plus size={13} /> Add interaction</Button> : null}
      bodyClassName="divide-y divide-line"
    >
      {entries.length ? entries.map((entry) => (
        <article key={entry.id} className="px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="brand">{kindLabels[entry.kind] ?? entry.kind}</Badge>
              <Badge variant={entry.visibility === "private" ? "neutral" : "outline"}>{entry.visibility}</Badge>
              <time className="text-[10px] text-ink-muted">{formatDateTime(entry.occurredAt)}</time>
            </div>
            {permission === "owner" || entry.ownerId === currentMemberId ? (
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Delete timeline entry" onClick={() => remove(entry)}><Trash2 size={13} /></Button>
            ) : null}
          </div>
          <p className="mt-2 text-[12.5px] font-medium text-ink">{entry.title}</p>
          {entry.content ? <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-5 text-ink-muted">{entry.content}</p> : null}
        </article>
      )) : (
        <div className="px-4 py-8 text-center">
          <MessageSquareText size={18} className="mx-auto text-ink-muted" />
          <p className="mt-2 text-[11.5px] font-medium text-ink">No interactions recorded yet</p>
          <p className="mt-0.5 text-[10.5px] text-ink-muted">Add a call, meeting, or follow-up to build a useful history.</p>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Record an interaction</DialogTitle></DialogHeader>
          <form onSubmit={addEntry}>
            <DialogBody className="space-y-3">
              <Field label="Type" htmlFor="timeline-kind">
                <Select id="timeline-kind" value={kind} onChange={(event) => setKind(event.target.value)}>
                  {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </Field>
              <Field label="Title" htmlFor="timeline-title"><Input id="timeline-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} placeholder="Discovery call" /></Field>
              <Field label="Details" htmlFor="timeline-content"><Textarea id="timeline-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={10000} placeholder="What was discussed?" /></Field>
              <Field label="When" htmlFor="timeline-date"><Input id="timeline-date" type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} required /></Field>
              <Field label="Visibility" htmlFor="timeline-visibility">
                <Select id="timeline-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "shared")}>
                  <option value="shared">Visible to people with access</option>
                  <option value="private">Private to me</option>
                </Select>
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving…" : "Add to timeline"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </Panel>
  );
}

export function ContactReminders({ contactId, reminders, permission }: { contactId: string; reminders: Reminder[]; permission: "owner" | "viewer" | "editor" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [rescheduling, setRescheduling] = useState<Reminder | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState("");
  const canEdit = permission !== "viewer";
  function openReminder() {
    setDueAt(localInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
    setOpen(true);
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const response = await fetch("/api/reminders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId, title, description: description || null, dueAt: new Date(dueAt).toISOString() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create reminder.");
      toast.success("Reminder created.");
      setOpen(false);
      setTitle("");
      setDescription("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create reminder.");
    } finally {
      setBusy("");
    }
  }

  async function update(reminder: Reminder, status: "pending" | "completed" | "cancelled") {
    setBusy(reminder.id);
    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update reminder.");
      toast.success(status === "completed" ? "Reminder completed." : status === "cancelled" ? "Reminder cancelled." : "Reminder reopened.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update reminder.");
    } finally {
      setBusy("");
    }
  }

  function openReschedule(reminder: Reminder) {
    setRescheduling(reminder);
    setRescheduleValue(localInput(reminder.dueAt));
  }

  async function saveReschedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduling) return;
    const parsed = new Date(rescheduleValue);
    if (Number.isNaN(parsed.getTime())) return toast.error("Enter a valid date and time.");
    setBusy(rescheduling.id);
    try {
      const response = await fetch(`/api/reminders/${rescheduling.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dueAt: parsed.toISOString(), status: "pending" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reschedule reminder.");
      toast.success("Reminder rescheduled.");
      setRescheduling(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reschedule reminder.");
    } finally {
      setBusy("");
    }
  }

  async function remove(reminder: Reminder) {
    if (!window.confirm("Delete this reminder?")) return;
    setBusy(reminder.id);
    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete reminder.");
      toast.success("Reminder deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete reminder.");
    } finally {
      setBusy("");
    }
  }

  return (
    <Panel
      title="Follow-ups"
      description="Personal reminders for this contact."
      action={canEdit ? <Button type="button" size="sm" variant="secondary" onClick={openReminder}><Plus size={13} /> Add reminder</Button> : null}
      bodyClassName="divide-y divide-line"
    >
      {reminders.length ? reminders.map((reminder) => (
        <div key={reminder.id} className="px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className={`text-[12px] font-medium ${reminder.status === "completed" ? "text-ink-muted line-through" : "text-ink"}`}>{reminder.title}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-muted"><CalendarClock size={11} /> {formatDateTime(reminder.dueAt)}</p>
              {reminder.description ? <p className="mt-1 text-[10.5px] text-ink-muted">{reminder.description}</p> : null}
            </div>
            <Badge variant={reminder.status === "pending" ? "warning" : reminder.status === "completed" ? "success" : "neutral"}>{reminder.status}</Badge>
          </div>
          {canEdit ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {reminder.status === "pending" ? <Button type="button" size="xs" variant="secondary" disabled={busy === reminder.id} onClick={() => update(reminder, "completed")}><Check size={12} /> Complete</Button> : null}
              {reminder.status !== "cancelled" ? <Button type="button" size="xs" variant="ghost" disabled={busy === reminder.id} onClick={() => update(reminder, reminder.status === "pending" ? "cancelled" : "pending")}>{reminder.status === "pending" ? "Cancel" : "Reopen"}</Button> : null}
              <Button type="button" size="xs" variant="ghost" disabled={busy === reminder.id} onClick={() => openReschedule(reminder)}>Reschedule</Button>
              <Button type="button" size="xs" variant="ghost" disabled={busy === reminder.id} onClick={() => remove(reminder)}>Delete</Button>
            </div>
          ) : null}
        </div>
      )) : <p className="px-4 py-6 text-center text-[11px] text-ink-muted">No reminders for this contact yet.</p>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Add a reminder</DialogTitle></DialogHeader>
          <form onSubmit={create}>
            <DialogBody className="space-y-3">
              <Field label="Reminder" htmlFor="reminder-title"><Input id="reminder-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} placeholder="Follow up about the proposal" /></Field>
              <Field label="Notes" htmlFor="reminder-description"><Textarea id="reminder-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} /></Field>
              <Field label="Due" htmlFor="reminder-due"><Input id="reminder-due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} required /></Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy === "create"}>{busy === "create" ? "Saving…" : "Create reminder"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rescheduling} onOpenChange={(next) => { if (!next) setRescheduling(null); }}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Reschedule reminder</DialogTitle></DialogHeader>
          <form onSubmit={saveReschedule}>
            <DialogBody>
              <Field label="New due date and time" htmlFor="reschedule-due"><Input id="reschedule-due" type="datetime-local" value={rescheduleValue} onChange={(event) => setRescheduleValue(event.target.value)} required /></Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRescheduling(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={!!rescheduling && busy === rescheduling.id}>{rescheduling && busy === rescheduling.id ? "Saving…" : "Reschedule"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
