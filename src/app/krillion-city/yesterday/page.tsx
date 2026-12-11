import type { Metadata } from "next";
import { LazyKrillionCityGame } from "@/components/site/GameShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { SITE } from "@/lib/site";

/**
 * Yesterday mode — replay yesterday's Krillion City climb.
 *
 * Practice only: the same seven prompts and the same rare-answer
 * scoring as yesterday, but it never writes today's daily record
 * and never touches the streak. Noindex + canonical to the main
 * game page: this view is date-dependent (yesterday changes daily)
 * and must not compete with it in search.
 */

const TITLE = "Play Yesterday's Krillion City Climb — Krillion City";
const DESCRIPTION = "Replay yesterday's Krillion City climb: the same seven prompts, same rare-answer scoring. Practice only — never counts toward today or your streak.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/krillion-city" },
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/krillion-city/yesterday`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function KrillionCityYesterdayPage() {
  return (
    <>
      <LazyKrillionCityGame mode="yesterday" />
      <YesterdayGameLink href="/krillion-city" label="← Back to today's climb" />
      <p className="mx-auto max-w-5xl px-4 pb-10 pt-3 text-center text-sm text-muted-foreground">
        Yesterday&apos;s climb, replayed — the same seven prompts, the same scoring.
        Practice only: it never counts toward today&apos;s climb, your streak or your
        daily record.
      </p>
    </>
  );
}
