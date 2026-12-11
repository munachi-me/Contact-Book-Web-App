import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  className,
  breadcrumb,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  className?: string;
  breadcrumb?: React.ReactNode;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        {breadcrumb ? <div className="mb-2">{breadcrumb}</div> : null}
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h1 className="type-h1 flex items-center gap-2.5 text-ink">
          {Icon ? (
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-muted sm:flex">
              <Icon size={16} strokeWidth={1.8} />
            </span>
          ) : null}
          <span className="min-w-0">{title}</span>
        </h1>
        {description ? <div className="mt-1.5 max-w-2xl text-[13px] leading-5 text-ink-muted">{description}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
