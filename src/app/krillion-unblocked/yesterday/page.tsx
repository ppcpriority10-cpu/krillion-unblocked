import type { Metadata } from "next";
import { LazyKrillionGame } from "@/components/site/GameShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { SITE } from "@/lib/site";

/**
 * Yesterday mode — replay yesterday's Krillion dive.
 *
 * Practice only: the same seven prompts and the same rare-answer
 * scoring as yesterday, but it never writes today's daily record
 * and never touches the streak. Noindex + canonical to the main
 * game page: this view is date-dependent (yesterday changes daily)
 * and must not compete with it in search.
 */

const TITLE = "Play Yesterday's Krillion Dive — Krillion Unblocked";
const DESCRIPTION = "Replay yesterday's Krillion dive: the same seven prompts, same rare-answer scoring. Practice only — never counts toward today or your streak.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/krillion-unblocked" },
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/krillion-unblocked/yesterday`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function KrillionYesterdayPage() {
  return (
    <>
      <LazyKrillionGame mode="yesterday" />
      <YesterdayGameLink
        href="/krillion-unblocked"
        label="← Back to today's dive"
      />
      <p className="mx-auto max-w-5xl px-4 pb-10 pt-3 text-center text-sm text-muted-foreground">
        Yesterday&apos;s dive, replayed — the same seven prompts, the same scoring.
        Practice only: it never counts toward today&apos;s dive, your streak or your
        daily record.
      </p>
    </>
  );
}
