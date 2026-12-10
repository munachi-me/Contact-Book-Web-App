"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function DeleteContactButton({ contactId, name, returnTo = "/admin/contacts" }: { contactId: string; name: string; returnTo?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`Permanently delete ${name} from this member’s contact book? Its notes and group memberships will also be removed.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/contacts/${contactId}`, { method: "DELETE" }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete contact.");
      toast.success("Contact deleted."); router.replace(returnTo); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete contact."); }
    finally { setBusy(false); }
  }
  return <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={busy}><Trash2 size={14} />{busy ? "Deleting…" : "Delete contact"}</Button>;
}
