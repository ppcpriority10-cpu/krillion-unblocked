/**
 * Krillion / Noillirk / Krillion City prompt bank — merged bank
 * (7,704 prompts, 1,374,401 answers), rebuilt 2026-12-10 from the old
 * site bank (2,555) + the v2 answer pack (5,412), deduped by prompt text.
 * See hidden_files/ku-improvement-plan-2026-12-10/daily-sets.md.
 *
 * Two-part storage (the full bank is ~32 MB — far too big to bundle):
 *   - `prompts-bank.json` is the INDEX only: {id, text, category}.
 *   - `public/answers/<id>.json` holds one prompt's tiers, fetched on
 *     demand and cached in memory (see loadPromptTiers). Only the
 *     prompts actually played are ever downloaded.
 *
 * Each prompt's answers are split into 6 rarity tiers:
 *   krillion  — the rarest answers, almost nobody says them
 *   deepCut
 *   rare
 *   schooler
 *   clever
 *   plankton  — the most obvious answers, everyone says them
 *
 * Krillion scores rare-wins (krillion = 100 pts); Noillirk inverts the
 * map (plankton = 100 pts). See `tierForTierKey` in `@/lib/scoring`.
 *
 * Daily decks are CURATED, not shuffled: `daily-sets.json` deals the
 * merged bank over 365 days x 7 prompts per game, so the year uses
 * ~7,600 distinct prompts (a prompt repeats at most twice in a year).
 * Each game deals its OWN set every day — Krillion, Noillirk and
 * Krillion City never share a day's prompts.
 */

import bank from "./prompts-bank.json";
import dailySets from "./daily-sets.json";
import { shiftedDayIndex } from "@/lib/daily";

export type TierKey =
  | "krillion"
  | "deepCut"
  | "rare"
  | "schooler"
  | "clever"
  | "plankton";

export interface PromptTiers {
  krillion: string[];
  deepCut: string[];
  rare: string[];
  schooler: string[];
  clever: string[];
  plankton: string[];
}

/** Index entry — no answers. Answers load on demand (loadPromptTiers). */
export interface PromptEntry {
  id: string;
  text: string;
  category: string;
}

export type GameKey = "krillion" | "noillirk" | "krillion-city";

export const PROMPTS: PromptEntry[] = bank as unknown as PromptEntry[];

/** Day index 0–364 → 7 prompt ids, per game (curated deal). */
const DAILY_SETS = dailySets as unknown as Record<GameKey, string[][]>;

const BY_ID = new Map<string, PromptEntry>(
  PROMPTS.map((p) => [p.id, p] as [string, PromptEntry])
);

/* ---------- lazy answer loading ---------- */

const tiersCache = new Map<string, PromptTiers>();
const tiersInflight = new Map<string, Promise<PromptTiers | null>>();

/**
 * Fetch one prompt's tiers from /answers/<id>.json, cached in memory.
 * Returns null if the file is missing or the fetch fails (the game then
 * treats every answer as No Catch — the file set is verified by script,
 * so this is a deploy problem, not a normal path).
 */
export function loadPromptTiers(id: string): Promise<PromptTiers | null> {
  const hit = tiersCache.get(id);
  if (hit) return Promise.resolve(hit);
  const inflight = tiersInflight.get(id);
  if (inflight) return inflight;
  const p = fetch(`/answers/${id}.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const tiers = (d as { tiers?: PromptTiers } | null)?.tiers ?? null;
      if (tiers) tiersCache.set(id, tiers);
      return tiers;
    })
    .catch(() => null)
    .finally(() => {
      tiersInflight.delete(id);
    });
  tiersInflight.set(id, p);
  return p;
}

/** Tiers already loaded (the game prefetches the day's 7 at boot). */
export function getCachedTiers(id: string): PromptTiers | undefined {
  return tiersCache.get(id);
}

/** Fire-and-forget prefetch for a list of prompt ids. */
export function prefetchPromptTiers(ids: string[]): void {
  ids.forEach((id) => {
    void loadPromptTiers(id);
  });
}

/** Day-of-year (1-based) for a local YYYY-MM-DD date key. */
export function dayOfYear(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return 1;
  const start = Date.UTC(y, 0, 0);
  const day = Date.UTC(y, m - 1, d);
  return Math.floor((day - start) / 86400000);
}

/**
 * The curated daily 7 for a date key and a game — each game gets its
 * own set that day. Year-shifted: the same date gives a different set
 * each year (+1 per year from 2026; see shiftedDayIndex in @/lib/daily).
 * Leap-year day 366 reuses Day 1's set (mod 365).
 */
export function dailyPrompts(dateKey: string, gameKey: GameKey): PromptEntry[] {
  const idx = shiftedDayIndex(dateKey);
  const ids = DAILY_SETS[gameKey]?.[idx] ?? [];
  return ids
    .map((id) => BY_ID.get(id))
    .filter((p): p is PromptEntry => Boolean(p));
}
