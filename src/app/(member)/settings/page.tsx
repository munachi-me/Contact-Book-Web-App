import Link from "next/link";
import { ArrowRight, Bell, KeyRound, ListChecks, Palette, Sparkles, UserRound } from "lucide-react";
import { requireMember } from "@/lib/member-session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";

const sections = [
  { href: "/settings/profile", title: "Profile", description: "Your name, profile photo, and account email address.", icon: UserRound },
  { href: "/settings/security", title: "Security", description: "Change your password and review active sessions.", icon: KeyRound },
  { href: "/settings/preferences", title: "Preferences", description: "Theme, timezone, and in-app reminders.", icon: Palette },
  { href: "/settings/custom-fields", title: "Custom fields", description: "Add structured details that appear on every contact.", icon: ListChecks },
  { href: "/settings/plan", title: "Plan & usage", description: "Review your current plan limits and what is coming next.", icon: Sparkles },
];

export default async function SettingsPage() {
  const member = await requireMember();
  return (
    <PageContainer>
      <PageHeader eyebrow="Your account" title="Settings" description="Manage the details and preferences behind your workspace." />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <Avatar name={member.name} size="lg" src={member.avatarKey ? "/api/account/image" : null} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">{member.name}</p>
          <p className="truncate text-[11px] text-ink-muted">{member.email}</p>
        </div>
        <Badge variant="success" className="capitalize">{member.subscriptionPlan} plan</Badge>
        <Badge variant={member.status === "active" ? "neutral" : "danger"} className="capitalize">{member.status}</Badge>
      </Card>

      <div className="grid gap-2.5 md:grid-cols-2">
        {sections.map(({ href, title, description, icon: Icon }) => (
          <Link key={href} href={href} className="group">
            <Card className="flex h-full items-start gap-3 p-4 transition-colors group-hover:border-line-strong">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted transition-colors group-hover:text-brand-ink"><Icon size={15} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[12.5px] font-semibold text-ink">{title}</h2>
                <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{description}</p>
              </div>
              <ArrowRight size={14} className="mt-1 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-brand-ink" />
            </Card>
          </Link>
        ))}
      </div>
      <p className="mt-5 flex items-center gap-1.5 text-[10.5px] text-ink-muted"><Bell size={12} /> Contact Book never sends email or push notifications.</p>
    </PageContainer>
  );
}
