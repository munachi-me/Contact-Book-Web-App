import { ThemeSync } from "@/components/theme-provider";
import { AdminSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminLogoutButton } from "@/components/logout-button";
import { requireAdminPage } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const admin = await requireAdminPage();
  return (
    <div className="app-shell admin-shell">
      <ThemeSync theme="dark" />
      <AdminSidebar username={admin.username} />
      <div className="app-main">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--page)_92%,transparent)] px-5 backdrop-blur-xl sm:px-8">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Operations</p><p className="mt-0.5 text-xs font-semibold text-[var(--text)]">Platform administration</p></div>
          <div className="flex items-center gap-1"><span className="mr-2 hidden rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)] sm:inline">Signed in as {admin.username}</span><ThemeToggle /><AdminLogoutButton /></div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
