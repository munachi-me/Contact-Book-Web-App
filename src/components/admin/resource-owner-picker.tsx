import { ArrowRight, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

type Owner = { id: string; name: string; email: string };

export function ResourceOwnerPicker({ users, selectedId, action = "", title = "Select a user", returnTo }: { users: Owner[]; selectedId?: string; action?: string; title?: string; returnTo?: string }) {
  return <Card className="max-w-xl"><CardHeader><CardTitle>{title}</CardTitle><p className="text-[11.5px] text-ink-muted">Administrative changes will be made inside the selected user’s workspace and recorded in the audit log.</p></CardHeader><CardContent><form action={action} method="get" className="space-y-3">{returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}<div><Label htmlFor="userId">User account</Label><select id="userId" name="userId" defaultValue={selectedId ?? ""} required className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-[12.5px]"><option value="" disabled>Choose a user</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></div><Button type="submit" disabled={!users.length}>{users.length ? <>Continue <ArrowRight size={15} /></> : <><UserRound size={15} /> No users available</>}</Button></form></CardContent></Card>;
}
