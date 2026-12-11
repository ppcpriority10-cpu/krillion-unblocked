"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GAMES } from "@/data/games";
import { formatLongDate, todayKey } from "@/lib/daily";
import {
  gameKeyForSlug,
  listDailyResults,
  loadBest,
  loadStreak,
  type DailyResultEntry,
} from "@/lib/storage";
import {
  bestOfWeek,
  bestWeekKindForSlug,
  liveStreakCount,
  type BestWeek,
} from "@/lib/weekly";
import { listPlayedDays, percentileBelow } from "@/lib/personal";
import { StreakFlame } from "@/components/site/StreakFlame";
import { StreakCalendar } from "@/components/site/StreakCalendar";
import { DailyReminder } from "@/components/site/DailyReminder";
import { FamilyModeToggle } from "@/components/site/FamilyModeToggle";
import { BadgesList } from "@/components/site/BadgesList";

/**
 * My Stats — reads ONLY the visitor's own localStorage. No server, no
 * account, no other players' data.
 *
 * NOTE: this page also satisfies plan §3.5 "My Games" (same deliverable —
 * one page listing per-game streaks, past daily results and personal
 * bests). Build once, under this name; do not build a second page.
 *
 * Honest gaps (the games simply don't write these yet — the page shows
 * "—" rather than inventing them): Word Hunt and Colour Memory have no
 * streak; Word Hunt and What's Your Guess? have no personal best;
 * Sequence is unlimited-only, so it has no daily history or streak —
 * personal best only.
 */

/** Streaks are only written by these four games. */
const HAS_STREAK = new Set(["krillion", "noillirk", "krillion-city", "guess"]);

/** Unlimited best is written under `<gameKey>-unlimited:best` for these. */
const HAS_UNLIMITED_BEST = new Set(["krillion", "noillirk", "krillion-city"]);

interface GameStats {
  slug: string;
  name: string;
  streak: number;
  today: DailyResultEntry | null;
  history: DailyResultEntry[];
  best: number | null;
  bestLabel: string;
  /** Best result of the last 7 days (null = not played this week). */
  bestWeek: BestWeek | null;
}

/**
 * One daily result as a compact line, e.g. "480 / 500 · 12 words".
 */
function scoreLine(r: DailyResultEntry): string {
  let s = `${r.total} / ${r.max}`;
  if (r.words != null) s += ` · ${"{n} words".replace("{n}", String(r.words))}`;
  if (r.longest) s += ` · ${"longest “{v}”".replace("{v}", r.longest)}`;
  if (r.avg != null) s += ` · ${"{v}% avg".replace("{v}", String(r.avg))}`;
  if (r.best != null) s += ` · ${"best round {v}%".replace("{v}", String(r.best))}`;
  return s;
}

function loadAll(): GameStats[] {
  const today = todayKey();
  return GAMES.map((g) => {
    const gameKey = gameKeyForSlug(g.slug);
    const history = listDailyResults(g.slug, 30);
    // Only a live streak (last played today or yesterday) gets a flame.
    const streak = HAS_STREAK.has(gameKey)
      ? liveStreakCount(loadStreak(gameKey))
      : 0;
    const bestWeek = bestOfWeek(history, bestWeekKindForSlug(g.slug));
    let best: number | null = null;
    let bestLabel = "";
    if (HAS_UNLIMITED_BEST.has(gameKey)) {
      const b = loadBest(`${gameKey}-unlimited`);
      best = b > 0 ? b : null;
      bestLabel = "Unlimited best";
    } else if (g.slug === "sequence") {
      const b = loadBest("sequence");
      best = b > 0 ? b : null;
      bestLabel = "Best run (pads)";
    } else if (g.slug === "colour-memory") {
      const b = Math.max(0, ...history.map((r) => r.best ?? 0));
      best = b > 0 ? b : null;
      bestLabel = "Best round match";
    }
    return {
      slug: g.slug,
      name: g.name,
      streak,
      today: history.length > 0 && history[0].date === today ? history[0] : null,
      history,
      best,
      bestLabel,
      bestWeek,
    };
  });
}

export function StatsClient() {
  const [stats, setStats] = useState<GameStats[] | null>(null);

  useEffect(() => {
    setStats(loadAll());
  }, []);

  if (stats === null) {
    return (
      <div className="mt-8" role="status" aria-label="Loading your stats…">
        <span className="sr-only">{"Loading your stats…"}</span>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          <div className="ku-skeleton h-[104px]" />
          <div className="ku-skeleton h-[104px]" />
          <div className="ku-skeleton h-[104px]" />
          <div className="ku-skeleton h-[104px]" />
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-2" aria-hidden="true">
          <div className="ku-skeleton h-[220px]" />
          <div className="ku-skeleton h-[220px]" />
        </div>
      </div>
    );
  }

  const playedToday = stats.filter((s) => s.today !== null).length;
  const totalDays = stats.reduce((n, s) => n + s.history.length, 0);
  const bestStreak = Math.max(0, ...stats.map((s) => s.streak));
  // Played days for the Streak Calendar: every date any daily game
  // was finished in this browser (derived from the histories above).
  const playedDays = useMemo(() => listPlayedDays(), [stats]);
  const hasAnything = totalDays > 0 || stats.some((s) => s.best !== null);
  // Best of the week across games: highest normalised score of the
  // last 7 days (ratio, so a 480/500 and a 92% avg compare fairly).
  const bestWeekOverall = stats.reduce<BestWeek & { name: string } | null>(
    (top, s) =>
      s.bestWeek && (!top || s.bestWeek.ratio > top.ratio)
        ? { ...s.bestWeek, name: s.name }
        : top,
    null
  );

  if (!hasAnything) {
    return (
      <div className="ku-card mt-8 flex items-start gap-4 p-6">
        <img
          src="/krill-v2.svg"
          alt=""
          aria-hidden="true"
          width={72}
          height={42}
          className="mt-1 h-[42px] w-[72px] shrink-0 select-none"
          draggable={false}
        />
        <div>
          <p className="font-serif text-xl font-bold text-foreground">
            {"Nothing here yet"}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {"Play any game and your scores, streaks and personal bests will show up here. They live only in this browser — clear your browser data and they are gone."}
          </p>
          <Link
            href="/krillion-unblocked"
            className="mt-4 inline-block rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {"Play today's dive"} →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {/* summary strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {"Played today"}
          </p>
          <p className="mt-1 font-serif text-3xl font-bold text-foreground">
            {playedToday} / {stats.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {"Days played"}
          </p>
          <p className="mt-1 font-serif text-3xl font-bold text-foreground">
            {totalDays}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {"Best current streak"}
          </p>
          <p className="mt-1 font-serif text-3xl font-bold text-foreground">
            {bestStreak > 0 ? (
              <span className="inline-flex items-center gap-2">
                <StreakFlame />
                {bestStreak} {bestStreak === 1 ? "day" : "days"}
              </span>
            ) : (
              <>0 {"days"}</>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {"Best this week"}
          </p>
          {bestWeekOverall ? (
            <>
              <p className="mt-1 font-serif text-3xl font-bold text-foreground">
                {bestWeekOverall.label}
              </p>
              <p className="mt-1 text-sm font-bold text-steel">
                {bestWeekOverall.name} · {formatLongDate(bestWeekOverall.date)}
              </p>
            </>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-foreground">—</p>
          )}
        </div>
      </div>

      {/* Badges — earned on this device only (parallel child's list). */}
      <BadgesList />

      {/* per-game cards */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {stats.map((s) => {
          // Score percentile (Phase 3, item 13): today's score vs this
          // game's own past plays in this browser — honestly labelled
          // as personal history, never as other players. Needs at
          // least one earlier day to compare against.
          const pastTotals = s.history
            .filter((r) => r.date !== todayKey())
            .map((r) => r.total);
          const percentile =
            s.today && pastTotals.length > 0
              ? percentileBelow(s.today.total, pastTotals)
              : null;
          return (
          <article
            key={s.slug}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-bold text-foreground">
                <Link href={`/${s.slug}`} className="hover:underline">
                  {s.name}
                </Link>
              </h2>
              <span className="text-sm font-bold text-steel">
                {s.today
                  ? `${"Today"}: ${scoreLine(s.today)}`
                  : "Not played today"}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {"Streak"}
                </dt>
                <dd className="mt-0.5 font-bold text-foreground">
                  {HAS_STREAK.has(gameKeyForSlug(s.slug)) ? (
                    s.streak > 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-base">
                        <StreakFlame />
                        <span className="text-sm">
                          {s.streak} {s.streak === 1 ? "day" : "days"}
                        </span>
                      </span>
                    ) : (
                      <span className="ku-card inline-flex items-center gap-2 px-2.5 py-1.5">
                        <img
                          src="/krill-v2.svg"
                          alt=""
                          aria-hidden="true"
                          width={30}
                          height={18}
                          className="h-[18px] w-[30px] shrink-0 select-none"
                          draggable={false}
                        />
                        <span className="text-sm">{"No streak yet"}</span>
                      </span>
                    )
                  ) : (
                    "— not tracked for this game"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {s.bestLabel || "Personal best"}
                </dt>
                <dd className="mt-0.5 font-bold text-foreground">
                  {s.best !== null ? s.best : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {"Best this week"}
                </dt>
                <dd className="mt-0.5 font-bold text-foreground">
                  {s.bestWeek
                    ? `${s.bestWeek.label} · ${formatLongDate(s.bestWeek.date)}`
                    : s.slug === "sequence"
                      ? "Unlimited only — no weekly result"
                      : "— not played this week"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {"Today vs your past plays"}
                </dt>
                <dd className="mt-0.5 font-bold text-foreground">
                  {percentile !== null
                    ? `Better than ${percentile}% of your own past plays in this game`
                    : s.today
                      ? "First recorded day — nothing to compare with yet"
                      : "— play today to compare"}
                </dd>
              </div>
            </dl>

            {s.history.length > 0 ? (
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {"Recent results"}
                </p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {s.history.slice(0, 7).map((r) => (
                    <li
                      key={r.date}
                      className="flex flex-wrap justify-between gap-2"
                    >
                      <span className="text-muted-foreground">
                        {formatLongDate(r.date)}
                      </span>
                      <span className="font-bold text-foreground">
                        {scoreLine(r)}
                      </span>
                    </li>
                  ))}
                </ul>
                {s.history.length > 7 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {"Showing the latest 7 of {n} recorded days.".replace("{n}", String(s.history.length))}
                  </p>
                )}
              </div>
            ) : (
              <div className="ku-card mt-4 flex items-start gap-3 p-4">
                <img
                  src="/krill-v2.svg"
                  alt=""
                  aria-hidden="true"
                  width={48}
                  height={28}
                  className="mt-0.5 h-7 w-12 shrink-0 select-none"
                  draggable={false}
                />
                <p className="text-sm text-muted-foreground">
                  {s.slug === "sequence"
                    ? "Sequence is unlimited play — it keeps a personal best, not daily results."
                    : "No daily results recorded yet."}
                </p>
              </div>
            )}
          </article>
          );
        })}
      </div>

      {/* Streak Calendar — played days across all games, this browser. */}
      <StreakCalendar days={playedDays} />

      {/* Daily Reminder + Family Mode live here, next to the stats. */}
      <DailyReminder />
      <div className="mt-8">
        <FamilyModeToggle />
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        {"These stats live only in this browser, on this device. Word Hunt and Colour Memory don't keep streaks, and Sequence keeps a personal best only — that's how the games save their scores today, not a gap in this page. “Best this week” covers the last 7 days (today plus the 6 days before it): the highest score in that window, or the best accuracy for What's Your Guess? (average accuracy) and Colour Memory (best single round). “Today vs your past plays” compares today's score only with your own earlier scores in the same game, in this browser — it says nothing about other players, because this site never sees their scores."}
      </p>
    </div>
  );
}
