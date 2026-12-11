/**
 * Personal (device-local) helpers for the Phase 3 site-wide features.
 *
 * Everything here reads the visitor's own localStorage — no server, no
 * account, no other players' data. Used by My Stats (Streak Calendar,
 * score percentile), the Weekly Challenge, Family Mode and the Daily
 * Reminder. The games themselves write their daily records under the
 * keys in src/lib/storage.ts; this file only READS them.
 */

import { todayKey } from "./daily";
import {
  listDailyResults,
  readJSON,
  writeJSON,
  type DailyResultEntry,
} from "./storage";
import { GAMES } from "@/data/games";

/* ------------------------------------------------------------------ */
/* Played days (Streak Calendar)                                       */
/* ------------------------------------------------------------------ */

/**
 * Every local date (YYYY-MM-DD) on which ANY daily game was finished,
 * across all games. Built by scanning the daily-record keys for every
 * game slug — the same scan listDailyResults does, once per game.
 */
export function listPlayedDays(limitPerGame = 365): Set<string> {
  const days = new Set<string>();
  if (typeof window === "undefined") return days;
  for (const g of GAMES) {
    for (const r of listDailyResults(g.slug, limitPerGame)) {
      days.add(r.date);
    }
  }
  return days;
}

/* ------------------------------------------------------------------ */
/* Score percentile — personal history only                            */
/* ------------------------------------------------------------------ */

/**
 * Share (0–100, rounded) of the given past values that are strictly
 * below `value`. Used as "better than X% of your own past plays" —
 * the caller must label it as personal history, never as other
 * players. Returns null when there is nothing to compare against.
 */
export function percentileBelow(value: number, past: number[]): number | null {
  if (past.length === 0) return null;
  const below = past.filter((v) => v < value).length;
  return Math.round((below / past.length) * 100);
}

/* ------------------------------------------------------------------ */
/* Weekly Challenge (Monday–Sunday week)                               */
/* ------------------------------------------------------------------ */

/** Monday (local date key) of the week containing `dateKey`. */
export function mondayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(y, m - 1, d);
  // JS: Sunday = 0. Monday is the week start; Sunday belongs to the
  // week that started 6 days earlier.
  const back = (dt.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - back);
  return todayKey(dt);
}

/** The 7 local date keys of the week starting on `monday` (Mon–Sun). */
export function weekKeys(monday: string): string[] {
  const [y, m, d] = monday.split("-").map((n) => parseInt(n, 10));
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    out.push(todayKey(new Date(y, m - 1, d + i)));
  }
  return out;
}

export interface WeeklyProgress {
  /** Monday key of this challenge week. */
  week: string;
  /** Slugs of the games played at least once this week. */
  gamesPlayed: string[];
  /** Raw points summed across every daily result this week. */
  totalPoints: number;
  /** Days this week with at least one finished daily game. */
  daysPlayed: number;
  /** Per-game best total this week (for the progress list). */
  perGame: { slug: string; name: string; best: number; max: number }[];
}

/** Weekly goal: play 5 different games and score 2,000 points. */
export const WEEKLY_GOAL_GAMES = 5;
export const WEEKLY_GOAL_POINTS = 2000;

/** This week's progress across all daily games, from localStorage. */
export function weeklyProgress(from: Date = new Date()): WeeklyProgress {
  const week = mondayKey(todayKey(from));
  const keys = new Set(weekKeys(week));
  const gamesPlayed: string[] = [];
  let totalPoints = 0;
  const daysPlayed = new Set<string>();
  const perGame: WeeklyProgress["perGame"] = [];
  for (const g of GAMES) {
    const played = listDailyResults(g.slug, 30).filter((r) =>
      keys.has(r.date)
    );
    if (played.length === 0) continue;
    gamesPlayed.push(g.slug);
    let best: DailyResultEntry | null = null;
    for (const r of played) {
      totalPoints += r.total;
      daysPlayed.add(r.date);
      if (!best || r.total > best.total) best = r;
    }
    if (best) {
      perGame.push({
        slug: g.slug,
        name: g.name,
        best: best.total,
        max: best.max,
      });
    }
  }
  return { week, gamesPlayed, totalPoints, daysPlayed: daysPlayed.size, perGame };
}

/* ------------------------------------------------------------------ */
/* Family Mode                                                         */
/* ------------------------------------------------------------------ */

/**
 * Family Mode is a persisted preference + a visible label, not a new
 * bank: every prompt in the merged bank is already school-safe, so
 * there is nothing to filter out of the games today. The flag lives
 * here so game code can read it later (e.g. to keep a future prompt
 * source family-safe); the toggle and the on-screen label are the
 * feature as shipped.
 */
export const FAMILY_MODE_KEY = "krillion:family-mode";

export function loadFamilyMode(): boolean {
  return readJSON<boolean>(FAMILY_MODE_KEY, false);
}

export function saveFamilyMode(on: boolean): void {
  writeJSON(FAMILY_MODE_KEY, on);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.familyMode = on ? "on" : "off";
  }
}

/* ------------------------------------------------------------------ */
/* Daily Reminder (browser notification, no email, no account)         */
/* ------------------------------------------------------------------ */

export interface ReminderPref {
  enabled: boolean;
  /** Local hour (0–23) the reminder may fire. */
  hour: number;
}

export const REMINDER_KEY = "krillion:daily-reminder";

export function loadReminderPref(): ReminderPref {
  return readJSON<ReminderPref>(REMINDER_KEY, { enabled: false, hour: 18 });
}

export function saveReminderPref(pref: ReminderPref): void {
  writeJSON(REMINDER_KEY, pref);
}

/** LocalStorage key marking that today's reminder already fired. */
export function reminderFiredKey(dateKey: string): string {
  return `krillion:reminder-fired:${dateKey}`;
}

export function reminderFiredToday(): boolean {
  return readJSON<boolean>(reminderFiredKey(todayKey()), false);
}

export function markReminderFired(): void {
  writeJSON(reminderFiredKey(todayKey()), true);
}

/** True when the visitor has finished at least one daily game today. */
export function playedAnythingToday(): boolean {
  if (typeof window === "undefined") return false;
  return GAMES.some(
    (g) => listDailyResults(g.slug, 1)[0]?.date === todayKey()
  );
}
