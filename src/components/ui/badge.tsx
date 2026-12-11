import { cn } from "@/lib/cn";

const variants = {
  neutral: "border-line bg-surface-2 text-ink-soft",
  brand: "border-brand/20 bg-brand-soft text-brand-ink",
  success: "border-success/20 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-danger/20 bg-danger-soft text-danger",
  outline: "border-line-strong bg-transparent text-ink-muted",
  solid: "border-transparent bg-ink text-canvas",
  // Legacy names used by earlier surfaces.
  blue: "border-brand/20 bg-brand-soft text-brand-ink",
  green: "border-success/20 bg-success-soft text-success",
  amber: "border-warning/25 bg-warning-soft text-warning",
  red: "border-danger/20 bg-danger-soft text-danger",
};

export function Badge({
  variant = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-0.5 text-[10.5px] font-medium leading-[1.45] tracking-[0.01em] whitespace-nowrap",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
