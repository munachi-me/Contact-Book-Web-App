import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const tones = {
  info: "border-brand/20 bg-brand-soft text-brand-ink",
  neutral: "border-line bg-surface-2 text-ink-soft",
  success: "border-success/20 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-danger/20 bg-danger-soft text-danger",
};

export function Alert({
  tone = "neutral",
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof tones;
  icon?: LucideIcon;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-lg border px-3.5 py-3", tones[tone], className)}>
      {Icon ? <Icon size={16} className="mt-0.5 shrink-0" strokeWidth={1.9} /> : null}
      <div className="min-w-0 flex-1">
        {title ? <p className="text-[12.5px] font-semibold">{title}</p> : null}
        {children ? <div className={cn("text-[12px] leading-5", title && "mt-0.5 opacity-85")}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
