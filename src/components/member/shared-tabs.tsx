import Link from "next/link";
import { cn } from "@/lib/cn";

export function SharedTabs({ active }: { active: "with-me" | "by-me" }) {
  return (
    <div aria-label="Shared contacts view" className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="tablist">
      {[
        { href: "/shared/with-me", label: "With me", value: "with-me" },
        { href: "/shared/by-me", label: "By me", value: "by-me" },
      ].map((tab) => (
        <Link
          key={tab.value}
          aria-selected={active === tab.value}
          className={cn(
            "rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-colors",
            active === tab.value ? "bg-surface-2 text-ink shadow-sm" : "text-ink-muted hover:text-ink",
          )}
          href={tab.href}
          role="tab"
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
