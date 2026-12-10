import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const buttonVariants = cva("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)] active:translate-y-px", {
  variants: {
    variant: {
      default: "bg-[var(--accent)] text-white shadow-sm hover:bg-[var(--accent-strong)]",
      secondary: "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-muted)]",
      outline: "border border-[var(--border)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-muted)]",
      ghost: "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
      destructive: "bg-[color-mix(in_srgb,var(--danger)_12%,var(--surface))] text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_18%,var(--surface))]",
      link: "text-[var(--accent)] underline-offset-4 hover:underline",
    },
    size: {
      default: "h-10 px-4",
      sm: "h-8 rounded-lg px-3 text-xs",
      lg: "h-12 rounded-xl px-5",
      icon: "size-10 rounded-xl p-0",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Component = asChild ? Slot : "button";
  return <Component ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";
