import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface-2/40 px-6 py-10 text-center",
        className,
      )}
    >
      <span className="mb-3 flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted shadow-xs">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[12.5px] leading-5 text-ink-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
