import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { WeeklyChallengeChrome } from "@/components/site/WeeklyChallengeChrome";

const TITLE = "Weekly Challenge — Krillion Unblocked";
const DESCRIPTION = "This week's challenge across all the daily games: play five different games and score 2,000 points. Your week, your browser, no leaderboard.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/weekly-challenge",
});

export default function WeeklyChallengePage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        One week · all the games
      </p>
      <h1 className="mt-3 ku-h1">
        Weekly Challenge
      </h1>
      <p className="ku-lede">
        A fresh challenge every Monday: play five different daily games and
        score 2,000 points across the week. It is a challenge against
        yourself — your progress is counted only from the games you play in
        this browser.
      </p>
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        The week runs Monday to Sunday on your local clock, and every daily result you
        finish counts — Krillion, Noillirk, Krillion City, Word Hunt, What&apos;s Your
        Guess?, Colour Memory, Group Up, True or False and Otto. The 2,000 points are a
        weekly total of raw points, not a daily streak, so a missed day costs you
        nothing but time. There is no leaderboard and no comparison: the featured game
        is the same for everyone that week, and your week stays in your browser.
      </p>
      <WeeklyChallengeChrome />
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The week at a glance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Part of the week</th>
                <th className="py-2 font-bold text-foreground">How it works</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">The week</td>
                <td className="py-2">Monday to Sunday, on your local clock. A new week starts every Monday at midnight.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">The goal</td>
                <td className="py-2">Play five different daily games and score 2,000 points in total across the week.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">What counts</td>
                <td className="py-2">Finished daily results only — Krillion, Noillirk, Krillion City, Word Hunt, What&apos;s Your Guess?, Colour Memory, Group Up, True or False and Otto.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">What does not count</td>
                <td className="py-2">Unlimited runs, practice rounds and replays. They have no daily lock, so they cannot count toward a weekly total.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Featured game</td>
                <td className="py-2">One game is featured each week — the same for everyone — as a nudge to try something you usually skip.</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Where it lives</td>
                <td className="py-2">This browser only. No account, no leaderboard, no comparison with other players.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How the Weekly Challenge works
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          There is nothing to join and nothing to enter. Play any daily
          game during the week and the result is added to your weekly
          total automatically. Play a second game and it counts toward
          both halves of the goal at once: one more game toward the five,
          and its points toward the 2,000. Finish five different games and
          cross 2,000 points before Sunday night, and the week is done.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The five-game rule is the part most weekly challenges get wrong
          elsewhere: they let you grind one game all week. Here the goal
          forces variety, which is the point of a site with twenty games.
          A Krillion dive on its own can reach 700 points, so three strong
          dives would nearly clear the points — but the week still asks
          you to play four other games, because the challenge is breadth,
          not one good day.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          A missed day costs you nothing
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Most weekly challenges are streaks in disguise: miss a day and
          the week is over. This one is a total, not a streak. Skip
          Tuesday entirely and Wednesday is worth exactly as much as it
          would have been — you have simply given yourself fewer days to
          reach the same 2,000 points. That is a deliberate design choice,
          and it is the one thing no other weekly challenge page we
          studied offers: a week you can still finish on Friday after
          ignoring it until Thursday.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The only thing a missed day truly costs is time. Nine daily
          games across seven days is sixty-three chances at points, and
          the goal needs five of them. Even a player who starts on
          Saturday has two days, nine games and 2,000 points to chase —
          tight, but not impossible, and that is exactly the kind of week
          worth playing.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The featured game
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Every week one game is featured, the same for everyone. It is
          not worth extra points and it is not required — it is a nudge.
          Most players settle into two or three games and never try the
          rest, so the featured game is the week&apos;s excuse to open
          something unfamiliar: a memory game when you only play trivia,
          a word grid when you only play Krillion. Your{" "}
          <a href="/my-stats" className="font-bold text-primary underline underline-offset-2">
            My Stats
          </a>{" "}
          page shows which games you have actually played, if you want to
          see your own habits plainly.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          No leaderboard, on purpose
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Other weekly challenges rank you against strangers, which means
          accounts, verification and a board full of names you will never
          beat. This one ranks you against last week. Your progress lives
          in this browser only, and the only record that matters is the
          one on your stats page: did you finish the week, and did you
          beat your best week? Play today&apos;s games from the{" "}
          <a href="/krillion-unblocked" className="font-bold text-primary underline underline-offset-2">
            daily game
          </a>{" "}
          to start this week&apos;s total.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Weekly Challenge questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">When does the week start and end?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              The week runs Monday to Sunday on your local clock, resetting at midnight on Monday. Daily games reset at the same local midnight, so the week and the games share one clock — the one on your own device, not a server somewhere else.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">What happens if I miss a day?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Nothing breaks. The challenge is a weekly total of 2,000 points, not a streak, so a missed day only leaves you fewer days to reach the same target. You can start the week on any day and still finish it.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Do unlimited games count toward the 2,000 points?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. Only finished daily results count. Unlimited runs have no daily lock, so counting them would let one long session finish the whole week. Your unlimited bests are still recorded separately on your stats page, apart from the daily record.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Which games count toward the five?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              The nine daily games: Krillion, Noillirk, Krillion City, Word Hunt, What&apos;s Your Guess?, Colour Memory, Group Up, True or False and Otto. Each one you finish counts once toward the five, and its points count toward the 2,000 across the week.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Does my progress carry to another device?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. Progress is stored in this browser only, with no account and no server copy. Playing on a second device starts a second, separate week there. Play in the same browser all week to keep one total — that is the trade-off for never having to sign in.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Is there a prize for finishing the week?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No prizes, no points currency and no leaderboard. The finished week is the reward — five games played, 2,000 points scored, and a best week on your stats page to beat next time. The challenge is against yourself, and that is the whole point of it.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
