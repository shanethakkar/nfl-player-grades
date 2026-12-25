import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { DETAIL_SCRIPT } from "@/lib/detail-script";
import "@/styles/globals.css";

const archivo = localFont({
  src: "../fonts/Archivo.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const DESCRIPTION =
  "How good is every NFL player? Grades for every position, built from public play-by-play data and updated every week of the season.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nfl-grades.shanethakkar.com"),
  title: { default: "NFL Player Grades", template: "%s | NFL Player Grades" },
  description: DESCRIPTION,
  openGraph: { siteName: "NFL Player Grades", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col bg-page font-sans text-ink antialiased">
        <script dangerouslySetInnerHTML={{ __html: DETAIL_SCRIPT }} />
        <a href="#content" className="control sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:h-11 focus:px-5">
          Skip to content
        </a>
        <SiteHeader />
        <div id="content" tabIndex={-1} className="grow outline-none">
          {children}
        </div>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
