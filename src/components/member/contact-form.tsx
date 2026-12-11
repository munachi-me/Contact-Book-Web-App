"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { IMAGE_UPLOAD_LIMIT_BYTES } from "@/lib/subscriptions/plans";

function formatImageLimit(bytes: number) {
  const mb = bytes / 1024 ** 2;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}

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
  birthdayHasYear: boolean;
  companyId: string | null;
  isFavorite: boolean;
  phones: Phone[];
  emails: Email[];
  addresses: Address[];
  socialLinks: Social[];
  labels: string[];
  hasImage: boolean;
  customValues?: Record<string, string>;
};

type FieldName = "firstName" | "middleName" | "lastName" | "displayName" | "jobTitle" | "website" | "birthday" | "companyId";
type CompanyOption = { id: string; name: string };
export type CustomFieldOption = { id: string; label: string; fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "url"; options: string[]; required: boolean };

export function ContactForm({
  initial,
  companyOptions = [],
  adminEndpoint,
  memberId,
  adminReturnHref,
  imageStorageEnabled = false,
  imageUploadLimitBytes = IMAGE_UPLOAD_LIMIT_BYTES,
  imageUploadsAllowed = true,
  customFields = [],
}: {
  initial?: ContactFormValue;
  companyOptions?: CompanyOption[];
  adminEndpoint?: string;
  memberId?: string;
  adminReturnHref?: string;
  imageStorageEnabled?: boolean;
  imageUploadLimitBytes?: number;
  imageUploadsAllowed?: boolean;
  customFields?: CustomFieldOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: initial?.firstName ?? "",
    middleName: initial?.middleName ?? "",
    lastName: initial?.lastName ?? "",
    displayName: initial?.displayName ?? "",
    jobTitle: initial?.jobTitle ?? "",
    website: initial?.website ?? "",
    birthday: initial?.birthday ? (initial.birthdayHasYear === false ? initial.birthday.slice(5) : initial.birthday) : "",
    birthdayHasYear: initial?.birthdayHasYear ?? true,
    companyId: initial?.companyId ?? "",
    isFavorite: initial?.isFavorite ?? false,
  });
  const [phones, setPhones] = useState<Phone[]>(initial?.phones.map(({ value, label }) => ({ value, label })) ?? [{ value: "", label: "mobile" }]);
  const [emails, setEmails] = useState<Email[]>(initial?.emails.map(({ value, label }) => ({ value, label })) ?? [{ value: "", label: "work" }]);
  const [addresses, setAddresses] = useState<Address[]>(initial?.addresses.map((address) => ({ ...address })) ?? []);
  const [socialLinks, setSocialLinks] = useState<Social[]>(initial?.socialLinks.map(({ platform, url }) => ({ platform, url })) ?? []);
  const [labels, setLabels] = useState(initial?.labels.join(", ") ?? "");
  const [customValues, setCustomValues] = useState<Record<string, string>>(initial?.customValues ?? {});
  const [hasImage, setHasImage] = useState(initial?.hasImage ?? false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const imageUrl = initial ? (adminEndpoint ? `/api/admin/contacts/${initial.id}/image` : `/api/contacts/${initial.id}/image`) : "";

  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);

  function setField(field: FieldName, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }
  function updateList<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, list: T[], index: number, field: keyof T, value: string) {
    setter(list.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const basePath = adminEndpoint ?? "/api/contacts";
    const url = initial ? (adminEndpoint ? `/api/admin/contacts/${initial.id}` : `/api/contacts/${initial.id}`) : basePath;
    const data = {
      ...form,
      companyId: form.companyId || null,
      customFields: customValues,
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
        else {
          imageSaveFailed = true;
          toast.error("Contact saved, but the photo could not be removed.");
        }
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

  const preview = imagePreview || (hasImage && !removeImage && imageUrl && imageStorageEnabled ? imageUrl : null);

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Basics</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="First name *" htmlFor="firstName"><Input id="firstName" value={form.firstName} onChange={(event) => setField("firstName", event.target.value)} required maxLength={120} autoFocus /></Field>
            <Field label="Middle name" htmlFor="middleName"><Input id="middleName" value={form.middleName} onChange={(event) => setField("middleName", event.target.value)} maxLength={120} /></Field>
            <Field label="Last name" htmlFor="lastName"><Input id="lastName" value={form.lastName} onChange={(event) => setField("lastName", event.target.value)} maxLength={120} /></Field>
            <Field label="Display name" htmlFor="displayName" hint="Use the name people actually know."><Input id="displayName" value={form.displayName} onChange={(event) => setField("displayName", event.target.value)} maxLength={240} placeholder="Optional" /></Field>
            <Field label="Job title" htmlFor="jobTitle"><Input id="jobTitle" value={form.jobTitle} onChange={(event) => setField("jobTitle", event.target.value)} maxLength={160} /></Field>
            <Field label="Company" htmlFor="companyId">
              <Select id="companyId" value={form.companyId} onChange={(event) => setField("companyId", event.target.value)}>
                <option value="">No company</option>
                {companyOptions.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </Select>
            </Field>
            <Field label="Website" htmlFor="website"><Input id="website" type="url" value={form.website} onChange={(event) => setField("website", event.target.value)} placeholder="https://example.com" maxLength={2048} /></Field>
            <Field label="Birthday" htmlFor="birthday">
              <div className="flex gap-2">
                <Input id="birthday" type={form.birthdayHasYear ? "date" : "text"} placeholder={form.birthdayHasYear ? undefined : "MM-DD"} value={form.birthday} onChange={(event) => setField("birthday", event.target.value)} />
                <label className="flex shrink-0 items-center gap-1.5 text-[10.5px] text-ink-muted"><input type="checkbox" checked={form.birthdayHasYear} onChange={(event) => setForm((previous) => ({
                  ...previous,
                  birthdayHasYear: event.target.checked,
                  birthday: !event.target.checked && /^\d{4}-\d{2}-\d{2}$/.test(previous.birthday)
                    ? previous.birthday.slice(5)
                    : event.target.checked && /^\d{2}-\d{2}$/.test(previous.birthday) ? "" : previous.birthday,
                }))} className="size-3.5 accent-[var(--brand-ink)]" />Year known</label>
              </div>
            </Field>
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-surface-2/50 px-3 py-2.5">
            <input type="checkbox" checked={form.isFavorite} onChange={(event) => setForm((previous) => ({ ...previous, isFavorite: event.target.checked }))} className="size-4 accent-[var(--brand-ink)]" />
            <Star size={14} className={form.isFavorite ? "fill-warning text-warning" : "text-ink-muted"} />
            <span className="text-[11.5px] font-medium text-ink">Add to favorites</span>
            <span className="text-[10.5px] text-ink-muted">Keep this person close to the top.</span>
          </label>
        </CardContent>
      </Card>

      {!adminEndpoint || initial?.hasImage ? (
        <Card>
          <CardHeader><CardTitle>Contact photo</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2 text-ink-muted">
              {preview ? <Image src={preview} alt="Contact photo preview" width={64} height={64} unoptimized className="size-full object-cover" /> : <ImagePlus size={22} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] text-ink-muted">JPEG, PNG, or WebP up to {formatImageLimit(imageUploadLimitBytes)}. Stored privately and visible only to people who can view this contact.</p>
              {adminEndpoint ? (
                <p className="mt-2 text-[10.5px] text-ink-muted">{!imageUploadsAllowed ? "Contact photos are not available on the current plan." : imageStorageEnabled ? "Administrator image access is read-only." : "Image storage is not configured."}</p>
              ) : imageStorageEnabled && imageUploadsAllowed ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Choose contact photo"
                    disabled={busy}
                    onChange={(event) => {
                      const candidate = event.target.files?.[0] ?? null;
                      if (candidate && candidate.size > imageUploadLimitBytes) {
                        toast.error(`Images must be ${formatImageLimit(imageUploadLimitBytes)} or smaller.`);
                        event.currentTarget.value = "";
                        return;
                      }
                      setImageFile(candidate);
                      setImagePreview(candidate ? URL.createObjectURL(candidate) : null);
                      setRemoveImage(false);
                      event.currentTarget.value = "";
                    }}
                    className="max-w-xs py-1.5 text-[11px]"
                  />
                  {hasImage || imageFile ? (
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setImageFile(null); setImagePreview(null); setRemoveImage(hasImage); }} disabled={busy}>
                      <Trash2 size={13} /> Remove
                    </Button>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-[10.5px] text-warning">Optional image storage is not configured.</p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {customFields.length ? (
        <Card>
          <CardHeader><CardTitle>Custom fields</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {customFields.map((field) => (
              <Field key={field.id} label={`${field.label}${field.required ? " *" : ""}`} htmlFor={`custom-${field.id}`}>
                {field.fieldType === "dropdown" ? (
                  <Select id={`custom-${field.id}`} value={customValues[field.id] ?? ""} onChange={(event) => setCustomValues((previous) => ({ ...previous, [field.id]: event.target.value }))} required={field.required}>
                    <option value="">Choose…</option>
                    {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                  </Select>
                ) : field.fieldType === "checkbox" ? (
                  <Select id={`custom-${field.id}`} value={customValues[field.id] ?? "false"} onChange={(event) => setCustomValues((previous) => ({ ...previous, [field.id]: event.target.value }))}>
                    <option value="false">No</option>
                    <option value="true">Yes</option>
                  </Select>
                ) : (
                  <Input id={`custom-${field.id}`} type={field.fieldType === "number" ? "number" : field.fieldType === "date" ? "date" : field.fieldType === "url" ? "url" : "text"} value={customValues[field.id] ?? ""} onChange={(event) => setCustomValues((previous) => ({ ...previous, [field.id]: event.target.value }))} required={field.required} />
                )}
              </Field>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Phone numbers</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setPhones((previous) => [...previous, { value: "", label: "mobile" }])}><Plus size={13} /> Add phone</Button></div></CardHeader>
        <CardContent className="space-y-2">
          {phones.map((phone, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_100px_34px] gap-2">
              <Input aria-label={`Phone ${index + 1}`} type="tel" placeholder="Phone number" value={phone.value} onChange={(event) => updateList(setPhones, phones, index, "value", event.target.value)} maxLength={60} />
              <Input aria-label={`Phone label ${index + 1}`} placeholder="Label" value={phone.label} onChange={(event) => updateList(setPhones, phones, index, "label", event.target.value)} maxLength={40} />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove phone number" onClick={() => setPhones((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /></Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Email addresses</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setEmails((previous) => [...previous, { value: "", label: "work" }])}><Plus size={13} /> Add email</Button></div></CardHeader>
        <CardContent className="space-y-2">
          {emails.map((email, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_100px_34px] gap-2">
              <Input aria-label={`Email ${index + 1}`} type="email" placeholder="Email address" value={email.value} onChange={(event) => updateList(setEmails, emails, index, "value", event.target.value)} maxLength={320} />
              <Input aria-label={`Email label ${index + 1}`} placeholder="Label" value={email.label} onChange={(event) => updateList(setEmails, emails, index, "label", event.target.value)} maxLength={40} />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove email address" onClick={() => setEmails((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /></Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Addresses</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setAddresses((previous) => [...previous, { label: "home", line1: "", line2: "", city: "", region: "", postalCode: "", country: "" }])}><Plus size={13} /> Add address</Button></div></CardHeader>
        <CardContent className="space-y-3">
          {addresses.length ? addresses.map((address, index) => (
            <div key={index} className="grid gap-2.5 rounded-md border border-line p-3 sm:grid-cols-2">
              <Field label="Label" htmlFor={`address-label-${index}`}><Input id={`address-label-${index}`} value={address.label} onChange={(event) => updateList(setAddresses, addresses, index, "label", event.target.value)} maxLength={40} /></Field>
              <Field label="Address line" htmlFor={`address-line-${index}`}><Input id={`address-line-${index}`} value={address.line1 ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "line1", event.target.value)} maxLength={240} /></Field>
              <Field label="Address line 2" htmlFor={`address-line2-${index}`}><Input id={`address-line2-${index}`} value={address.line2 ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "line2", event.target.value)} maxLength={240} /></Field>
              <Field label="City" htmlFor={`city-${index}`}><Input id={`city-${index}`} value={address.city ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "city", event.target.value)} maxLength={120} /></Field>
              <Field label="Region" htmlFor={`region-${index}`}><Input id={`region-${index}`} value={address.region ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "region", event.target.value)} maxLength={120} /></Field>
              <Field label="Postal code" htmlFor={`postal-${index}`}><Input id={`postal-${index}`} value={address.postalCode ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "postalCode", event.target.value)} maxLength={32} /></Field>
              <Field label="Country" htmlFor={`country-${index}`}><Input id={`country-${index}`} value={address.country ?? ""} onChange={(event) => updateList(setAddresses, addresses, index, "country", event.target.value)} maxLength={120} /></Field>
              <div className="flex items-end justify-end"><Button type="button" variant="ghost" size="sm" onClick={() => setAddresses((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={13} /> Remove</Button></div>
            </div>
          )) : <p className="text-[11.5px] text-ink-muted">No addresses added yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>Social links &amp; labels</CardTitle><Button type="button" size="sm" variant="secondary" onClick={() => setSocialLinks((previous) => [...previous, { platform: "", url: "" }])}><Plus size={13} /> Add link</Button></div></CardHeader>
        <CardContent className="space-y-3">
          {socialLinks.map((link, index) => (
            <div key={index} className="grid grid-cols-[110px_minmax(0,1fr)_34px] gap-2">
              <Input aria-label="Social platform" placeholder="Platform" value={link.platform} onChange={(event) => updateList(setSocialLinks, socialLinks, index, "platform", event.target.value)} maxLength={60} />
              <Input aria-label="Social profile URL" type="url" placeholder="https://…" value={link.url} onChange={(event) => updateList(setSocialLinks, socialLinks, index, "url", event.target.value)} maxLength={2048} />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove link" onClick={() => setSocialLinks((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /></Button>
            </div>
          ))}
          <Field label="Custom labels" htmlFor="labels" hint="Separate labels with commas.">
            <Input id="labels" placeholder="e.g. mentor, conference, family" value={labels} onChange={(event) => setLabels(event.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Button type="button" variant="ghost" asChild><Link href={initial ? `/contacts/${initial.id}` : "/contacts"}><ArrowLeft size={14} /> Cancel</Link></Button>
        <Button type="submit" size="lg" disabled={busy}>{busy ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : initial ? "Save changes" : "Create contact"}</Button>
      </div>
    </form>
  );
}
