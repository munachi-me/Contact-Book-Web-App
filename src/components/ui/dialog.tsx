"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  variant = "modal",
  size = "md",
  showClose = true,
}: {
  className?: string;
  children: React.ReactNode;
  variant?: "modal" | "drawer-right" | "drawer-bottom";
  size?: "sm" | "md" | "lg" | "xl";
  showClose?: boolean;
}) {
  const sizes = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" };
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] animate-overlay" />
      <DialogPrimitive.Content
        className={cn(
          "fixed z-50 border border-line bg-surface shadow-lg focus-visible:outline-none animate-panel",
          variant === "modal" && "left-1/2 top-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl",
          variant === "modal" && sizes[size],
          variant === "drawer-right" && "inset-y-0 right-0 h-dvh w-full max-w-md overflow-y-auto rounded-l-xl border-y-0 border-r-0",
          variant === "drawer-bottom" && "inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-xl border-b-0",
          className,
        )}
      >
        {children}
        {showClose ? (
          <DialogPrimitive.Close
            className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X size={15} />
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 border-b border-line px-5 py-4 pr-12", className)} {...props} />;
}
export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("text-[15px] font-semibold tracking-[-0.015em] text-ink", className)} {...props} />;
}
export function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("text-[12.5px] leading-5 text-ink-muted", className)} {...props} />;
}
export function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-4", className)} {...props} />;
}
export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5", className)} {...props} />;
}
