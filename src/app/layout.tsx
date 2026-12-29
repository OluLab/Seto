import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], weight: "600", variable: "--font-outfit" });

export const metadata: Metadata = {
  title: { default: "Seto", template: "%s · Seto" },
  description: "Your tasks, calendar and savings in one place.",
  applicationName: "Seto",
  appleWebApp: { capable: true, title: "Seto", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7ff" },
    { media: "(prefers-color-scheme: dark)", color: "#121130" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script changes <html> before React starts, hence the suppress.
    <html lang="en-GB" className={`${outfit.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
