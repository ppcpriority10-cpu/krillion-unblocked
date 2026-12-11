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
    </div>
  );
}
