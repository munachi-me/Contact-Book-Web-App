import Link from "next/link";
import { ArrowRight, Cake, Check, ContactRound, Search, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";

const previewContacts = [
  { name: "Amara Okafor", company: "Northstar Studio", initials: "AO", color: "bg-[#e4edff] text-[#3968ca]", detail: "Design · birthday in 4 days" },
  { name: "Daniel Mensah", company: "Fieldwork Labs", initials: "DM", color: "bg-[#e5f5ef] text-[#248260]", detail: "Product · shared with you" },
  { name: "Nia Williams", company: "Independent", initials: "NW", color: "bg-[#fff0dc] text-[#ac6b1c]", detail: "Consultant · favorite" },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[var(--page)] text-[var(--text)]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <header className="flex h-[82px] items-center justify-between border-b border-[var(--border)]">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--accent)] text-white shadow-lg shadow-blue-500/15"><ContactRound size={21} /></span>
            <span className="leading-tight"><strong className="block text-sm font-bold tracking-tight">Contact Book</strong><small className="block pt-0.5 text-[10px] font-medium text-[var(--muted)]">Keep everyone close</small></span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]">Sign in</Link>
            <Button asChild size="sm"><Link href="/register">Create account <ArrowRight size={15} /></Link></Button>
          </nav>
        </header>

        <section className="grid min-h-[680px] items-center gap-14 py-16 lg:grid-cols-[0.94fr_1.06fr] lg:py-20">
          <div className="max-w-[540px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--muted)] shadow-sm"><Sparkles size={14} className="text-[var(--accent)]" /> A calmer way to stay connected</div>
            <h1 className="max-w-[520px] text-[42px] font-bold leading-[1.08] tracking-[-0.045em] sm:text-[56px]">People first.<br /><span className="text-[var(--accent)]">Details remembered.</span></h1>
            <p className="mt-6 max-w-[470px] text-[16px] leading-7 text-[var(--muted)]">A thoughtful home for the people in your life. Organize your contacts, keep important context close, and share the right details with your team.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/register">Get started free <ArrowRight size={17} /></Link></Button>
              <Button asChild size="lg" variant="secondary"><Link href="/login">Sign in</Link></Button>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-[var(--muted)]">
              <span className="flex items-center gap-2"><Check size={15} className="text-[var(--success)]" /> Private by default</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-[var(--success)]" /> Email & password only</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-[var(--success)]" /> No email delivery needed</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[590px]">
            <div className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--accent)_9%,transparent),transparent_70%)] blur-2xl" />
            <div className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_28px_90px_rgba(43,70,130,0.14)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
                <div className="flex items-center gap-3"><span className="flex size-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"><ContactRound size={17} /></span><span className="text-sm font-bold">Your contacts</span></div>
                <span className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--muted)]">Preview</span>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div><h2 className="text-xl font-bold tracking-tight">Good morning, Alex</h2><p className="mt-1 text-xs text-[var(--muted)]">A little more organized, one connection at a time.</p></div>
                <span className="hidden size-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)] sm:flex">AL</span>
              </div>
              <div className="grid grid-cols-3 gap-2 px-5 pb-4">
                {[{ label: "People", value: "Contacts", icon: ContactRound }, { label: "Together", value: "Shared", icon: UsersRound }, { label: "Remember", value: "Birthdays", icon: Cake }].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3"><Icon size={16} className="text-[var(--accent)]" /><p className="mt-3 text-[10px] text-[var(--muted)]">{label}</p><p className="text-xs font-semibold">{value}</p></div>)}
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3.5">
                <h3 className="text-xs font-semibold">Recently added</h3>
                <span className="flex items-center gap-1.5 text-[10px] text-[var(--muted)]"><Search size={12} /> Search everything</span>
              </div>
              <div className="px-3 pb-3">
                {previewContacts.map((contact) => <div key={contact.name} className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-[var(--surface-muted)]">
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${contact.color}`}>{contact.initials}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{contact.name}</p><p className="truncate text-[10px] text-[var(--muted)]">{contact.company}</p></div>
                  <span className="hidden text-[10px] text-[var(--muted)] sm:inline">{contact.detail}</span>
                </div>)}
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3.5">
                <span className="flex items-center gap-2 text-[10px] font-medium text-[var(--muted)]"><ShieldCheck size={14} className="text-[var(--success)]" /> Your private notes stay private</span>
                <span className="text-[10px] font-semibold text-[var(--accent)]">Designed around trust</span>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow)] sm:flex sm:items-center sm:gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#fff1dd] text-[#ad711f]"><Cake size={17} /></span>
              <span><strong className="block text-[11px]">Birthday coming up</strong><small className="mt-1 block text-[10px] text-[var(--muted)]">A thoughtful reminder, on your terms</small></span>
            </div>
          </div>
        </section>

        <section className="grid gap-6 border-t border-[var(--border)] py-10 sm:grid-cols-3">
          {[
            { icon: ContactRound, title: "A real home for details", text: "Numbers, addresses, companies, notes, and the small things you want to remember." },
            { icon: UsersRound, title: "Share with intention", text: "Invite registered members and choose whether they can view or edit a contact or group." },
            { icon: ShieldCheck, title: "Privacy that is explicit", text: "Your private notes stay yours. Shared access is clear, scoped, and revocable." },
          ].map(({ icon: Icon, title, text }) => <article key={title} className="flex gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Icon size={19} /></span><div><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">{text}</p></div></article>)}
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] py-6 text-[11px] text-[var(--muted)]"><span>Contact Book 2.0 · Keep your people close.</span><span className="flex flex-wrap items-center gap-3"><span>Passwords stay private · No email provider connected</span><Link href="/admin/login" className="font-semibold hover:text-[var(--accent)]">Administrator access</Link></span></footer>
      </div>
    </main>
  );
}
