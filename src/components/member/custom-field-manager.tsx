"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type CustomField = { id: string; key: string; label: string; fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "url"; options: string[]; required: boolean; displayOrder: number };
const types = [{ value: "text", label: "Text" }, { value: "number", label: "Number" }, { value: "date", label: "Date" }, { value: "dropdown", label: "Dropdown" }, { value: "checkbox", label: "Checkbox" }, { value: "url", label: "URL" }] as const;

export function CustomFieldManager({ fields }: { fields: CustomField[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [fieldType, setFieldType] = useState<CustomField["fieldType"]>("text");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);
  const [editing, setEditing] = useState<CustomField | null>(null);

  function openCreate() {
    setEditing(null);
    setLabel("");
    setKey("");
    setFieldType("text");
    setOptions("");
    setRequired(false);
    setOpen(true);
  }

  function openEdit(field: CustomField) {
    setEditing(field);
    setLabel(field.label);
    setKey(field.key);
    setFieldType(field.fieldType);
    setOptions(field.options.join(", "));
    setRequired(field.required);
    setOpen(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const payload = {
        label,
        fieldType,
        options: fieldType === "dropdown" ? options.split(",").map((option) => option.trim()).filter(Boolean) : [],
        required,
        displayOrder: editing?.displayOrder ?? fields.length,
        ...(editing ? {} : { key: key || label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") }),
      };
      const response = await fetch(editing ? `/api/custom-fields/${editing.id}` : "/api/custom-fields", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${editing ? "update" : "create"} this field.`);
      toast.success(editing ? "Custom field updated." : "Custom field created.");
      setOpen(false);
      setEditing(null);
      setLabel("");
      setKey("");
      setOptions("");
      setRequired(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not ${editing ? "update" : "create"} this field.`);
    } finally {
      setBusy("");
    }
  }

  async function remove(field: CustomField) {
    if (!window.confirm(`Delete “${field.label}”? Values stored in this field will be removed from every contact.`)) return;
    setBusy(field.id);
    try {
      const response = await fetch(`/api/custom-fields/${field.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this field.");
      toast.success("Custom field deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this field.");
    } finally {
      setBusy("");
    }
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink"><ListChecks size={14} className="text-brand-ink" /> Custom fields</h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">Add structured details to every contact, such as a loyalty number or referral source.</p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={openCreate}><Plus size={13} /> Add field</Button>
      </div>
      <div className="mt-3 divide-y divide-line">
        {fields.length ? fields.map((field) => (
          <div key={field.id} className="flex flex-wrap items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-ink">{field.label}{field.required ? " *" : ""}</p>
              <p className="truncate text-[10px] text-ink-muted">{field.key} · {field.fieldType}{field.options.length ? ` · ${field.options.join(", ")}` : ""}</p>
            </div>
            <Badge variant="outline">{field.fieldType}</Badge>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => openEdit(field)} disabled={busy === field.id} aria-label={`Edit ${field.label}`}><Pencil size={13} /></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => remove(field)} disabled={busy === field.id} aria-label={`Delete ${field.label}`}><Trash2 size={13} /></Button>
          </div>
        )) : <p className="py-4 text-center text-[11px] text-ink-muted">No custom fields yet.</p>}
      </div>

      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>{editing ? "Edit custom field" : "Add a custom field"}</DialogTitle></DialogHeader>
          <form onSubmit={save}>
            <DialogBody className="space-y-3">
              <Field label="Label" htmlFor="field-label"><Input id="field-label" value={label} onChange={(event) => { setLabel(event.target.value); if (!key) setKey(event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")); }} required maxLength={80} placeholder="Referral source" /></Field>
              <Field label="Key" htmlFor="field-key" hint="Lowercase letters, numbers, and underscores."><Input id="field-key" value={key} onChange={(event) => setKey(event.target.value)} required maxLength={40} pattern="[a-z][a-z0-9_]*" placeholder="referral_source" disabled={Boolean(editing)} /></Field>
              <Field label="Type" htmlFor="field-type"><Select id="field-type" value={fieldType} onChange={(event) => setFieldType(event.target.value as CustomField["fieldType"])}>{types.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</Select></Field>
              {fieldType === "dropdown" ? <Field label="Options" htmlFor="field-options" hint="Separate options with commas."><Input id="field-options" value={options} onChange={(event) => setOptions(event.target.value)} placeholder="Referral, Event, Outbound" /></Field> : null}
              <label className="flex items-center gap-2 text-[11px] text-ink-muted"><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} className="size-3.5 accent-[var(--brand-ink)]" /> Required when creating or editing a contact</label>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy === "create"}>{busy === "create" ? "Saving…" : editing ? "Save changes" : "Add field"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
