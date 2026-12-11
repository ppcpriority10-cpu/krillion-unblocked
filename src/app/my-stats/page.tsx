import type { Metadata } from "next";
import { StatsClient } from "./StatsClient";
import { MyStatsHeader } from "@/components/site/MyStatsChrome";
import { SITE } from "@/lib/site";

const TITLE = "My Stats — Krillion Unblocked";
const DESCRIPTION = "Your personal game stats — streaks, past daily results and personal bests, stored only in your browser. No account, no server.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/my-stats" },
  // This page shows the visitor's own localStorage data, which is
  // different for every visitor — it must not be indexed.
  robots: { index: false },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/my-stats`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function MyStatsPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <MyStatsHeader />

      <StatsClient />

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What My Stats shows
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          This page is your own record across the daily games: how you did
          today, how your streaks stand, and what your best results have
          been. Everything on it comes from this browser alone — there is
          no account behind it, no server keeping a copy, and nothing here
          is ever shared with another player.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Number</th>
                <th className="py-2 font-bold text-foreground">What it means</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Streak</td>
                <td className="py-2">Consecutive days you finished that game&apos;s daily round. Krillion, Noillirk, Krillion City and What&apos;s Your Guess? keep streaks.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Best</td>
                <td className="py-2">Your personal best for that game — a best score, a best round, or a best unlimited run, depending on the game.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Today</td>
                <td className="py-2">Whether you have played today&apos;s daily round for that game, and the result if you have.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">History</td>
                <td className="py-2">Your past daily results for that game, newest first, so you can see a slump or a climb over weeks.</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Best this week</td>
                <td className="py-2">Your best result in the last seven days — the number the Weekly Challenge is built on.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Not every game keeps every number. Sequence is unlimited-only, so
          it has a personal best and no daily history or streak. Word Hunt
          and What&apos;s Your Guess? keep no personal best. The three
          answer games — Krillion, Noillirk and Krillion City — also keep a
          separate unlimited best, apart from their daily record.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How streaks work here
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          A streak counts consecutive days on which you finished a
          game&apos;s daily round. Play today and yesterday and the flame
          stays lit; miss a full day and it goes back to zero, while your
          longest streak is kept as a record. Daily games reset at your
          local midnight, not on a server clock — so the day that counts is
          the day on your own clock.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          A streak measures showing up, not scoring well. Ten days of
          middling scores still make a ten-day streak, and one brilliant
          dive does not save a missed day. That is the point: the streak
          is a habit counter, and the bests above it are the score
          counter. Keep them separate in your head and both numbers stay
          honest.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Your stats live only in this browser
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Every number on this page is stored in your browser&apos;s local
          storage, on this device, in this browser profile. Nothing is sent
          to a server, nothing is tied to an account, and there is no way
          to move the numbers to another device or browser — the trade-off
          for never having to sign in is that the record lives where you
          played.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That also means clearing your browser data wipes your stats, and
          playing in a private or incognito window keeps nothing at all.
          If this page suddenly looks empty, that is almost always why: a
          cleared cache, a different browser, or a different device. Play
          in the same browser you always use, and the record builds itself.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          There is no shared leaderboard
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Your scores are never ranked against other players, and there is
          no public board with your name on it — that is a deliberate
          choice, not a missing feature. A shared leaderboard needs
          accounts, verification and moderation, and this site has none of
          those by design. What you get instead is a fairer comparison:
          your own past, and a weekly goal.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The{" "}
          <a href="/weekly-challenge" className="font-bold text-primary underline underline-offset-2">
            Weekly Challenge
          </a>{" "}
          is the honest equivalent: play five different daily games and
          score 2,000 points in a week, against yourself. Your best week
          above is the number to beat next week, and nobody else&apos;s
          score ever enters into it.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          My Stats questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">Why is my stats page empty?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Stats live only in the browser you played in. A new browser, a different device, a private window, or cleared site data all start the record from zero. Open this page in the same browser profile you play in, and your numbers will be there.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Did I lose my streak?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              A streak ends when a full day passes without finishing that game&apos;s daily round, or when the browser data holding it is cleared. A missed day resets the current streak to zero, but your longest streak stays on the page as a record of your best run.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I move my stats to another device?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. There is no account and no server copy, so there is nothing to sync. Your stats are a record of play in one browser only. That privacy is the point of the design — no sign-in, no tracking, no data leaving your device.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Do unlimited games count toward my stats?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Partly. The three answer games keep a separate unlimited best, so a great unlimited run is still recorded on this page. But streaks and daily history come only from daily rounds, and unlimited results never count toward the Weekly Challenge or its 2,000-point total.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Is my score shared with anyone?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. There is no shared leaderboard on this site, and no other player can see your results. The only score you ever share is the one you choose to copy yourself, using the share button after a game — nothing here is published or ranked for you.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
