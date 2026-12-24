import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import "@/styles/globals.css";

const archivo = localFont({
  src: "../fonts/Archivo.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const DESCRIPTION =
  "How good is every NFL player? An overall grade for each, built from public play-by-play data and updated every week of the season.";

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
    <html lang="en" className={archivo.variable}>
      <body className="flex min-h-dvh flex-col bg-page font-sans text-ink antialiased">
        <SiteHeader />
        <div className="grow">{children}</div>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
