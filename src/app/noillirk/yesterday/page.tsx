import type { Metadata } from "next";
import { LazyNoillirkGame } from "@/components/site/GameShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { SITE } from "@/lib/site";

/**
 * Yesterday mode — replay yesterday's Noillirk climb.
 *
 * Practice only: the same seven prompts and the same common-answer
 * scoring as yesterday, but it never writes today's daily record
 * and never touches the streak. Noindex + canonical to the main
 * game page: this view is date-dependent (yesterday changes daily)
 * and must not compete with it in search.
 */

const TITLE = "Play Yesterday's Noillirk Climb — Noillirk";
const DESCRIPTION = "Replay yesterday's Noillirk climb: the same seven prompts, same common-answer scoring. Practice only — never counts toward today or your streak.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/noillirk" },
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/noillirk/yesterday`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function NoillirkYesterdayPage() {
  return (
    <>
      <LazyNoillirkGame mode="yesterday" />
      <YesterdayGameLink href="/noillirk" label="← Back to today's climb" />
      <p className="mx-auto max-w-5xl px-4 pb-10 pt-3 text-center text-sm text-muted-foreground">
        Yesterday&apos;s climb, replayed — the same seven prompts, the same scoring.
        Practice only: it never counts toward today&apos;s climb, your streak or your
        daily record.
      </p>
    </>
  );
}
