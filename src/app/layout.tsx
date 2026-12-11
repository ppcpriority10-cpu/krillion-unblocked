import type { Metadata, Viewport } from "next";
import { Nunito, Press_Start_2P, Silkscreen } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ThemeProvider } from "@/components/site/ThemeProvider";
import { ServiceWorkerRegister } from "@/components/site/PwaChrome";
import { SITE } from "@/lib/site";

/** Phase 3 (item 14): three fonts only — Press Start 2P (logos),
 *  Silkscreen (game UI) and Nunito (body). Crimson Text and Space
 *  Mono were removed 2026-12-10 (Noto Nastaliq went with the Urdu
 *  removal): serif type now falls back to the system Georgia stack
 *  and mono type to the system monospace stack in globals.css, so
 *  nothing on the site downloads them any more. Font payload
 *  (measured from the previous build's emitted woff2 files, latin
 *  subsets — what a visitor actually downloads): before 193,200 B
 *  (5 fonts), after 50,592 B (3 fonts). */

/** Chunky arcade pixel font — game logos (KRILLION, NOILLIRK). */
const pixelLogo = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pixel",
  display: "swap",
});

/** Small pixel UI font — buttons, tabs, HUD chips. */
const pixelUi = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pixel-ui",
  display: "swap",
});

/** Clean rounded sans — the v23 Krillion UI font (modern, not pixel).
 *  Also the site's body font now (Phase 3 font reduction). */
const gameUi = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-game-ui",
  display: "swap",
});

/** Root description, trimmed to 149 chars for SERP/OG display.
 *  SITE.description is 176 chars and truncates; site.ts is not edited
 *  (SITE.url stays put until the domain decision), so the short form lives here. */
const ROOT_DESCRIPTION =
  "Play Krillion Unblocked and twenty free daily browser games: answer puzzles, word games, estimation, colour memory, music, logic and more. No login, no download.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Krillion Unblocked — Free Daily Browser Games",
    template: "%s",
  },
  description: ROOT_DESCRIPTION,
  applicationName: SITE.name,
  keywords: [
    "krillion unblocked",
    "daily games",
    "free browser games",
    "word games",
    "daily puzzle",
    "noillirk",
    "word hunt",
  ],
  alternates: { canonical: "/" },
  // PWA (Phase 3, item 16): installable manifest; the service worker
  // is registered by <ServiceWorkerRegister /> below (production only).
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    url: SITE.url,
    title: "Krillion Unblocked — Free Daily Browser Games",
    description: ROOT_DESCRIPTION,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Krillion Unblocked — free daily browser games",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Krillion Unblocked — Free Daily Browser Games",
    description: ROOT_DESCRIPTION,
    images: ["/og-image.jpg"],
  },
};

export const viewport: Viewport = {
  // Browser-chrome colour follows the OS preference; the in-page
  // theme toggle (next-themes, `.dark` class) cannot change it.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eaf6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#081c2c" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${pixelLogo.variable} ${pixelUi.variable} ${gameUi.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ServiceWorkerRegister />
        <ThemeProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
