import Link from "next/link";
import { ArrowLeft, Check, LockKeyhole, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const points = [
  "100 contacts, 5 groups, and 10 companies on Free",
  "Contact photos, notes, exports, and birthday reminders",
  "Sharing only with members you explicitly invite",
];

export function AuthShell({
  children,
  eyebrow,
  title,
  subtitle,
  footer,
  backHref = "/",
  backLabel = "Back to Contact Book",
}: {
  children: React.ReactNode;
  eyebrow: string;
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0b1310] p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 opacity-[0.14] surface-grid" />
        <div className="pointer-events-none absolute -left-24 bottom-0 size-80 rounded-full bg-[#3ad4a7]/20 blur-3xl" />
        <Link href="/" className="relative" aria-label="Contact Book home">
          <Logo size={29} tone="inverse" />
        </Link>

        <div className="relative max-w-md">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#3ad4a7]">Your people, in focus</p>
          <h2 className="mt-3 text-[36px] font-semibold leading-[1.06] tracking-[-0.045em]">
            A calmer home for the{" "}
            <span className="font-serif font-normal italic text-[#3ad4a7]">people</span> who matter.
          </h2>
          <p className="mt-3 text-[13px] leading-6 text-white/55">
            Contact Book keeps the details, dates, and context together — and makes sharing something you choose, never something
            that happens by default.
          </p>
          <ul className="mt-7 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-[12px] leading-5 text-white/65">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-white/10"><Check size={10} className="text-[#d9ef7c]" /></span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-xl border border-[#23302a] bg-[#111915] p-4">
          <div className="flex items-center gap-2 text-[10.5px] font-medium text-white/50">
            <LockKeyhole size={12} className="text-[#3ad4a7]" /> Private by default
          </div>
          <p className="mt-2 text-[11px] leading-5 text-white/45">
            Email and password only. No verification email, no tracking pixels, and no payment details to start.
          </p>
        </div>
      </aside>

      <section className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-muted transition hover:text-ink">
            <ArrowLeft size={13} /> {backLabel}
          </Link>
          <Link href="/" className="lg:hidden" aria-label="Contact Book home">
            <Logo size={26} />
          </Link>
          <Link href="/pricing" className="hidden items-center gap-1.5 text-[11.5px] font-medium text-ink-muted transition hover:text-ink sm:inline-flex">
            <Sparkles size={12} /> Plans &amp; pricing
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[390px]">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-2 text-[27px] font-semibold leading-[1.14] tracking-[-0.035em] text-ink">{title}</h1>
            <p className="mt-2 text-[12.5px] leading-5 text-ink-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>

        <footer className="px-5 py-5 text-center text-[10.5px] leading-5 text-ink-muted sm:px-8">
          Your notes remain private unless you explicitly share them. Contact Book does not sell data.
        </footer>
      </section>
    </main>
  );
}
