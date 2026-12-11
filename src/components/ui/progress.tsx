import { cn } from "@/lib/cn";

export function Progress({
  value,
  max = 100,
  tone = "brand",
  className,
  label,
}: {
  value: number;
  max?: number;
  tone?: "brand" | "warning" | "danger" | "success";
  className?: string;
  label?: string;
}) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  const tones = { brand: "bg-brand", warning: "bg-warning", danger: "bg-danger", success: "bg-success" };
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-300", tones[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
