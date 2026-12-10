"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IMAGE_UPLOAD_LIMIT_BYTES, IMAGE_UPLOAD_LIMIT_LABEL } from "@/lib/subscriptions/plans";

type Phone = { value: string; label: string };
type Email = { value: string; label: string };
type Address = { label: string; line1: string | null; line2: string | null; city: string | null; region: string | null; postalCode: string | null; country: string | null };
type Social = { platform: string; url: string };
export type ContactFormValue = {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string | null;
  displayName: string | null;
  jobTitle: string | null;
  website: string | null;
  birthday: string | null;
  companyId: string | null;
  isFavorite: boolean;
  phones: Phone[];
  emails: Email[];
  addresses: Address[];
  socialLinks: Social[];
  labels: string[];
  hasImage: boolean;
};

type FieldName = "firstName" | "middleName" | "lastName" | "displayName" | "jobTitle" | "website" | "birthday" | "companyId";
type CompanyOption = { id: string; name: string };

export function ContactForm({ initial, companyOptions = [], adminEndpoint, memberId, adminReturnHref, imageStorageEnabled = false }: { initial?: ContactFormValue; companyOptions?: CompanyOption[]; adminEndpoint?: string; memberId?: string; adminReturnHref?: string; imageStorageEnabled?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: initial?.firstName ?? "", middleName: initial?.middleName ?? "", lastName: initial?.lastName ?? "",
    displayName: initial?.displayName ?? "", jobTitle: initial?.jobTitle ?? "", website: initial?.website ?? "",
    birthday: initial?.birthday ?? "", companyId: initial?.companyId ?? "", isFavorite: initial?.isFavorite ?? false,
  });
  const [phones, setPhones] = useState<Phone[]>(initial?.phones.map(({ value, label }) => ({ value, label })) ?? [{ value: "", label: "mobile" }]);
  const [emails, setEmails] = useState<Email[]>(initial?.emails.map(({ value, label }) => ({ value, label })) ?? [{ value: "", label: "work" }]);
  const [addresses, setAddresses] = useState<Address[]>(initial?.addresses.map((address) => ({ ...address })) ?? []);
  const [socialLinks, setSocialLinks] = useState<Social[]>(initial?.socialLinks.map(({ platform, url }) => ({ platform, url })) ?? []);
  const [labels, setLabels] = useState(initial?.labels.join(", ") ?? "");
  const [hasImage, setHasImage] = useState(initial?.hasImage ?? false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const imageUrl = initial ? (adminEndpoint ? `/api/admin/contacts/${initial.id}/image` : `/api/contacts/${initial.id}/image`) : "";

  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);

  function setField(field: FieldName, value: string) { setForm((previous) => ({ ...previous, [field]: value })); }
  function updateList<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, list: T[], index: number, field: keyof T, value: string) {
    setter(list.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const basePath = adminEndpoint ?? "/api/contacts";
    const url = initial ? (adminEndpoint ? `/api/admin/contacts/${initial.id}` : `/api/contacts/${initial.id}`) : basePath;
    const data = {
      ...form,
      companyId: form.companyId || null,
      phones: phones.filter((entry) => entry.value.trim()),
      emails: emails.filter((entry) => entry.value.trim()),
      addresses: addresses.filter((entry) => [entry.line1, entry.city, entry.country].some(Boolean)),
      socialLinks: socialLinks.filter((entry) => entry.url.trim()),
      labels: labels.split(",").map((label) => label.trim()).filter(Boolean),
    };
    try {
      let response = await fetch(url, { method: initial ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      let result = await response.json();
      if (response.status === 409 && Array.isArray(result.duplicates)) {
        const names = result.duplicates.map((match: { displayName?: string | null; firstName?: string; lastName?: string | null }) => match.displayName || [match.firstName, match.lastName].filter(Boolean).join(" ")).join(", ");
        if (!window.confirm(`Possible duplicate${result.duplicates.length === 1 ? "" : "s"} found: ${names}. Save this contact anyway?`)) return;
        response = await fetch(url, { method: initial ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, allowDuplicates: true }) });
        result = await response.json();
      }
      if (!response.ok) throw new Error(result.error || "Could not save this contact.");
      const savedContactId = initial?.id ?? result.contact?.id;
      let imageSaveFailed = false;
      if (!adminEndpoint && savedContactId && imageFile) {
        const imageData = new FormData();
        imageData.append("file", imageFile);
        const imageResponse = await fetch(`/api/contacts/${savedContactId}/image`, { method: "POST", body: imageData });
        const imageResult = await imageResponse.json();
        if (imageResponse.ok) setHasImage(true);
        else imageSaveFailed = true;
        if (!imageResponse.ok && imageResult.error) toast.error(`Contact saved, but ${imageResult.error.toLowerCase()}`);
      } else if (!adminEndpoint && savedContactId && removeImage && initial?.hasImage) {
        const imageResponse = await fetch(`/api/contacts/${savedContactId}/image`, { method: "DELETE" });
        if (imageResponse.ok) setHasImage(false);
        else { imageSaveFailed = true; toast.error("Contact saved, but the photo could not be removed."); }
      }
      if (!imageSaveFailed) toast.success(initial ? "Contact updated." : "Contact created.");
      const target = initial ? `/contacts/${initial.id}` : `/contacts/${savedContactId}`;
      if (adminEndpoint) router.push(adminReturnHref ?? (memberId ? `/admin/members/${memberId}?section=contacts` : "/admin/contacts"));
      else router.push(target);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this contact.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-5">
    <Card><CardHeader><CardTitle>Basics</CardTitle></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="firstName">First name *</Label><Input id="firstName" value={form.firstName} onChange={(event) => setField("firstName", event.target.value)} required maxLength={120} autoFocus /></div>
      <div><Label htmlFor="middleName">Middle name</Label><Input id="middleName" value={form.middleName} onChange={(event) => setField("middleName", event.target.value)} maxLength={120} /></div>
      <div><Label htmlFor="lastName">Last name</Label><Input id="lastName" value={form.lastName} onChange={(event) => setField("lastName", event.target.value)} maxLength={120} /></div>
      <div><Label htmlFor="displayName">Display name</Label><Input id="displayName" value={form.displayName} onChange={(event) => setField("displayName", event.target.value)} maxLength={240} placeholder="Use a name people know" /></div>
      <div><Label htmlFor="jobTitle">Job title</Label><Input id="jobTitle" value={form.jobTitle} onChange={(event) => setField("jobTitle", event.target.value)} maxLength={160} /></div>
      <div><Label htmlFor="companyId">Company</Label><select id="companyId" value={form.companyId} onChange={(event) => setField("companyId", event.target.value)} className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"><option value="">No company</option>{companyOptions.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>
      <div><Label htmlFor="website">Website</Label><Input id="website" type="url" value={form.website} onChange={(event) => setField("website", event.target.value)} placeholder="https://example.com" maxLength={2048} /></div>
      <div><Label htmlFor="birthday">Birthday</Label><Input id="birthday" type="date" value={form.birthday} onChange={(event) => setField("birthday", event.target.value)} /></div>
      <label className="mt-1 flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3 text-sm sm:col-span-2"><input type="checkbox" checked={form.isFavorite} onChange={(event) => setForm((previous) => ({ ...previous, isFavorite: event.target.checked }))} className="size-4 accent-[var(--accent)]" /><span><strong className="block text-xs font-semibold">Add to favorites</strong><small className="mt-0.5 block text-[10px] text-[var(--muted)]">Keep this person close to the top of your list.</small></span></label>
    </div></CardContent></Card>

    {!adminEndpoint || initial?.hasImage ? <Card><CardHeader><CardTitle>Contact photo</CardTitle></CardHeader><CardContent className="flex flex-wrap items-center gap-4"><div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">{imagePreview ? <Image src={imagePreview} alt="Selected contact photo preview" width={64} height={64} unoptimized className="size-full object-cover" /> : hasImage && !removeImage && imageUrl && imageStorageEnabled ? <Image src={imageUrl} alt="Contact" width={64} height={64} unoptimized className="size-full object-cover" /> : <ImagePlus size={24} />}</div><div className="min-w-0 flex-1"><p className="text-xs text-[var(--muted)]">JPEG, PNG, or WebP · up to {IMAGE_UPLOAD_LIMIT_LABEL}. Stored privately and visible only to people who can view this contact.</p>{adminEndpoint ? imageStorageEnabled ? <p className="mt-2 text-[10px] text-[var(--muted)]">Administrator image access is read-only.</p> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Image storage is not configured.</p> : imageStorageEnabled ? <div className="mt-3 flex flex-wrap items-center gap-2"><Input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose contact photo" disabled={busy} onChange={(event) => { const candidate = event.target.files?.[0] ?? null; if (candidate && candidate.size > IMAGE_UPLOAD_LIMIT_BYTES) { toast.error(`Images must be ${IMAGE_UPLOAD_LIMIT_LABEL} or smaller.`); event.currentTarget.value = ""; return; } const file = candidate; setImageFile(file); setImagePreview(file ? URL.createObjectURL(file) : null); setRemoveImage(false); event.currentTarget.value = ""; }} className="max-w-xs text-xs" />{hasImage || imageFile ? <Button type="button" size="sm" variant="ghost" onClick={() => { setImageFile(null); setImagePreview(null); setRemoveImage(hasImage); }} disabled={busy}><Trash2 size={14} /> Remove</Button> : null}</div> : <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Optional image storage is not configured.</p>}</div></CardContent></Card> : null}

    <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Phone numbers</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setPhones((previous) => [...previous, { value: "", label: "mobile" }])}><Plus size={14} /> Add phone</Button></div></CardHeader><CardContent className="space-y-3">{phones.map((phone, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_110px_40px] gap-2"><Input aria-label={`Phone ${index + 1}`} type="tel" placeholder="Phone number" value={phone.value} onChange={(event) => updateList(setPhones, phones, index, "value", event.target.value)} maxLength={60} /><Input aria-label={`Phone label ${index + 1}`} placeholder="Label" value={phone.label} onChange={(event) => updateList(setPhones, phones, index, "label", event.target.value)} maxLength={40} /><Button type="button" variant="ghost" size="icon" aria-label="Remove phone number" onClick={() => setPhones((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} /></Button></div>)}</CardContent></Card>

    <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Email addresses</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setEmails((previous) => [...previous, { value: "", label: "work" }])}><Plus size={14} /> Add email</Button></div></CardHeader><CardContent className="space-y-3">{emails.map((email, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_110px_40px] gap-2"><Input aria-label={`Email ${index + 1}`} type="email" placeholder="Email address" value={email.value} onChange={(event) => updateList(setEmails, emails, index, "value", event.target.value)} maxLength={320} /><Input aria-label={`Email label ${index + 1}`} placeholder="Label" value={email.label} onChange={(event) => updateList(setEmails, emails, index, "label", event.target.value)} maxLength={40} /><Button type="button" variant="ghost" size="icon" aria-label="Remove email address" onClick={() => setEmails((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} /></Button></div>)}</CardContent></Card>

    <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Addresses</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setAddresses((previous) => [...previous, { label: "home", line1: "", line2: "", city: "", region: "", postalCode: "", country: "" }])}><Plus size={14} /> Add address</Button></div></CardHeader><CardContent className="space-y-4">{addresses.length ? addresses.map((address, index) => <div key={index} className="grid gap-3 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-2">
      <div><Label htmlFor={`address-label-${index}`}>Label</Label><Input id={`address-label-${index}`} value={address.label} onChange={(event) => updateList(setAddresses, addresses, index, "label", event.target.value)} maxLength={40} /></div>
      <div><Label htmlFor={`address-line-${index}`}>Address line</Label><Input id={`address-line-${index}`} value={address.line1 ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "line1", event.target.value)} maxLength={240} /></div>
      <div><Label htmlFor={`address-line2-${index}`}>Address line 2</Label><Input id={`address-line2-${index}`} value={address.line2 ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "line2", event.target.value)} maxLength={240} /></div>
      <div><Label htmlFor={`city-${index}`}>City</Label><Input id={`city-${index}`} value={address.city ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "city", event.target.value)} maxLength={120} /></div>
      <div><Label htmlFor={`region-${index}`}>Region</Label><Input id={`region-${index}`} value={address.region ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "region", event.target.value)} maxLength={120} /></div>
      <div><Label htmlFor={`postal-${index}`}>Postal code</Label><Input id={`postal-${index}`} value={address.postalCode ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "postalCode", event.target.value)} maxLength={32} /></div>
      <div><Label htmlFor={`country-${index}`}>Country</Label><Input id={`country-${index}`} value={address.country ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "country", event.target.value)} maxLength={120} /></div>
      <div className="flex items-end justify-end"><Button type="button" variant="ghost" size="sm" onClick={() => setAddresses((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /> Remove address</Button></div>
    </div>) : <p className="text-xs text-[var(--muted)]">No addresses added yet.</p>}</CardContent></Card>

    <Card><CardHeader><div className="flex items-center justify-between"><CardTitle>Social links & labels</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setSocialLinks((previous) => [...previous, { platform: "", url: "" }])}><Plus size={14} /> Add link</Button></div></CardHeader><CardContent className="space-y-4">{socialLinks.map((link, index) => <div key={index} className="grid grid-cols-[120px_minmax(0,1fr)_40px] gap-2"><Input aria-label="Social platform" placeholder="Platform" value={link.platform} onChange={(event) => updateList(setSocialLinks, socialLinks, index, "platform", event.target.value)} maxLength={60} /><Input aria-label="Social profile URL" type="url" placeholder="https://…" value={link.url} onChange={(event) => updateList(setSocialLinks, socialLinks, index, "url", event.target.value)} maxLength={2048} /><Button type="button" variant="ghost" size="icon" aria-label="Remove link" onClick={() => setSocialLinks((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} /></Button></div>)}<div><Label htmlFor="labels">Custom labels</Label><Input id="labels" placeholder="e.g. mentor, conference, family" value={labels} onChange={(event) => setLabels(event.target.value)} /><p className="mt-1 text-[10px] text-[var(--muted)]">Separate labels with commas.</p></div></CardContent></Card>

    <div className="flex flex-wrap items-center justify-between gap-3"><Button type="button" variant="ghost" asChild><Link href={initial ? `/contacts/${initial.id}` : "/contacts"}><ArrowLeft size={15} /> Cancel</Link></Button><Button type="submit" size="lg" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Create contact"}</Button></div>
  </form>;
}
