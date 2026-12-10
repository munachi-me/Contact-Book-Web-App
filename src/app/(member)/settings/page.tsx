import Link from "next/link";
import { ArrowRight, Bell, ContactRound, KeyRound, Palette, Sparkles, UserRound } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";

const sections = [
  { href: "/settings/profile", title: "Profile", description: "Your name, profile photo, and account email address.", icon: UserRound },
  { href: "/settings/security", title: "Security", description: "Change your password and review active sessions.", icon: KeyRound },
  { href: "/settings/preferences", title: "Preferences", description: "Theme, timezone, and in-app reminders.", icon: Palette },
  { href: "/plans", title: "Plan & usage", description: "Review your Free plan limits and what is coming next.", icon: Sparkles },
];

export default async function SettingsPage() {
  await requireMember();
  return <PageContainer><PageHeader eyebrow="Your account" title="Settings" icon={ContactRound} description="Manage the details and preferences behind your workspace." /><div className="grid gap-3 md:grid-cols-2">{sections.map(({ href, title, description, icon: Icon }) => <Link key={href} href={href} className="group"><Card className="flex h-full items-start gap-4 p-5 transition group-hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--border))]"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Icon size={18} /></span><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1 text-xs leading-5 text-[var(--muted)]">{description}</p></div><ArrowRight size={15} className="mt-1 shrink-0 text-[var(--muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" /></Card></Link>)}</div><p className="mt-6 flex items-center gap-2 text-[11px] text-[var(--muted)]"><Bell size={14} /> Contact Book never sends email or push notifications.</p></PageContainer>;
}
