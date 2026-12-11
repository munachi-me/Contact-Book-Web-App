"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Download, FileInput, RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { contactInputSchema } from "@/lib/validation";
import { parseVCard } from "@/lib/import-export/vcard";
import { csvFields, mapCsvContacts, normalizeContactUrl, parseContactCsv, type CsvMapping, type CsvSourceRow } from "@/lib/import-export/csv";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Panel } from "@/components/ui/panel";
import type { PlanDefinition } from "@/lib/subscriptions/plans";
import type { MemberUsage } from "@/lib/subscriptions/usage";

type CompanyOption = { id: string; name: string };
type ContactInput = ReturnType<typeof contactInputSchema.parse>;
type PreviewResult = { validCount: number; invalidRows: { row: number; errors: string[] }[]; duplicates: { row: number; fields: string[] }[] };

export function ImportExportPanel({ companyOptions, groups, usage, plan, customFields }: { companyOptions: CompanyOption[]; groups: { id: string; name: string }[]; usage: MemberUsage; plan: PlanDefinition; customFields: { id: string; label: string; key: string }[] }) {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [format, setFormat] = useState<"csv" | "vcard" | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [sourceRows, setSourceRows] = useState<CsvSourceRow[]>([]);
  const [vcardRows, setVcardRows] = useState<ReturnType<typeof parseVCard>>([]);
  const [mapping, setMapping] = useState<CsvMapping>({ firstName: "", lastName: "", middleName: "", phone: "", email: "", company: "", jobTitle: "", website: "", birthday: "", address: "", labels: "" });
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{ imported: number; skippedDuplicates: number; invalidRows: number } | null>(null);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [exportGroup, setExportGroup] = useState("");
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [backupPreview, setBackupPreview] = useState<{ contacts: number; skipped: number; groups: number; companies: number; customFields: number; errors: string[] } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const contactRows = useMemo<ContactInput[]>(() => {
    if (format === "vcard") return vcardRows.map((row) => {
      const companyId = companyOptions.find((company) => company.name.toLowerCase() === row.organization?.toLowerCase())?.id ?? null;
      return { firstName: row.firstName, middleName: row.middleName, lastName: row.lastName, displayName: row.displayName, jobTitle: row.jobTitle, website: row.website ? normalizeContactUrl(row.website) : null, birthday: row.birthday, birthdayHasYear: row.birthdayHasYear, companyId, isFavorite: false, phones: row.phones, emails: row.emails, addresses: row.addresses, socialLinks: row.socialLinks, labels: row.labels } as ContactInput;
    });
    if (format !== "csv") return [];
    return mapCsvContacts(sourceRows, mapping, companyOptions, customFields);
  }, [companyOptions, customFields, format, mapping, sourceRows, vcardRows]);

  const importCount = format === "csv" ? usage.csvImportsPerMonth : format === "vcard" ? usage.vcardImportsPerMonth : 0;
  const importLimit = format === "csv" ? plan.limits.csvImportsPerMonth : format === "vcard" ? plan.limits.vcardImportsPerMonth : 0;
  const plannedImportCount = preview ? Math.max(0, preview.validCount - (allowDuplicates ? 0 : preview.duplicates.length)) : 0;
  const remainingContacts = Math.max(0, plan.limits.contacts - usage.contacts);
  const importFeatureEnabled = format === "csv" ? plan.features.csvImport : format === "vcard" ? plan.features.vcardImport : true;
  const importLimitReached = Boolean(format && (importCount >= importLimit || !importFeatureEnabled));
  const contactLimitReached = Boolean(format && plannedImportCount > remainingContacts);

  async function upload(file?: File) {
    if (!file) return;
    setSummary(null);
    setPreview(null);
    setParseWarnings([]);
    if (file.size > 5 * 1024 * 1024) return toast.error("Files are limited to 5 MB.");
    const extension = file.name.split(".").at(-1)?.toLowerCase();
    if (extension !== "csv" && extension !== "vcf" && extension !== "vcard") return toast.error("Choose a .csv, .vcf, or .vcard file.");
    try {
      const text = await file.text();
      setFileName(file.name);
      if (extension === "csv") {
        const parsed = parseContactCsv(text);
        setHeaders(parsed.headers);
        setSourceRows(parsed.rows);
        setVcardRows([]);
        setFormat("csv");
        setMapping(parsed.mapping);
        setParseWarnings(parsed.warnings);
      } else {
        const parsed = parseVCard(text);
        if (!parsed.length) throw new Error("No valid vCard entries were found.");
        setVcardRows(parsed);
        setSourceRows([]);
        setHeaders([]);
        setFormat("vcard");
        setParseWarnings([]);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read this file.");
    }
  }

  async function checkImport() {
    if (!contactRows.length) return;
    setBusy(true);
    try {
      const response = await fetch("/api/import/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: contactRows }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not preview the import.");
      setPreview(data as PreviewResult);
      toast.success("Import preview is ready.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not preview the import.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!preview || !contactRows.length || !format) return;
    setBusy(true);
    try {
      const response = await fetch("/api/import/contacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: contactRows, format, allowDuplicates, fileName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not import contacts.");
      setSummary({ imported: data.imported, skippedDuplicates: data.skippedDuplicates, invalidRows: data.invalidRows?.length ?? 0 });
      toast.success(`${data.imported} contact${data.imported === 1 ? "" : "s"} imported.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import contacts.");
    } finally {
      setBusy(false);
    }
  }

  const exportSuffix = exportGroup ? `&groupId=${encodeURIComponent(exportGroup)}` : "";

  async function chooseBackup(file?: File) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast.error("Backup files are limited to 20 MB.");
    setBackupFile(file);
    setBackupPreview(null);
    try {
      const backup = JSON.parse(await file.text());
      setBackupBusy(true);
      const response = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ backup, dryRun: true }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not preview this backup.");
      setBackupPreview(data.preview);
      toast.success("Backup preview is ready.");
    } catch (error) {
      setBackupFile(null);
      toast.error(error instanceof Error ? error.message : "Could not read this backup.");
    } finally {
      setBackupBusy(false);
    }
  }

  async function restoreBackup() {
    if (!backupFile) return;
    setBackupBusy(true);
    try {
      const backup = JSON.parse(await backupFile.text());
      const response = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ backup, dryRun: false }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not restore this backup.");
      toast.success(`Restored ${data.restored.contacts} contacts and ${data.restored.groups} groups. ${data.skipped} duplicates skipped.`);
      setBackupFile(null);
      setBackupPreview(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not restore this backup.");
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="min-w-0 self-start">
        <CardHeader><CardTitle>Import contacts</CardTitle><p className="text-[11.5px] text-ink-muted">Upload CSV or vCard files. Preview and check before anything is saved.</p></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2 text-[11px]"><strong className="font-medium text-ink">CSV imports</strong><span className="ml-2 text-ink-muted">{usage.csvImportsPerMonth}/{plan.limits.csvImportsPerMonth} this month</span></div>
            <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2 text-[11px]"><strong className="font-medium text-ink">vCard imports</strong><span className="ml-2 text-ink-muted">{usage.vcardImportsPerMonth}/{plan.limits.vcardImportsPerMonth} this month</span></div>
          </div>

          <label htmlFor="import-file" className="flex h-[176px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface-2/40 px-5 py-6 text-center transition hover:border-brand/40 hover:bg-brand-soft/40">
            <span className="mb-2.5 flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-brand-ink shadow-xs"><Upload size={17} /></span>
            <strong className="text-[12.5px] font-medium text-ink">Choose a CSV or vCard file</strong>
            <span className="mt-0.5 text-[10.5px] text-ink-muted">Maximum 5 MB · .csv, .vcf, .vcard</span>
            <input id="import-file" type="file" className="sr-only" accept=".csv,.vcf,.vcard,text/csv,text/vcard" onChange={(event) => upload(event.target.files?.[0])} />
          </label>

          {fileName ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-[11.5px] font-medium text-ink"><FileInput size={14} className="shrink-0 text-brand-ink" /><span className="truncate">{fileName}</span><Badge variant="outline">{contactRows.length} rows</Badge></span>
              <Button variant="ghost" size="xs" onClick={() => { setFileName(""); setFormat(null); setVcardRows([]); setSourceRows([]); setPreview(null); setSummary(null); }}>Remove</Button>
            </div>
          ) : null}

          {parseWarnings.length ? <Alert tone="warning" title="CSV parsing warnings">{parseWarnings.join(" · ")}</Alert> : null}

          {format === "csv" && headers.length ? (
            <div>
              <div className="mb-2.5">
                <h3 className="text-[12px] font-semibold text-ink">Map columns</h3>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">We made a best guess. Choose the source column for each contact detail.</p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {csvFields.map(({ key, label }) => (
                  <Field key={key} label={label} htmlFor={`map-${key}`}>
                    <Select id={`map-${key}`} value={mapping[key]} onChange={(event) => { setMapping((previous) => ({ ...previous, [key]: event.target.value })); setPreview(null); }}>
                      <option value="">Not mapped</option>
                      {headers.map((header) => <option key={header} value={header}>{header}</option>)}
                    </Select>
                  </Field>
                ))}
              </div>
            </div>
          ) : null}

          {contactRows.length ? (
            <>
              <div className="table-scroll rounded-md border border-line">
                <table className="w-full min-w-[560px] text-left text-[11px]">
                  <thead className="border-b border-line bg-surface-2/50 text-[9.5px] uppercase tracking-[0.06em] text-ink-muted">
                    <tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {contactRows.slice(0, 8).map((row, index) => {
                      const validation = contactInputSchema.safeParse(row);
                      const duplicate = preview?.duplicates.find((item) => item.row === index + 1);
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2 text-ink-muted">{index + 1}</td>
                          <td className="px-3 py-2 font-medium text-ink">{row.displayName || [row.firstName, row.lastName].filter(Boolean).join(" ")}</td>
                          <td className="px-3 py-2 text-ink-muted">{row.phones[0]?.value || "—"}</td>
                          <td className="px-3 py-2 text-ink-muted">{row.emails[0]?.value || "—"}</td>
                          <td className="px-3 py-2">{!validation.success ? <Badge variant="danger">Invalid</Badge> : duplicate ? <Badge variant="warning">Possible duplicate</Badge> : <Badge variant="success">Ready</Badge>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-ink-muted">Previewing the first 8 of {contactRows.length} rows.</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {preview ? (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="success">{preview.validCount} valid</Badge>
                    <Badge variant={preview.duplicates.length ? "warning" : "neutral"}>{preview.duplicates.length} possible duplicates</Badge>
                    <Badge variant={preview.invalidRows.length ? "danger" : "neutral"}>{preview.invalidRows.length} invalid</Badge>
                  </div>
                ) : <span className="text-[10px] text-ink-muted">Check the preview to detect duplicates.</span>}
                <Button type="button" variant="secondary" size="sm" onClick={checkImport} disabled={busy}>{busy ? "Checking…" : <><RefreshCw size={13} /> Check preview</>}</Button>
              </div>

              {preview?.invalidRows.length ? <Alert tone="danger" title="Invalid rows">{preview.invalidRows.slice(0, 5).map((row) => `Row ${row.row}: ${row.errors.join(", ")}`).join(" · ")}{preview.invalidRows.length > 5 ? ` · and ${preview.invalidRows.length - 5} more` : ""}</Alert> : null}

              {preview && (importLimitReached || contactLimitReached) ? (
                <Alert tone="warning" title="Import limit reached" action={<Link href="/settings/plan" className="text-[10.5px] font-medium underline underline-offset-2">Review plans <ArrowUpRight size={11} className="inline" /></Link>}>
                  {importLimitReached ? `You have used all ${importLimit} ${format === "csv" ? "CSV" : "vCard"} imports available this month, or this import type is disabled on your plan.` : `This batch would exceed your ${plan.limits.contacts}-contact ${plan.name} plan limit. You have room for ${remainingContacts} more contact${remainingContacts === 1 ? "" : "s"}.`}
                </Alert>
              ) : null}

              {preview ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <label className="flex items-center gap-2 text-[11px] text-ink-muted"><input type="checkbox" checked={allowDuplicates} onChange={(event) => setAllowDuplicates(event.target.checked)} className="size-3.5 accent-[var(--brand-ink)]" />Allow possible duplicates</label>
                  <Button type="button" size="sm" onClick={confirmImport} disabled={busy || preview.validCount === 0 || importLimitReached || contactLimitReached || !importFeatureEnabled}>{busy ? "Importing…" : `Import ${preview.validCount - (allowDuplicates ? 0 : preview.duplicates.length)} contacts`}</Button>
                </div>
              ) : null}
            </>
          ) : null}

          {summary ? <Alert tone="success" icon={ShieldCheck} title="Import complete">{summary.imported} imported · {summary.skippedDuplicates} possible duplicates skipped · {summary.invalidRows} invalid rows.</Alert> : null}
        </CardContent>
      </Card>

      <aside className="min-w-0 space-y-4">
        <Panel title="Export contacts" description="Download your own contacts only. Private notes are never included." bodyClassName="space-y-3 p-4">
          <Field label="Export group" htmlFor="export-group" hint="Choose a group or export the full contact book.">
            <Select id="export-group" value={exportGroup} onChange={(event) => setExportGroup(event.target.value)}>
              <option value="">All contacts</option>
              {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </Select>
          </Field>
          {plan.features.exports ? <a href={`/api/export?format=csv${exportSuffix}`} className="flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-surface text-[12px] font-medium text-ink transition hover:bg-surface-2"><Download size={13} /> Export CSV</a> : <p className="rounded-md border border-warning/20 bg-warning-soft px-3 py-2 text-[10.5px] text-warning">Exports are disabled on your current plan.</p>}
          {plan.features.exports ? <a href={`/api/export?format=vcard&version=3.0${exportSuffix}`} className="flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-surface text-[12px] font-medium text-ink transition hover:bg-surface-2"><Download size={13} /> Export vCard 3.0</a> : null}
          {plan.features.exports ? <a href={`/api/export?format=vcard&version=4.0${exportSuffix}`} className="flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-surface text-[12px] font-medium text-ink transition hover:bg-surface-2"><Download size={13} /> Export vCard 4.0</a> : null}
        </Panel>
        <Panel title="Full backup" description="A complete JSON backup of contacts, groups, companies, labels, custom fields, and notes. Private notes are included because this is your own backup." bodyClassName="space-y-3 p-4">
          {plan.features.exports ? <a href="/api/backup" className="flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-surface text-[12px] font-medium text-ink transition hover:bg-surface-2"><Download size={13} /> Download backup</a> : <p className="rounded-md border border-warning/20 bg-warning-soft px-3 py-2 text-[10.5px] text-warning">Backups require export access.</p>}
          <div className="border-t border-line pt-3">
            <label htmlFor="backup-file" className="mb-1.5 block text-[11px] font-medium text-ink">Restore a backup</label>
            <input id="backup-file" type="file" accept="application/json,.json" onChange={(event) => chooseBackup(event.target.files?.[0])} className="block w-full text-[10.5px] text-ink-muted file:mr-2 file:rounded-md file:border file:border-line file:bg-surface file:px-2.5 file:py-1.5 file:text-[10.5px] file:font-medium file:text-ink" />
            {backupBusy ? <p className="mt-2 text-[10.5px] text-ink-muted">Checking backup…</p> : null}
            {backupPreview ? (
              <div className="mt-2 space-y-2 rounded-md border border-line bg-surface-2/50 p-2.5 text-[10.5px] text-ink-muted">
                <p><strong className="text-ink">{backupPreview.contacts}</strong> contacts, <strong className="text-ink">{backupPreview.groups}</strong> groups, <strong className="text-ink">{backupPreview.companies}</strong> companies, <strong className="text-ink">{backupPreview.customFields}</strong> custom fields.</p>
                <p>{backupPreview.skipped} duplicate contact{backupPreview.skipped === 1 ? "" : "s"} will be skipped. Quotas are checked before anything is written.</p>
                {backupPreview.errors.length ? <p className="text-danger">{backupPreview.errors.join(" · ")}</p> : null}
                <Button type="button" size="sm" onClick={restoreBackup} disabled={backupBusy || (backupPreview.contacts === 0 && backupPreview.groups === 0 && backupPreview.companies === 0 && backupPreview.customFields === 0)}>Restore {backupPreview.contacts} contacts</Button>
              </div>
            ) : null}
          </div>
        </Panel>
        <Alert tone="info" icon={ShieldCheck} title="Your data stays yours">
          Imports are size-limited and validated. CSV formulas are neutralized in exports. Shared contacts are not included in personal exports.
        </Alert>
      </aside>
    </div>
  );
}
