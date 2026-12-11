"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/components/theme-provider";

export function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      position="top-right"
      closeButton
      theme={theme}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border !border-line !bg-surface !text-ink !shadow-md !text-[13px]",
          description: "!text-ink-muted",
          actionButton: "!bg-brand !text-[var(--brand-contrast)]",
          cancelButton: "!bg-surface-2 !text-ink",
        },
      }}
    />
  );
}
