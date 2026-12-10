import { ArrowRight, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

type Owner = { id: string; name: string; email: string };

export function ResourceOwnerPicker({ members, selectedId, action = "", title = "Select a member", returnTo }: { members: Owner[]; selectedId?: string; action?: string; title?: string; returnTo?: string }) {
  return <Card className="max-w-xl"><CardHeader><CardTitle>{title}</CardTitle><p className="text-xs text-[var(--muted)]">Administrative changes will be made inside the selected member’s workspace and recorded in the audit log.</p></CardHeader><CardContent><form action={action} method="get" className="space-y-3">{returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}<div><Label htmlFor="memberId">Member account</Label><select id="memberId" name="memberId" defaultValue={selectedId ?? ""} required className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"><option value="" disabled>Choose a member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}</select></div><Button type="submit" disabled={!members.length}>{members.length ? <>Continue <ArrowRight size={15} /></> : <><UserRound size={15} /> No members available</>}</Button></form></CardContent></Card>;
}
