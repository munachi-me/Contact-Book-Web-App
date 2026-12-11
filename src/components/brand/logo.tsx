import { cn } from "@/lib/cn";

type LogoMarkProps = {
  size?: number;
  className?: string;
  tone?: "brand" | "mono" | "inverse";
  title?: string;
};

/**
 * Two rounded nodes joined by one continuous stroke inside a soft tile.
 * The mark stays legible at favicon size and reads as a connection, not clipart.
 */
export function LogoMark({ size = 28, className, tone = "brand", title }: LogoMarkProps) {
  const tile = tone === "brand" ? "var(--brand)" : tone === "inverse" ? "#ffffff" : "currentColor";
  const mark = tone === "brand" ? "#ffffff" : tone === "inverse" ? "var(--brand)" : "var(--surface)";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0", className)}
    >
      {title ? <title>{title}</title> : null}
      <rect width="32" height="32" rx="9" fill={tile} />
      <path
        d="M10.4 12.6a5 5 0 0 1 7.1 0l3.9 3.9a5 5 0 0 1-7.1 7.1l-1.3-1.3"
        stroke={mark}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M21.6 19.4a5 5 0 0 1-7.1 0l-3.9-3.9a5 5 0 0 1 7.1-7.1l1.3 1.3"
        stroke={mark}
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.58"
      />
      <circle cx="16" cy="16" r="1.7" fill={mark} />
    </svg>
  );
}

export function Logo({
  size = 28,
  className,
  tone = "brand",
  subtitle,
  showVersion = true,
}: {
  size?: number;
  className?: string;
  tone?: "brand" | "mono" | "inverse";
  subtitle?: string;
  showVersion?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} tone={tone} />
      <span className="leading-none">
        <span className="flex items-baseline gap-1.5">
          <span
            className="text-[15px] font-semibold tracking-[-0.03em]"
            style={{ color: tone === "inverse" ? "#ffffff" : undefined }}
          >
            Contact Book
          </span>
          {showVersion ? (
            <span
              className={cn(
                "rounded-[4px] px-1 py-px text-[9px] font-semibold tracking-[0.04em]",
                tone === "inverse" ? "bg-white/15 text-white/80" : "bg-brand-soft text-brand",
              )}
            >
              2.0
            </span>
          ) : null}
        </span>
        {subtitle ? (
          <span
            className={cn(
              "mt-1 block text-[10px] font-medium tracking-[0.01em]",
              tone === "inverse" ? "text-white/55" : "text-ink-muted",
            )}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
