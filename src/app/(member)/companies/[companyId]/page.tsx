import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowUpRight, ChevronRight, Globe2, Mail, MapPin, Phone } from "lucide-react";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { Avatar } from "@/components/ui/avatar";
import { CompanyForm } from "@/components/member/company-form";
import { EmptyState } from "@/components/ui/empty-state";
import { ContactRound } from "lucide-react";

export default async function CompanyPage({ params }: { params: Promise<{ companyId: string }> }) {
  const member = await requireMember();
  const { companyId } = await params;
  const [company] = await db.select().from(companies).where(and(eq(companies.id, companyId), eq(companies.ownerId, member.id))).limit(1);
  if (!company) notFound();
  const associatedContacts = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, displayName: contacts.displayName, jobTitle: contacts.jobTitle })
    .from(contacts).where(and(eq(contacts.companyId, companyId), eq(contacts.ownerId, member.id))).orderBy(asc(contacts.lastName), asc(contacts.firstName));
  const address = [company.addressLine1, company.addressLine2, company.city, company.region, company.postalCode, company.country].filter(Boolean).join(", ");

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Link href="/companies" className="hover:text-ink">Companies</Link><ChevronRight size={12} /><span className="truncate font-medium text-ink-soft">{company.name}</span>
      </nav>
      <PageHeader eyebrow="Company record" title={company.name} description={company.industry || "Organization details and associated contacts."} actions={<Badge variant="neutral">{associatedContacts.length} contact{associatedContacts.length === 1 ? "" : "s"}</Badge>} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Panel title="Company information" description="Saved to your personal workspace." bodyClassName="grid gap-3 p-4 sm:grid-cols-2">
            {company.industry ? <div><p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">Industry</p><p className="mt-1 text-[12px] text-ink">{company.industry}</p></div> : null}
            {company.email ? <div><p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">Email</p><a className="mt-1 flex items-center gap-1 break-all text-[12px] text-brand-ink hover:underline" href={`mailto:${company.email}`}><Mail size={12} />{company.email}</a></div> : null}
            {company.phone ? <div><p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">Phone</p><a className="mt-1 flex items-center gap-1 text-[12px] text-ink" href={`tel:${company.phone}`}><Phone size={12} />{company.phone}</a></div> : null}
            {company.website ? <div><p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">Website</p><a className="mt-1 flex items-center gap-1 break-all text-[12px] text-brand-ink hover:underline" href={company.website} target="_blank" rel="noreferrer"><Globe2 size={12} />{company.website}<ArrowUpRight size={11} /></a></div> : null}
            {address ? <div className="sm:col-span-2"><p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">Address</p><p className="mt-1 flex items-start gap-1 text-[12px] text-ink"><MapPin size={12} className="mt-0.5 shrink-0 text-ink-muted" />{address}</p></div> : null}
            {company.description ? <p className="text-[12px] leading-5 text-ink-muted sm:col-span-2">{company.description}</p> : null}
            {company.notes ? <div className="rounded-md border border-line bg-surface-2/50 p-2.5 text-[11.5px] leading-5 text-ink-soft sm:col-span-2">{company.notes}</div> : null}
          </Panel>

          <Panel title="People here" description="Contacts linked to this company." action={<Badge variant="brand">{associatedContacts.length}</Badge>} bodyClassName="divide-y divide-line">
            {associatedContacts.length ? associatedContacts.map((contact) => {
              const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
              return (
                <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-surface-2/60">
                  <Avatar name={name} size="sm" />
                  <span className="min-w-0 flex-1"><strong className="block truncate text-[12px] font-medium text-ink">{name}</strong><small className="text-[10.5px] text-ink-muted">{contact.jobTitle || "Contact"}</small></span>
                  <ChevronRight size={13} className="text-ink-muted" />
                </Link>
              );
            }) : <div className="p-4"><EmptyState icon={ContactRound} title="No contacts linked" description="Edit a contact and choose this company to connect them." /></div>}
          </Panel>
        </div>
        <div className="min-w-0"><CompanyForm initial={company} /></div>
      </div>
    </PageContainer>
  );
}
