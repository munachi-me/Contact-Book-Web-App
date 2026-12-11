import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { validateEnvironment } from "@/lib/server-config";
import "./globals.css";

// Validate configured server-side values without requiring optional services at build time.
validateEnvironment();

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "Contact Book 2.0 — Every connection, organized", template: "%s · Contact Book" },
  description:
    "Contact Book 2.0 is a private, thoughtfully designed home for your people. Organize contacts, companies and groups, remember birthdays, and share only what you choose.",
  applicationName: "Contact Book",
  keywords: ["contact manager", "personal CRM", "address book", "contacts", "birthday reminders", "contact sharing"],
  authors: [{ name: "Contact Book" }],
  openGraph: {
    type: "website",
    url: appUrl,
    siteName: "Contact Book 2.0",
    title: "Contact Book 2.0 — Every connection, organized",
    description: "A private, modern contact manager for the people who matter. Start free.",
  },
  twitter: { card: "summary_large_image", title: "Contact Book 2.0", description: "Every connection, organized." },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#080a0e" },
  ],
};

const themeBootstrap = `(function(){try{var t=localStorage.getItem("contact-book-theme");var d=t==="dark"||((t===null||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <Toaster
            position="top-right"
            closeButton
            theme="system"
            toastOptions={{
              classNames: {
                toast: "!rounded-xl !border !border-line !bg-surface !text-ink !shadow-md !text-[13px]",
                description: "!text-ink-muted",
                actionButton: "!bg-brand !text-white",
                cancelButton: "!bg-surface-2 !text-ink",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
