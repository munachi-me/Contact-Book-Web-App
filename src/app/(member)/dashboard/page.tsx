import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Cake,
  ContactRound,
  FileInput,
  Plus,
  Share2,
  Sparkles,
  Star,
  UsersRound,
} from "lucide-react";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, companies, contactShares, contacts, groupShares, groups, shareInvitations } from "@/db/schema";
import { requireMember } from "@/lib/member-session";
import { listContacts } from "@/lib/contacts/repository";
import { loadBirthdayDashboard } from "@/lib/birthdays";
import { PageContainer } from "@/components/ui/page-container";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Alert } from "@/components/ui/alert";
import { MemberUsageCard } from "@/components/subscriptions/usage-components";
import { getMemberUsage } from "@/lib/subscriptions/usage";
import { getPlanDefinition } from "@/lib/subscriptions/plan-service";
import { activityActionLabel, activityResourceLabel } from "@/lib/activity";
import { listReminderDashboard, syncReminderNotifications } from "@/lib/reminders";
import { CalendarClock } from "lucide-react";

const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const activityFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}


export default async function DashboardPage() {
  const member = await requireMember();
  await syncReminderNotifications(member.id);
  const [contactCount, groupCount, companyCount, contactSharesWithMe, groupSharesWithMe, pendingInvitations, recent, favorites, birthdays, usage, recentActivity, reminderDashboard] = await Promise.all([
    db.select({ value: count() }).from(contacts).where(eq(contacts.ownerId, member.id)),
    db.select({ value: count() }).from(groups).where(eq(groups.ownerId, member.id)),
    db.select({ value: count() }).from(companies).where(eq(companies.ownerId, member.id)),
    db.select({ value: count() }).from(contactShares).where(eq(contactShares.recipientId, member.id)),
    db.select({ value: count() }).from(groupShares).where(eq(groupShares.recipientId, member.id)),
    db.select({ value: count() }).from(shareInvitations).where(and(eq(shareInvitations.status, "pending"), sql`lower(${shareInvitations.recipientEmail}) = ${member.email.toLowerCase()}`)),
    listContacts({ ownerId: member.id, sort: "recent", page: 1, pageSize: 5 }),
    listContacts({ ownerId: member.id, favorite: true, sort: "favorites", page: 1, pageSize: 5 }),
    loadBirthdayDashboard(member.id),
    getMemberUsage(member.id),
    db.select().from(activityLogs).where(eq(activityLogs.userId, member.id)).orderBy(desc(activityLogs.createdAt)).limit(6),
    listReminderDashboard(member.id),
  ]);

  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: member.timezone || "UTC" }).format(new Date()));
  const firstName = member.name.split(" ")[0];
  const today = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", timeZone: member.timezone || "UTC" }).format(new Date());
  const plan = await getPlanDefinition(member.subscriptionPlan);
  const pending = Number(pendingInvitations[0]?.value ?? 0);
  const sharedWithMe = Number(contactSharesWithMe[0]?.value ?? 0) + Number(groupSharesWithMe[0]?.value ?? 0);
  const stats = [
    { label: "Contacts", value: contactCount[0]?.value ?? 0, icon: ContactRound, href: "/contacts", hint: `${usage.contacts}/${plan.limits.contacts} used` },
    { label: "Groups", value: groupCount[0]?.value ?? 0, icon: UsersRound, href: "/groups", hint: "Your collections" },
    { label: "Companies", value: companyCount[0]?.value ?? 0, icon: BriefcaseBusiness, href: "/companies", hint: "Organizations" },
    { label: "Shared with you", value: sharedWithMe, icon: Share2, href: "/shared/with-me", hint: `${usage.activeSharingRelationships} shared by you` },
  ];
  const quickActions = [
    { href: "/contacts/new", label: "Add contact", icon: ContactRound },
    { href: "/groups", label: "New group", icon: UsersRound },
    { href: "/companies", label: "Add company", icon: BriefcaseBusiness },
    { href: "/import-export", label: "Import contacts", icon: FileInput },
    { href: "/shared/by-me", label: "Review sharing", icon: Share2 },
    { href: "/settings/plan", label: "Plan & usage", icon: Sparkles },
  ];
  const upcomingBirthdays = [...birthdays.todayBirthdays, ...birthdays.upcomingBirthdays].slice(0, 4);

  return (
    <PageContainer>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="eyebrow">Overview · {today}</p>
          <h1 className="type-h1 mt-1.5 text-ink">{greeting(hour)}, {firstName}.</h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-ink-muted">
            A clear view of your people, the details worth keeping, and what needs your attention.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm"><Link href="/import-export"><FileInput size={14} /> Import</Link></Button>
          <Button asChild size="sm"><Link href="/contacts/new"><Plus size={14} /> Add contact</Link></Button>
        </div>
      </div>

      {pending > 0 ? (
        <Alert
          tone="info"
          icon={Share2}
          title={`${pending} sharing invitation${pending === 1 ? "" : "s"} waiting for you`}
          className="mb-4"
          action={<Button asChild variant="secondary" size="sm"><Link href="/invitations">Review <ArrowRight size={12} /></Link></Button>}
        >
          Review shared contacts and groups before they appear in your workspace.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href, hint }) => (
          <Link key={label} href={href} className="group">
            <Card className="h-full p-4 transition-colors group-hover:border-line-strong">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-ink-muted">{label}</span>
                <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted transition-colors group-hover:text-brand-ink"><Icon size={14} /></span>
              </div>
              <p className="mt-2.5 tabular text-[26px] font-semibold leading-none tracking-[-0.04em] text-ink">{value}</p>
              <p className="mt-1.5 text-[10.5px] text-ink-muted">{hint}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Panel
            title="Recently updated"
            description="A quick way back to the details you touched last."
            action={<Button asChild variant="ghost" size="xs"><Link href="/contacts">All contacts <ArrowRight size={12} /></Link></Button>}
            bodyClassName="divide-y divide-line"
          >
            {recent.contacts.length ? recent.contacts.map((contact) => {
              const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
              return (
                <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60 sm:px-5">
                  <Avatar name={name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink">{name}</p>
                    <p className="truncate text-[10.5px] text-ink-muted">{contact.jobTitle || contact.phones[0]?.value || contact.emails[0]?.value || "Contact details"}</p>
                  </div>
                  {contact.isFavorite ? <Star size={12} className="fill-warning text-warning" /> : null}
                  <span className="hidden text-[10.5px] text-ink-muted sm:block">{dateFormatter.format(contact.updatedAt)}</span>
                  <ArrowUpRight size={13} className="text-ink-muted" />
                </Link>
              );
            }) : (
              <div className="p-4">
                <EmptyState icon={ContactRound} title="Your contact book is ready" description="Add your first contact to keep the important details in one place." action={<Button asChild size="sm"><Link href="/contacts/new"><Plus size={13} /> Add first contact</Link></Button>} />
              </div>
            )}
          </Panel>

          <Panel title="Quick actions" description="The things you do most, one click away." bodyClassName="grid grid-cols-2 gap-px overflow-hidden rounded-b-lg bg-line sm:grid-cols-3">
            {quickActions.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="group flex items-center gap-2.5 bg-surface px-3.5 py-3 transition-colors hover:bg-surface-2/70">
                <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted transition-colors group-hover:text-brand-ink"><Icon size={14} /></span>
                <span className="text-[11.5px] font-medium text-ink-soft group-hover:text-ink">{label}</span>
                <ArrowUpRight size={12} className="ml-auto text-ink-muted/60 transition group-hover:text-brand-ink" />
              </Link>
            ))}
          </Panel>

          <Panel
            title="Recent activity"
            description="A record of changes in your personal workspace."
            action={<Button asChild variant="ghost" size="xs"><Link href="/activity">View all <ArrowRight size={12} /></Link></Button>}
            bodyClassName="divide-y divide-line"
          >
            {recentActivity.length ? recentActivity.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted"><Activity size={13} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-ink">{activityActionLabel(entry.action)}</p>
                  <p className="text-[10px] text-ink-muted">{activityResourceLabel(entry.resourceType)}</p>
                </div>
                <time className="shrink-0 text-[10px] text-ink-muted">{activityFormatter.format(entry.createdAt)}</time>
              </div>
            )) : <p className="px-4 py-6 text-center text-[11.5px] text-ink-muted">Activity will appear here as you add and update contacts.</p>}
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <MemberUsageCard usage={usage} plan={plan} compact />

          <Panel
            title="Follow-ups"
            description="Reminders in your local timezone."
            action={<Button asChild variant="ghost" size="xs"><Link href="/contacts?hasReminder=true">All reminders <ArrowRight size={12} /></Link></Button>}
            bodyClassName="divide-y divide-line"
          >
            {[...reminderDashboard.overdue, ...reminderDashboard.today, ...reminderDashboard.upcoming].length ? [...reminderDashboard.overdue, ...reminderDashboard.today, ...reminderDashboard.upcoming].slice(0, 5).map((reminder) => (
              <Link key={reminder.id} href={`/contacts/${reminder.contactId}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-md border ${reminder.dueAt < new Date() ? "border-danger/20 bg-danger-soft text-danger" : "border-line bg-surface-2 text-ink-muted"}`}><CalendarClock size={13} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-ink">{reminder.title}</p>
                  <p className="truncate text-[10px] text-ink-muted">{reminder.contactName} · {new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: reminderDashboard.timezone }).format(reminder.dueAt)}</p>
                </div>
                <Badge variant={reminder.dueAt < new Date() ? "danger" : "neutral"}>{reminder.dueAt < new Date() ? "Overdue" : "Upcoming"}</Badge>
              </Link>
            )) : (
              <div className="px-4 py-7 text-center">
                <CalendarClock size={18} className="mx-auto text-ink-muted" />
                <p className="mt-2 text-[11.5px] font-medium text-ink">No follow-ups scheduled</p>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">Add a reminder from any contact to see it here.</p>
              </div>
            )}
          </Panel>

          <Panel
            title="Upcoming birthdays"
            description="In your local timezone."
            action={<Button asChild variant="ghost" size="xs"><Link href="/birthdays">Calendar <ArrowRight size={12} /></Link></Button>}
            bodyClassName="divide-y divide-line"
          >
            {upcomingBirthdays.length ? upcomingBirthdays.map((contact) => (
              <Link key={contact.id} href={`/contacts/${contact.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-warning/20 bg-warning-soft text-warning"><Cake size={13} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-ink">{contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ")}</p>
                  <p className="text-[10px] text-ink-muted">{contact.daysUntil === 0 ? "Today" : `In ${contact.daysUntil} day${contact.daysUntil === 1 ? "" : "s"}`}</p>
                </div>
                <Badge variant={contact.daysUntil === 0 ? "warning" : "neutral"}>
                  {new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: birthdays.timezone }).format(new Date(`${contact.date}T12:00:00Z`))}
                </Badge>
              </Link>
            )) : (
              <div className="px-4 py-7 text-center">
                <Cake size={18} className="mx-auto text-ink-muted" />
                <p className="mt-2 text-[11.5px] font-medium text-ink">No birthdays coming up</p>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">Add a birthday to any contact to see reminders here.</p>
              </div>
            )}
          </Panel>

          <Panel
            title="Favorites"
            description="Your go-to people."
            action={<Link href="/contacts?favorite=true" className="text-[10.5px] font-medium text-brand-ink hover:underline">View all</Link>}
          >
            {favorites.contacts.length ? (
              <div className="flex flex-wrap gap-1.5 p-3.5">
                {favorites.contacts.map((contact) => {
                  const name = contact.displayName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
                  return (
                    <Link key={contact.id} href={`/contacts/${contact.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2/50 py-1 pl-1 pr-2.5 text-[11px] font-medium text-ink-soft transition hover:border-brand/30 hover:text-brand-ink">
                      <Avatar name={name} size="xs" className="size-5 text-[8px]" /> {name}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="px-4 py-6 text-center text-[11px] text-ink-muted">Mark people as favorites for quick access.</p>
            )}
          </Panel>
        </div>
      </div>
    </PageContainer>
  );
}
