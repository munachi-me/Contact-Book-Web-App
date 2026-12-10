import { cn } from "@/lib/cn";

const variants = {
  neutral: "bg-[var(--surface-muted)] text-[var(--muted)]",
  blue: "bg-[var(--accent-soft)] text-[var(--accent)]",
  green: "bg-[color-mix(in_srgb,var(--success)_12%,var(--surface))] text-[var(--success)]",
  amber: "bg-[color-mix(in_srgb,var(--warning)_12%,var(--surface))] text-[var(--warning)]",
  red: "bg-[color-mix(in_srgb,var(--danger)_12%,var(--surface))] text-[var(--danger)]",
  outline: "border border-[var(--border)] text-[var(--muted)]",
};

export function Badge({ variant = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none", variants[variant], className)} {...props} />;
}
