/**
 * Safe localStorage helpers. Everything the site remembers lives in the
 * visitor's own browser — there is no server, no account and no tracking.
 */

import { todayKey } from "./daily";

const NS = "krillion";

export function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — fail silently, the game still plays
  }
}

/** Key for a finished daily game, e.g. krillion:krillion:d:2026-11-10 */
export function dailyResultKey(game: string, dateKey: string): string {
  return `${NS}:${game}:d:${dateKey}`;
}

export interface DailyRecord {
  date: string;
  total: number;
  max: number;
}

export function loadDailyRecord<T extends DailyRecord>(
  game: string,
  dateKey: string
): T | null {
  return readJSON<T | null>(dailyResultKey(game, dateKey), null);
}

export function saveDailyRecord(game: string, record: DailyRecord): void {
  writeJSON(dailyResultKey(game, record.date), record);
}

export interface Streak {
  last: string; // date key of the last completed daily
  count: number;
}

function yesterdayOf(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

/** Update and return the streak after completing the daily on dateKey. */
export function bumpStreak(game: string, dateKey: string): Streak {
  const key = `${NS}:${game}:streak`;
  const current = readJSON<Streak>(key, { last: "", count: 0 });
  let next: Streak;
  if (current.last === dateKey) {
    next = current;
  } else if (current.last === yesterdayOf(dateKey)) {
    next = { last: dateKey, count: current.count + 1 };
  } else {
    next = { last: dateKey, count: 1 };
  }
  writeJSON(key, next);
  return next;
}

export function loadStreak(game: string): Streak {
  return readJSON<Streak>(`${NS}:${game}:streak`, { last: "", count: 0 });
}

export function loadBest(game: string): number {
  return readJSON<number>(`${NS}:${game}:best`, 0);
}

export function saveBestIfHigher(game: string, value: number): number {
  const best = loadBest(game);
  if (value > best) {
    writeJSON(`${NS}:${game}:best`, value);
    return value;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Home extras: Game of the Day + My Stats helpers (2026-12-10)        */
/* ------------------------------------------------------------------ */

/**
 * Slug -> storage gameKey map. Page slugs and the keys the games actually
 * write under localStorage differ for 3 of the 7 games — verified against
 * the game components (KrillionGame/NoillirkGame/KrillionCityGame pass
 * gameKey "krillion" / "noillirk" / "krillion-city" to usePromptGame;
 * WordHuntGame writes "wordhunt", GuessGame "guess",
 * ColourMemoryGame "colour", SequenceGame "sequence").
 */
export const GAME_KEY_FOR_SLUG: Record<string, string> = {
  "krillion-unblocked": "krillion",
  noillirk: "noillirk",
  "krillion-city": "krillion-city",
  "word-hunt": "wordhunt",
  "whats-your-guess": "guess",
  "colour-memory": "colour",
  sequence: "sequence",
};

/** The localStorage gameKey a page slug maps to (falls back to the slug). */
export function gameKeyForSlug(slug: string): string {
  return GAME_KEY_FOR_SLUG[slug] ?? slug;
}

/** Did the visitor finish this game's daily today? */
export function hasPlayedToday(gameSlug: string): boolean {
  return loadDailyRecord(gameKeyForSlug(gameSlug), todayKey()) !== null;
}

/**
 * A daily result with the optional per-game extras the games record:
 * Word Hunt — words found / longest word / words hiding;
 * What's Your Guess? — average accuracy; Colour Memory — best round.
 */
export interface DailyResultEntry extends DailyRecord {
  words?: number;
  longest?: string;
  possible?: number;
  avg?: number;
  best?: number;
}

/**
 * Past daily results for a game, newest first, by scanning localStorage
 * for the `krillion:<gameKey>:d:` prefix — the date is embedded in the
 * key, so no separate index is needed. Sequence has no daily records
 * (unlimited only), so this returns [] for it.
 */
export function listDailyResults(
  gameSlug: string,
  limit = 30
): DailyResultEntry[] {
  if (typeof window === "undefined") return [];
  const prefix = `${NS}:${gameKeyForSlug(gameSlug)}:d:`;
  const out: DailyResultEntry[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as DailyResultEntry;
        if (parsed && typeof parsed.date === "string") out.push(parsed);
      } catch {
        // a corrupt entry is skipped, never fatal
      }
    }
  } catch {
    return [];
  }
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return out.slice(0, limit);
}
