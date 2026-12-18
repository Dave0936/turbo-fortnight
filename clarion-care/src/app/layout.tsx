import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CONTRAST_BOOT } from "@/lib/contrast";

export const metadata: Metadata = {
  title: { default: "Clarion Care", template: "%s · Clarion Care" },
  description: "Adaptive home care and independence coordination. Calm clarity for good days and tough days.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Clarion Care", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#5B3765",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" data-theme="good-day" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: CONTRAST_BOOT }} />
      </head>
      <body className="cca min-h-dvh">{children}</body>
    </html>
  );
}
