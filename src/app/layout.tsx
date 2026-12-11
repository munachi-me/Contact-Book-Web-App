import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { AppToaster } from "@/components/ui/toaster";
import { validateEnvironment } from "@/lib/server-config";
import "./globals.css";

// Validate configured server-side values without requiring optional services at build time.
validateEnvironment();

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "Contact Book 2.0 — Your people, thoughtfully organized", template: "%s · Contact Book 2.0" },
  description:
    "Contact Book 2.0 is a calm, private home for your people. Organize contacts, groups and companies, remember birthdays, and share only what you choose.",
  applicationName: "Contact Book",
  keywords: ["contact manager", "personal CRM", "address book", "contacts", "birthday reminders", "contact sharing"],
  authors: [{ name: "Contact Book" }],
  openGraph: {
    type: "website",
    url: appUrl,
    siteName: "Contact Book 2.0",
    title: "Contact Book 2.0 — Your people, thoughtfully organized",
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
    { media: "(prefers-color-scheme: light)", color: "#faf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#12100c" },
  ],
};

const themeBootstrap = `(function(){try{var t=localStorage.getItem("contact-book-theme");var d=t==="dark"||((t===null||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
