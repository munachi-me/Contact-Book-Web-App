"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Member = { id: string; name: string; email: string };
const colors = ["blue", "violet", "emerald", "amber", "rose", "slate"];

export function AdminGroupCreateForm({ members, initialMemberId = "" }: { members: Member[]; initialMemberId?: string }) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(initialMemberId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("blue");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!memberId) return toast.error("Select a member first.");
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/members/${memberId}/groups`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description: description || null, color, icon: "users", contactIds: [] }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not create group.");
      toast.success("Group created in the selected member’s workspace."); router.push(`/admin/groups/${data.group.id}`); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create group."); }
    finally { setBusy(false); }
  }
  return <Card className="max-w-2xl"><CardHeader><CardTitle>Create a group</CardTitle><p className="text-xs text-[var(--muted)]">Choose the owner and create a group in their workspace.</p></CardHeader><CardContent><form onSubmit={submit} className="space-y-4"><div><Label htmlFor="group-owner">Member owner</Label><select id="group-owner" value={memberId} onChange={(event) => setMemberId(event.target.value)} required className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{!initialMemberId ? <option value="">Choose member</option> : null}{members.map((member) => <option value={member.id} key={member.id}>{member.name} · {member.email}</option>)}</select></div><div><Label htmlFor="admin-group-name">Group name</Label><Input id="admin-group-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} /></div><div><Label htmlFor="admin-group-description">Description</Label><Textarea id="admin-group-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} /></div><div><Label htmlFor="admin-group-color">Color</Label><select id="admin-group-color" value={color} onChange={(event) => setColor(event.target.value)} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">{colors.map((item) => <option value={item} key={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}</select></div><Button type="submit" disabled={busy || !members.length || !memberId}>{busy ? "Creating…" : "Create group"}<Plus size={15} /></Button></form></CardContent></Card>;
}
