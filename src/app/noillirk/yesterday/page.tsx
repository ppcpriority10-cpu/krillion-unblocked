import type { Metadata } from "next";
import Link from "next/link";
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
const DESCRIPTION = "Replay yesterday's Noillirk climb: the same seven prompts, same common-answer scoring. Practice only — it never touches today or your streak.";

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
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-6 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Yesterday&apos;s Noillirk climb, replayed
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Yesterday&apos;s seven prompts, exactly as they ran — same questions, same
          25 seconds each, same most-common-wins scoring. This is the best place to
          study your crowd sense: wherever you reached for a clever answer instead of
          the obvious one, the reveal will show you what a hundred strangers actually
          said first.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Practice only: this replay never counts toward today&apos;s climb, your streak
          or your daily record, and you can run it as often as you like. When you are
          ready for the set that counts,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/noillirk">
            play today&apos;s Noillirk climb
          </Link>
          .
        </p>
      </div>
    </>
  );
}
