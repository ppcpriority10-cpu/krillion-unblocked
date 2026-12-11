import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { WeeklyChallengeChrome } from "@/components/site/WeeklyChallengeChrome";

const TITLE = "Weekly Challenge — Krillion Unblocked";
const DESCRIPTION =
  "This week's challenge across all the daily games: play five different games and score 2,000 points. Your week, your browser, no leaderboard.";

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
      <WeeklyChallengeChrome />
    </div>
  );
}
