import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/card";

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  footer,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  footer?: React.ReactNode;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-[11.5px] leading-4 text-ink-muted">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={bodyClassName}>{children}</div>
      {footer ? <div className="border-t border-line px-4 py-2.5 sm:px-5">{footer}</div> : null}
    </Card>
  );
}
