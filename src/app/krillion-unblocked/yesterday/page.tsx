import type { Metadata } from "next";
import Link from "next/link";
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
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-6 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Yesterday&apos;s Krillion dive, replayed
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Missed a day, or want a second look at the set that beat you? This is
          yesterday&apos;s seven prompts exactly as they ran — same questions, same 25
          seconds each, same rare-answer scoring. Treat it as a post-mortem: the prompt
          where you sank deepest shows what your instinct already knows, and the one
          where you surfaced early shows what to practise.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Practice only: this replay never counts toward today&apos;s dive, your streak
          or your daily record, and you can run it as often as you like. When you are
          ready for the set that counts,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
            play today&apos;s Krillion Unblocked dive
          </Link>
          .
        </p>
      </div>
    </>
  );
}
