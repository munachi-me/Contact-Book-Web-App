import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { validateEnvironment } from "@/lib/server-config";
import "./globals.css";

// Validate configured server-side values without requiring optional services at build time.
validateEnvironment();

export const metadata: Metadata = {
  title: { default: "Contact Book — your people, organized", template: "%s · Contact Book" },
  description: "A thoughtfully simple place to organize your contacts, remember the details, and share with the people you trust.",
  applicationName: "Contact Book",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f8fc" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          {children}
          <Toaster position="top-right" richColors closeButton theme="system" />
        </ThemeProvider>
      </body>
    </html>
  );
}
