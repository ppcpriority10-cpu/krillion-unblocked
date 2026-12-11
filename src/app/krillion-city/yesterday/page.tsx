import type { Metadata } from "next";
import Link from "next/link";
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
const DESCRIPTION = "Replay yesterday's Krillion City climb: the same seven prompts, same rare-answer scoring. A practice replay — today's climb and streak stay untouched.";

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
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-6 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Yesterday&apos;s Krillion City climb, replayed
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Yesterday&apos;s seven prompts, exactly as they ran — same questions, same
          25 seconds each, same rarest-answer scoring. Use it as a warm-up lap: the
          prompts where you stalled near street level are the ones worth rethinking,
          because the answer that would have carried you past the rooftops was
          probably one branch further from the obvious than the one you gave.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          A replay, not a second chance at the record: it leaves today&apos;s climb, your
          streak and your daily result untouched, and you can run it as often as you
          like. When you are ready for the set that counts,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-city">
            play today&apos;s Krillion City climb
          </Link>
          .
        </p>
      </div>
    </>
  );
}
