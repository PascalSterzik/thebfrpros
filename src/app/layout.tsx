import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DM_Sans, EB_Garamond } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import { BotIdClient } from "botid/client";
import { GA_MEASUREMENT_ID } from "@/lib/constants";
import "./globals.css";
import SaleBanner from "@/components/shared/SaleBanner";
import { currentSaleKey } from "@/lib/sale";
import { BOT_PROTECTED_ROUTES } from "@/lib/botProtectedRoutes";

// Compacta Bold is The BFR Pros' brand display font (self-hosted from Assets/Fonts).
const fontDisplay = localFont({
  src: [
    {
      path: "./fonts/CompactaBold.otf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-display",
  display: "swap",
  fallback: ["Helvetica Neue Condensed", "Arial Narrow", "Impact", "sans-serif"],
});

const fontBody = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

// EB Garamond Italic is the editorial-quote-only exception to the brand type
// system. Used exclusively in `.editorial-quote` (BridgeBlock and any future
// pull quotes). Loaded weight 400 italic only to keep payload minimal.
const fontQuote = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic"],
  variable: "--font-quote",
  display: "swap",
});

export const metadata: Metadata = {
  // §Pascal-2026-06-02: metadataBase resolves every page's relative
  // `alternates.canonical` and `openGraph.url`/images. It MUST be the production
  // canonical host (the www form, matching sitemap.ts ORIGIN; the apex
  // 308-redirects to www). Previously pointed at the thebfrpros.vercel.app
  // preview domain, which made Next emit preview-host canonicals and triggered
  // GSC "Alternate page with proper canonical tag" on real pages (/contact,
  // /for/*, /blog/*). Do NOT swap to the apex — it redirects.
  metadataBase: new URL("https://www.thebfrpros.com"),
  title: {
    default: "The BFR Pros | Online BFR Certification by Dr. Nicholas Rolnick",
    template: "%s | The BFR Pros",
  },
  description:
    "Online BFR certification taught by Dr. Nicholas Rolnick, author of 80 peer-reviewed BFR publications. 37 modules, 11.75 CEUs, equipment-agnostic, 30-day money-back guarantee.",
  applicationName: "The BFR Pros",
  authors: [{ name: "Dr. Nicholas Rolnick" }],
  keywords: [
    "BFR certification",
    "blood flow restriction certification",
    "BFR course for physical therapists",
    "BFR certification for athletic trainers",
    "BFR certification for strength coaches",
    "Dr. Nicholas Rolnick",
    "evidence-based BFR training",
  ],
  openGraph: {
    type: "website",
    siteName: "The BFR Pros",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    site: "@thebfrpros",
    creator: "@thebfrpros",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#193763",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontDisplay.variable} ${fontBody.variable} ${fontQuote.variable}`}>
      <head>
        {/* Vercel BotID: invisible bot check on the opt-in routes (task 18898). */}
        <BotIdClient protect={[...BOT_PROTECTED_ROUTES]} />
      </head>
      <body>
        {/* Site-wide sale bar (src/lib/sale.ts). Renders nothing outside the sale window. */}
        <SaleBanner initialSale={currentSaleKey()} />
        {children}
        <GoogleAnalytics gaId={GA_MEASUREMENT_ID} />
      </body>
    </html>
  );
}
