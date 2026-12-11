/**
 * Best-of-the-week helpers (beauty 18, 2026-12-10).
 *
 * WEEK DEFINITION (recorded here and shown on the My Stats page):
 * a week is the last 7 calendar days — today plus the 6 days before it
 * (local dates, same clock the dailies reset on). "Best" is the highest
 * score in that window, except for the two accuracy games:
 *   - What's Your Guess? — best average accuracy (record.avg)
 *   - Colour Memory — best single-round match (record.best)
 * Sequence has no daily records (unlimited only), so it has no weekly
 * best — its all-time personal best is shown instead, labelled as such.
 *
 * Everything reads the visitor's own localStorage via the existing
 * storage helpers — no server, no account.
 */

import { todayKey, yesterdayKey } from "./daily";
import type { DailyResultEntry, Streak } from "./storage";

/** The 7 date keys of the current week, newest first. */
export function weekDateKeys(from: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - i);
    keys.push(todayKey(d));
  }
  return keys;
}

export type BestWeekKind = "score" | "avg" | "best-round" | "none";

/** Which "best" a game keeps, by page slug. */
export function bestWeekKindForSlug(slug: string): BestWeekKind {
  if (slug === "whats-your-guess") return "avg";
  if (slug === "colour-memory") return "best-round";
  if (slug === "sequence") return "none";
  return "score";
}

export interface BestWeek {
  /** Human-readable value, e.g. "480 / 500" or "92% avg". */
  label: string;
  /** 0–1 score used only to compare games against each other. */
  ratio: number;
  /** Date the best result was set on. */
  date: string;
}

/**
 * Best result of the current week from a game's daily history
 * (newest-first list from listDailyResults). Null when the game was
 * not played at all in the last 7 days.
 */
export function bestOfWeek(
  history: DailyResultEntry[],
  kind: BestWeekKind
): BestWeek | null {
  if (kind === "none") return null;
  const week = new Set(weekDateKeys());
  const played = history.filter((r) => week.has(r.date));
  if (played.length === 0) return null;

  if (kind === "avg") {
    const best = played.reduce((a, b) => ((b.avg ?? -1) > (a.avg ?? -1) ? b : a));
    if (best.avg == null) return null;
    return { label: `${best.avg}% avg`, ratio: best.avg / 100, date: best.date };
  }
  if (kind === "best-round") {
    const best = played.reduce((a, b) => ((b.best ?? -1) > (a.best ?? -1) ? b : a));
    if (best.best == null) return null;
    return {
      label: `${best.best}% best round`,
      ratio: best.best / 100,
      date: best.date,
    };
  }
  const best = played.reduce((a, b) => (b.total > a.total ? b : a));
  return {
    label: `${best.total} / ${best.max}`,
    ratio: best.max > 0 ? best.total / best.max : 0,
    date: best.date,
  };
}

/**
 * A stored streak only counts while it is alive: the last played day
 * must be today or yesterday. Anything older means the streak already
 * lapsed (the stored count is reset on the next play by bumpStreak),
 * so the flame never sits next to a dead streak.
 */
export function liveStreakCount(streak: Streak, now: Date = new Date()): number {
  const today = todayKey(now);
  const yesterday = yesterdayKey(now);
  return streak.last === today || streak.last === yesterday ? streak.count : 0;
}
