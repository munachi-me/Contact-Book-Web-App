import Link from "next/link";
import { Bell, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { MemberUserMenu } from "@/components/member/user-menu";
import { MemberSearch } from "@/components/member/member-search";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export function MemberTopbar({ name, email, hasAvatar = false, notificationCount = 0 }: { name: string; email: string; hasAvatar?: boolean; notificationCount?: number }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-[var(--header-bg)] px-4 backdrop-blur-xl sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link href="/dashboard" className="lg:hidden" aria-label="Contact Book home">
          <Logo size={26} showVersion={false} />
        </Link>
        <MemberSearch />
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button asChild variant="primary" size="sm" className="mr-1 hidden sm:inline-flex">
          <Link href="/contacts/new"><Plus size={14} /> New contact</Link>
        </Button>
        <Link
          href="/notifications"
          className="relative inline-flex size-8 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink"
          aria-label={notificationCount ? `${notificationCount} unread notifications` : "Notifications"}
          title="Notifications"
        >
          <Bell size={16} />
          {notificationCount > 0 ? <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand ring-2 ring-[var(--header-bg)]" /> : null}
        </Link>
        <ThemeToggle persist />
        <span className="mx-1 h-5 w-px bg-line" />
        <MemberUserMenu name={name} email={email} hasAvatar={hasAvatar} />
      </div>
    </header>
  );
}
