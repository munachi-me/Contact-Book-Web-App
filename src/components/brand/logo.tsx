import { cn } from "@/lib/cn";

type Tone = "brand" | "mono" | "inverse";

/**
 * An open geometric C with a single connected node. It stays distinct at
 * favicon size and avoids literal address-book imagery.
 */
export function LogoMark({ size = 28, className, tone = "brand", title }: { size?: number; className?: string; tone?: Tone; title?: string }) {
  const tile = tone === "brand" ? "var(--brand)" : tone === "inverse" ? "var(--inverse-ink)" : "currentColor";
  const arc = tone === "brand" ? "var(--brand-contrast)" : tone === "inverse" ? "var(--inverse-canvas)" : "var(--surface)";
  const node = tone === "inverse" ? "var(--brand)" : "var(--accent)";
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
      <path d="M21.8 9.7a8.1 8.1 0 1 0 0 12.6" stroke={arc} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="22.6" cy="16" r="2.35" fill={node} />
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
  tone?: Tone;
  subtitle?: string;
  showVersion?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} tone={tone} />
      <span className="leading-none">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[15.5px] font-semibold tracking-[-0.035em]" style={{ color: tone === "inverse" ? "#ffffff" : undefined }}>
            Contact Book
          </span>
          {showVersion ? (
            <span className={cn("rounded-[4px] px-1 py-px font-mono text-[8.5px] font-medium tracking-[0.02em]", tone === "inverse" ? "bg-white/12 text-white/75" : "bg-brand-soft text-brand-ink")}>
              2.0
            </span>
          ) : null}
        </span>
        {subtitle ? (
          <span className={cn("mt-1 block text-[10px] font-medium tracking-[0.01em]", tone === "inverse" ? "text-white/55" : "text-ink-muted")}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
