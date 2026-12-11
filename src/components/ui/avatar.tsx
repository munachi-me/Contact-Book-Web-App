import Image from "next/image";
import { cn } from "@/lib/cn";

const sizes = { xs: "size-6 text-[9px]", sm: "size-8 text-[10px]", md: "size-9 text-[11px]", lg: "size-12 text-[14px]", xl: "size-16 text-lg" };

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
  rounded = "full",
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
  rounded?: "full" | "lg";
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border border-line bg-surface-2 font-semibold text-ink-soft",
        rounded === "full" ? "rounded-full" : "rounded-lg",
        sizes[size],
        className,
      )}
      aria-hidden={src ? undefined : true}
    >
      {src ? <Image src={src} alt="" width={64} height={64} unoptimized className="size-full object-cover" /> : initialsOf(name) || "CB"}
    </span>
  );
}
