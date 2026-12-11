"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GAMES } from "@/data/games";
import { formatLongDate, pickDaily, todayKey } from "@/lib/daily";
import {
  mondayKey,
  weekKeys,
  weeklyProgress,
  WEEKLY_GOAL_GAMES,
  WEEKLY_GOAL_POINTS,
  type WeeklyProgress,
} from "@/lib/personal";

/**
 * Weekly Challenge (Phase 3, item 8): a weekly aggregate challenge
 * across the games, with a weekly score — all from localStorage.
 *
 * The challenge week runs Monday to Sunday (labelled on the page).
 * Goals: play at least 5 different daily games and score 2,000
 * points across the week (raw points summed over every daily result
 * that week). The featured game is a deterministic weekly pick, so
 * everyone sees the same challenge in the same week. Nothing here
 * is shared or compared with other players — it is your week, in
 * your browser.
 */
export function WeeklyChallengeChrome() {
  const [progress, setProgress] = useState<WeeklyProgress | null>(null);

  useEffect(() => {
    setProgress(weeklyProgress());
  }, []);

  if (!progress) {
    return (
    <div className="mt-6 max-w-2xl space-y-3" aria-busy="true">
      <div className="ku-skeleton h-6 w-2/3" />
      <div className="ku-skeleton h-40 w-full" />
      <p className="text-sm text-muted-foreground">Loading your week…</p>
    </div>
  );
  }

  const monday = progress.week;
  const sunday = weekKeys(monday)[6];
  const featured = pickDaily(GAMES, 1, monday)[0];
  const gamesDone = progress.gamesPlayed.length >= WEEKLY_GOAL_GAMES;
  const pointsDone = progress.totalPoints >= WEEKLY_GOAL_POINTS;
  const complete = gamesDone && pointsDone;

  return (
    <div>
      <div className="ku-card mt-6 max-w-2xl p-6 shadow-sm sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
          This week · {formatLongDate(monday)} — {formatLongDate(sunday)}
        </p>
        <h2 className="mt-2 font-serif text-2xl font-bold text-foreground">
          Play {WEEKLY_GOAL_GAMES} different games, score{" "}
          {WEEKLY_GOAL_POINTS.toLocaleString()} points
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Every daily result you finish this week counts — Krillion,
          Noillirk, City, Word Hunt, Guess, Colour Memory, Group Up, True
          or False and Otto. Unlimited games do not count (they have no
          daily result to add up).
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <div className="flex justify-between text-sm font-bold text-foreground">
              <span>Different games played</span>
              <span>
                {progress.gamesPlayed.length} / {WEEKLY_GOAL_GAMES}
              </span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{
                  width: `${Math.min(100, (progress.gamesPlayed.length / WEEKLY_GOAL_GAMES) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {gamesDone
                ? "Goal met — nice range."
                : progress.gamesPlayed.length === 0
                  ? "Nothing played yet this week."
                  : `Played: ${progress.perGame.map((g) => g.name).join(", ")}`}
            </p>
          </div>
          <div>
            <div className="flex justify-between text-sm font-bold text-foreground">
              <span>Weekly score</span>
              <span>
                {progress.totalPoints.toLocaleString()} /{" "}
                {WEEKLY_GOAL_POINTS.toLocaleString()} points
              </span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-steel transition-all"
                style={{
                  width: `${Math.min(100, (progress.totalPoints / WEEKLY_GOAL_POINTS) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {progress.daysPlayed} {progress.daysPlayed === 1 ? "day" : "days"} played
              this week · your weekly score is the raw points from every daily
              result, added up.
            </p>
          </div>
        </div>

        {complete ? (
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary ring-1 ring-primary/25">
            <span aria-hidden="true">🏆</span> Weekly challenge complete —
            see you next Monday for a fresh one.
          </p>
        ) : (
          <p className="mt-5 text-sm font-bold text-foreground">
            {gamesDone
              ? `${(WEEKLY_GOAL_POINTS - progress.totalPoints).toLocaleString()} more points to finish the week.`
              : pointsDone
                ? `${WEEKLY_GOAL_GAMES - progress.gamesPlayed.length} more ${WEEKLY_GOAL_GAMES - progress.gamesPlayed.length === 1 ? "game" : "games"} to finish the week.`
                : "Play a daily game to start this week's challenge."}
          </p>
        )}
      </div>

      <div className="ku-card mt-6 max-w-2xl p-6 shadow-sm sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
          Featured game of the week
        </p>
        <h3 className="mt-2 font-serif text-xl font-bold text-foreground">
          <Link href={`/${featured.slug}`} className="hover:underline">
            {featured.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {featured.description}
        </p>
        <Link
          href={`/${featured.slug}`}
          className="ku-btn ku-btn-primary ku-btn-sm mt-4"
        >
          Play {featured.name} →
        </Link>
      </div>

      {progress.perGame.length > 0 && (
        <div className="mt-6 max-w-2xl">
          <h3 className="font-serif text-xl font-bold text-foreground">
            Your best this week, per game
          </h3>
          <ul className="mt-3 space-y-2">
            {progress.perGame.map((g) => (
              <li
                key={g.slug}
                className="flex flex-wrap justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-sm"
              >
                <Link href={`/${g.slug}`} className="font-bold text-foreground hover:underline">
                  {g.name}
                </Link>
                <span className="font-bold text-steel">
                  {g.best} / {g.max}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-8 max-w-2xl text-xs leading-relaxed text-muted-foreground">
        The week runs Monday to Sunday in your own time zone, and the
        challenge resets every Monday. Your progress lives only in this
        browser — it is never sent anywhere or compared with anyone
        else&apos;s. (Today is {formatLongDate(todayKey())}.)
      </p>
    </div>
  );
}
