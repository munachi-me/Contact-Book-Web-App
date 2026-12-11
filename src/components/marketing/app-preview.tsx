import { Cake, ContactRound, LayoutDashboard, Search, Settings2, Share2, Sparkles, Star, UsersRound } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";

function WindowChrome({ path }: { path: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-line bg-surface-2/60 px-3 py-2">
      <div className="flex gap-1.5">
        <span className="size-2 rounded-full bg-line-strong" />
        <span className="size-2 rounded-full bg-line-strong" />
        <span className="size-2 rounded-full bg-line-strong" />
      </div>
      <div className="mx-auto flex h-5 max-w-[240px] flex-1 items-center justify-center rounded border border-line bg-surface px-2 text-[9px] text-ink-muted">
        app.contactbook.app{path}
      </div>
      <span className="hidden text-[9px] text-ink-muted sm:block">Preview</span>
    </div>
  );
}

function MiniSidebar() {
  const items = [
    { icon: LayoutDashboard, label: "Overview", active: true },
    { icon: ContactRound, label: "Contacts" },
    { icon: UsersRound, label: "Groups" },
    { icon: Cake, label: "Birthdays" },
    { icon: Share2, label: "Shared" },
    { icon: Sparkles, label: "Plan" },
    { icon: Settings2, label: "Settings" },
  ];
  return (
    <aside className="hidden w-36 shrink-0 flex-col border-r border-line bg-surface px-2 py-3 sm:flex">
      <div className="mb-4 flex items-center gap-2 px-1.5">
        <LogoMark size={18} />
        <span className="text-[10px] font-semibold tracking-[-0.02em]">Contact Book</span>
      </div>
      <div className="space-y-0.5">
        {items.map(({ icon: Icon, label, active }) => (
          <div key={label} className={`flex items-center gap-1.5 rounded px-1.5 py-1.5 text-[9.5px] ${active ? "bg-surface-2 font-medium text-ink" : "text-ink-muted"}`}>
            <Icon size={11} /> {label}
          </div>
        ))}
      </div>
      <div className="mt-auto rounded border border-line bg-surface-2/60 p-2">
        <p className="text-[8px] font-medium text-ink-muted">Free plan</p>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full w-[72%] rounded-full bg-brand" /></div>
        <p className="mt-1 text-[8px] text-ink-muted">72 / 100 contacts</p>
      </div>
    </aside>
  );
}

export function AppPreview() {
  const contacts = [
    { name: "Amara Okafor", role: "Design lead · Northstar", tag: "Design", initials: "AO" },
    { name: "Daniel Mensah", role: "Product · Fieldwork Labs", tag: "Work", initials: "DM" },
    { name: "Nia Williams", role: "Independent consultant", tag: "Client", initials: "NW" },
    { name: "Leo Martins", role: "Engineering · Northstar", tag: "Team", initials: "LM" },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/dashboard" />
      <div className="flex">
        <MiniSidebar />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <div>
              <p className="text-[8.5px] font-medium uppercase tracking-[0.12em] text-brand-ink">Overview</p>
              <p className="mt-0.5 text-[12px] font-semibold tracking-[-0.02em]">Good morning, Alex</p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 items-center gap-1 rounded border border-line bg-surface-2 px-1.5 text-[8px] text-ink-muted"><Search size={8} /> Search</span>
              <span className="flex size-5 items-center justify-center rounded-full bg-brand-soft text-[7.5px] font-semibold text-brand-ink">AL</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-3">
            {[
              { label: "Contacts", value: "72", icon: ContactRound },
              { label: "Groups", value: "3", icon: UsersRound },
              { label: "Shared", value: "8", icon: Share2 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded border border-line bg-surface-2/40 p-2">
                <div className="flex items-center justify-between text-ink-muted"><span className="text-[8px]">{label}</span><Icon size={9} /></div>
                <p className="mt-1.5 text-[15px] font-semibold tracking-[-0.03em]">{value}</p>
              </div>
            ))}
          </div>
          <div className="px-3 pb-3">
            <div className="overflow-hidden rounded border border-line">
              <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-2 py-1.5">
                <span className="text-[8.5px] font-medium">Recently updated</span>
                <span className="text-[8px] text-ink-muted">All contacts</span>
              </div>
              {contacts.map((contact) => (
                <div key={contact.name} className="flex items-center gap-2 border-b border-line px-2 py-1.5 last:border-0">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[7px] font-semibold text-brand-ink">{contact.initials}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[9px] font-medium">{contact.name}</p>
                    <p className="truncate text-[7.5px] text-ink-muted">{contact.role}</p>
                  </div>
                  <Badge variant="neutral" className="hidden px-1 py-0 text-[7px] sm:inline-flex">{contact.tag}</Badge>
                  <Star size={8} className="text-ink-muted" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <aside className="hidden w-32 shrink-0 border-l border-line bg-surface-2/30 p-2.5 lg:block">
          <p className="text-[8px] font-medium uppercase tracking-[0.1em] text-ink-muted">Upcoming</p>
          <div className="mt-2 space-y-2">
            {[
              { name: "Amara Okafor", when: "In 4 days" },
              { name: "Leo Martins", when: "In 9 days" },
              { name: "Nia Williams", when: "In 12 days" },
            ].map((person) => (
              <div key={person.name} className="rounded border border-line bg-surface p-1.5">
                <div className="flex items-center gap-1 text-[7.5px] text-ink-muted"><Cake size={8} /> {person.when}</div>
                <p className="mt-1 truncate text-[8px] font-medium">{person.name}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded border border-line bg-surface p-1.5">
            <p className="text-[7.5px] font-medium">Plan usage</p>
            {[{ l: "Contacts", v: 72 }, { l: "Groups", v: 3 }, { l: "Companies", v: 6 }].map((row) => (
              <div key={row.l} className="mt-1.5">
                <div className="flex justify-between text-[7px] text-ink-muted"><span>{row.l}</span><span>{row.v}</span></div>
                <div className="mt-0.5 h-0.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-brand" style={{ width: `${row.l === "Contacts" ? 72 : row.l === "Groups" ? 60 : 60}%` }} /></div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

export function DirectoryPreview() {
  const rows = [
    { name: "Amara Okafor", company: "Northstar Studio", phone: "+234 803 555 0142", tag: "Design", fav: true },
    { name: "Daniel Mensah", company: "Fieldwork Labs", phone: "+233 24 555 0198", tag: "Work", fav: false },
    { name: "Nia Williams", company: "Independent", phone: "+44 7700 900 318", tag: "Client", fav: true },
    { name: "Leo Martins", company: "Northstar Studio", phone: "+351 912 555 044", tag: "Team", fav: false },
    { name: "Sofia Reyes", company: "Cedar & Co", phone: "+34 611 555 092", tag: "Partner", fav: false },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/contacts" />
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-semibold tracking-[-0.02em]">Contacts</span>
          <Badge variant="neutral" className="text-[7.5px]">72 of 100</Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 items-center gap-1 rounded border border-line bg-surface-2 px-1.5 text-[8px] text-ink-muted"><Search size={8} /> Search</span>
          <span className="rounded bg-brand px-1.5 py-1 text-[8px] font-medium text-brand-contrast">Add contact</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left">
          <thead>
            <tr className="border-b border-line bg-surface-2/40 text-[7.5px] uppercase tracking-[0.08em] text-ink-muted">
              <th className="px-3 py-1.5 font-medium">Name</th>
              <th className="px-2 py-1.5 font-medium">Company</th>
              <th className="px-2 py-1.5 font-medium">Phone</th>
              <th className="px-3 py-1.5 font-medium">Tag</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-b border-line last:border-0">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex size-5 items-center justify-center rounded-full bg-brand-soft text-[7px] font-semibold text-brand-ink">{row.name.split(" ").map((p) => p[0]).join("")}</span>
                    <span className="text-[9px] font-medium">{row.name}</span>
                    {row.fav ? <Star size={8} className="fill-warning text-warning" /> : null}
                  </div>
                </td>
                <td className="px-2 py-2 text-[8.5px] text-ink-muted">{row.company}</td>
                <td className="px-2 py-2 text-[8.5px] text-ink-muted">{row.phone}</td>
                <td className="px-3 py-2"><Badge variant="neutral" className="text-[7px]">{row.tag}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ContactPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/contacts/amara" />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-12 items-center justify-center rounded-lg bg-brand-soft text-[14px] font-semibold text-brand-ink">AO</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[14px] font-semibold tracking-[-0.02em]">Amara Okafor</p>
              <Badge variant="warning" className="text-[7.5px]">Favorite</Badge>
            </div>
            <p className="mt-0.5 text-[9px] text-ink-muted">Design lead at Northstar Studio</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="neutral" className="text-[7px]">Design</Badge>
              <Badge variant="neutral" className="text-[7px]">Client</Badge>
              <Badge variant="outline" className="text-[7px]">Studio circle</Badge>
            </div>
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {[
            { label: "Mobile", value: "+234 803 555 0142" },
            { label: "Work email", value: "amara@northstar.studio" },
            { label: "Birthday", value: "14 February" },
            { label: "Website", value: "northstar.studio" },
          ].map((item) => (
            <div key={item.label} className="rounded border border-line bg-surface-2/40 px-2.5 py-2">
              <p className="text-[7px] uppercase tracking-[0.08em] text-ink-muted">{item.label}</p>
              <p className="mt-0.5 truncate text-[8.5px] font-medium">{item.value}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded border border-line p-2.5">
          <p className="text-[8px] font-medium">Private note</p>
          <p className="mt-1 text-[8px] leading-4 text-ink-muted">Prefers a call before 10am. Met at the Lagos design summit.</p>
        </div>
      </div>
    </div>
  );
}

export function SharingPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/shared/by-me" />
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <span className="text-[12px] font-semibold tracking-[-0.02em]">Shared by me</span>
        <Badge variant="brand" className="text-[7.5px]">8 active</Badge>
      </div>
      <div className="divide-y divide-line">
        {[
          { name: "Daniel Mensah", resource: "Design partners", permission: "Editor" },
          { name: "Nia Williams", resource: "Amara Okafor", permission: "Viewer" },
          { name: "Sofia Reyes", resource: "Client network", permission: "Viewer" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 px-3 py-2.5">
            <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 text-[7px] font-semibold text-ink-soft">{row.name.split(" ").map((p) => p[0]).join("")}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-medium">{row.resource}</p>
              <p className="text-[7.5px] text-ink-muted">Shared with {row.name}</p>
            </div>
            <Badge variant={row.permission === "Editor" ? "warning" : "neutral"} className="text-[7px]">{row.permission}</Badge>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 border-t border-line bg-surface-2/40 px-3 py-2 text-[8px] text-ink-muted">
        <Share2 size={9} /> Access can be revoked at any time.
      </div>
    </div>
  );
}

export function GroupsPreview() {
  const groups = [
    { name: "Design partners", detail: "8 contacts · shared with Nia", tone: "Viewer" },
    { name: "Northstar team", detail: "12 contacts · private", tone: "Owner" },
    { name: "Clients", detail: "6 contacts · 2 active shares", tone: "Editor" },
    { name: "Family", detail: "9 contacts · private", tone: "Owner" },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/groups" />
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <div><p className="text-[8px] uppercase tracking-[0.12em] text-ink-muted">Organize</p><p className="text-[12px] font-semibold tracking-[-0.02em]">Groups <span className="font-normal text-ink-muted">· 4 of 5</span></p></div>
        <span className="rounded bg-brand px-1.5 py-1 text-[8px] font-medium text-[var(--brand-contrast)]">New group</span>
      </div>
      <div className="divide-y divide-line">
        {groups.map((group) => (
          <div key={group.name} className="flex items-center gap-2 px-3 py-2.5">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><UsersRound size={12} /></span>
            <div className="min-w-0 flex-1"><p className="text-[9.5px] font-medium">{group.name}</p><p className="text-[8px] text-ink-muted">{group.detail}</p></div>
            <Badge variant={group.tone === "Owner" ? "neutral" : "brand"} className="text-[7px]">{group.tone}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BirthdaysPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/birthdays" />
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <div><p className="text-[8px] uppercase tracking-[0.12em] text-ink-muted">Relationships</p><p className="text-[12px] font-semibold tracking-[-0.02em]">Upcoming birthdays</p></div>
        <Badge variant="neutral" className="text-[7.5px]">Next 30 days</Badge>
      </div>
      <div className="p-3">
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className={`flex h-7 items-center justify-center rounded text-[8px] ${i === 4 ? "bg-brand text-[var(--brand-contrast)]" : i === 8 ? "bg-brand-soft font-medium text-brand-ink" : "text-ink-muted"}`}>{i + 8}</div>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {[{ name: "Amara Okafor", date: "14 Feb", days: "In 4 days" }, { name: "Leo Martins", date: "19 Feb", days: "In 9 days" }, { name: "Nia Williams", date: "22 Feb", days: "In 12 days" }].map((person) => (
            <div key={person.name} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2">
              <span className="flex size-6 items-center justify-center rounded-md bg-warning-soft text-warning"><Cake size={11} /></span>
              <div className="min-w-0 flex-1"><p className="text-[9px] font-medium">{person.name}</p><p className="text-[8px] text-ink-muted">{person.days}</p></div>
              <span className="text-[8px] text-ink-muted">{person.date}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlanUsagePreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
      <WindowChrome path="/plans" />
      <div className="border-b border-line px-3 py-2.5">
        <p className="text-[8px] uppercase tracking-[0.12em] text-ink-muted">Account</p>
        <div className="flex items-center gap-2"><p className="text-[12px] font-semibold tracking-[-0.02em]">Plan & usage</p><Badge variant="brand" className="text-[7px]">Free</Badge></div>
      </div>
      <div className="grid gap-2 p-3 sm:grid-cols-2">
        {[{ label: "Contacts", used: 72, max: 100 }, { label: "Groups", used: 3, max: 5 }, { label: "Companies", used: 6, max: 10 }, { label: "Active shares", used: 8, max: 20 }].map((row) => (
          <div key={row.label} className="rounded-lg border border-line p-2.5">
            <div className="flex items-baseline justify-between"><span className="text-[8px] text-ink-muted">{row.label}</span><span className="text-[9px] font-medium tabular">{row.used} / {row.max}</span></div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-brand" style={{ width: `${(row.used / row.max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="border-t border-line bg-surface-2/40 px-3 py-2 text-[8px] text-ink-muted">Monthly imports: 1 of 3 CSV · 0 of 3 vCard</div>
    </div>
  );
}
