"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Company = { id: string; name: string; industry: string | null; website: string | null; email: string | null; phone: string | null; addressLine1: string | null; addressLine2: string | null; city: string | null; region: string | null; postalCode: string | null; country: string | null; description: string | null; notes: string | null };
type Field = Exclude<keyof Company, "id">;

export function CompanyForm({ initial, adminMemberId, adminReturnHref }: { initial?: Company; adminMemberId?: string; adminReturnHref?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<Record<Field, string>>({
    name: initial?.name ?? "", industry: initial?.industry ?? "", website: initial?.website ?? "", email: initial?.email ?? "", phone: initial?.phone ?? "",
    addressLine1: initial?.addressLine1 ?? "", addressLine2: initial?.addressLine2 ?? "", city: initial?.city ?? "", region: initial?.region ?? "", postalCode: initial?.postalCode ?? "", country: initial?.country ?? "", description: initial?.description ?? "", notes: initial?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  function setField(field: Field, value: string) { setForm((current) => ({ ...current, [field]: value })); }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const base = adminMemberId ? `/api/admin/members/${adminMemberId}/companies` : "/api/companies";
      const endpoint = initial ? adminMemberId ? `/api/admin/companies/${initial.id}` : `/api/companies/${initial.id}` : base;
      const response = await fetch(endpoint, { method: initial ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save company.");
      toast.success(initial ? "Company updated." : "Company created.");
      if (!initial) router.push(adminMemberId ? adminReturnHref ?? `/admin/members/${adminMemberId}?section=companies` : `/companies/${data.company.id}`);
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save company."); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!initial || !window.confirm(`Delete ${initial.name}? Contacts will remain in your book without a company association.`)) return;
    setBusy(true);
    try { const endpoint = adminMemberId ? `/api/admin/companies/${initial.id}` : `/api/companies/${initial.id}`; const response = await fetch(endpoint, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not delete company."); toast.success("Company deleted."); router.replace(adminMemberId ? adminReturnHref ?? `/admin/members/${adminMemberId}?section=companies` : "/companies"); router.refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete company."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-5">
    <Card><CardHeader><CardTitle>Company details</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="company-name">Name *</Label><Input id="company-name" value={form.name} onChange={(event) => setField("name", event.target.value)} required maxLength={160} /></div><div><Label htmlFor="company-industry">Industry</Label><Input id="company-industry" value={form.industry} onChange={(event) => setField("industry", event.target.value)} maxLength={120} /></div>
      <div><Label htmlFor="company-website">Website</Label><Input id="company-website" type="url" value={form.website} onChange={(event) => setField("website", event.target.value)} placeholder="https://example.com" /></div><div><Label htmlFor="company-email">Email</Label><Input id="company-email" type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} /></div>
      <div><Label htmlFor="company-phone">Phone</Label><Input id="company-phone" type="tel" value={form.phone} onChange={(event) => setField("phone", event.target.value)} /></div><div><Label htmlFor="company-desc">Description</Label><Input id="company-desc" value={form.description} onChange={(event) => setField("description", event.target.value)} maxLength={1000} /></div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Address</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Label htmlFor="address1">Address line</Label><Input id="address1" value={form.addressLine1} onChange={(event) => setField("addressLine1", event.target.value)} maxLength={240} /></div><div className="sm:col-span-2"><Label htmlFor="address2">Address line 2</Label><Input id="address2" value={form.addressLine2} onChange={(event) => setField("addressLine2", event.target.value)} maxLength={240} /></div>
      <div><Label htmlFor="company-city">City</Label><Input id="company-city" value={form.city} onChange={(event) => setField("city", event.target.value)} maxLength={120} /></div><div><Label htmlFor="company-region">State / region</Label><Input id="company-region" value={form.region} onChange={(event) => setField("region", event.target.value)} maxLength={120} /></div><div><Label htmlFor="company-postal">Postal code</Label><Input id="company-postal" value={form.postalCode} onChange={(event) => setField("postalCode", event.target.value)} maxLength={32} /></div><div><Label htmlFor="company-country">Country</Label><Input id="company-country" value={form.country} onChange={(event) => setField("country", event.target.value)} maxLength={120} /></div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent><Textarea value={form.notes} onChange={(event) => setField("notes", event.target.value)} maxLength={5000} placeholder="Internal context about this organization" /></CardContent></Card>
    <div className="flex flex-wrap justify-between gap-3">{initial ? <Button type="button" variant="destructive" onClick={remove} disabled={busy}><Trash2 size={15} /> Delete company</Button> : <Button type="button" variant="ghost" asChild><Link href={adminMemberId ? adminReturnHref ?? `/admin/members/${adminMemberId}?section=companies` : "/companies"}><ArrowLeft size={15} /> Cancel</Link></Button>}<Button type="submit" disabled={busy || !form.name.trim()}>{busy ? "Saving…" : initial ? "Save changes" : "Create company"}</Button></div>
  </form>;
}
