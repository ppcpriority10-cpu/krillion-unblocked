/**
 * "Why is this answer rare?" — one honest line under the tier label
 * on the reveal screen.
 *
 * Tier-based ONLY. The tiers are frequency bands in the answer bank,
 * so every line below restates what the tier itself means — no invented
 * stats, no fake percentages, no claims about how many people said it.
 *
 * The reveal only receives the resolved display Tier plus the game
 * mode ("dive" = rare wins, "climb" = common wins). Points are unique
 * per tier and inverted in Noillirk, so (points, mode) identifies the
 * bank tier exactly without touching any call site:
 *   dive:  100 = krillion … 10 = plankton
 *   climb: 100 = plankton … 10 = krillion
 * A 0-point "No Catch" has no answer on the board, so there is nothing
 * to explain — the helper returns null and no line is shown.
 */

import type { Tier, TierKey } from "./scoring";

/** Points → bank tier, Krillion / Krillion City (rare wins). */
const DIVE_POINTS: Record<number, TierKey> = {
  100: "krillion",
  85: "deepCut",
  60: "rare",
  30: "schooler",
  15: "clever",
  10: "plankton",
};

/** Points → bank tier, Noillirk / Krillion City (common wins, inverted). */
const CLIMB_POINTS: Record<number, TierKey> = {
  100: "plankton",
  85: "clever",
  60: "schooler",
  30: "rare",
  15: "deepCut",
  10: "krillion",
};

/**
 * One sentence per bank tier, per direction of play.
 * dive  — the rarer the answer, the better the catch.
 * climb — the more common the answer, the better the catch.
 */
const LINES: Record<TierKey, { dive: string; climb: string }> = {
  krillion: {
    dive: "Very few answers are rarer than this one — a true deep-sea treasure.",
    climb: "A lonely answer today — almost nobody else said it.",
  },
  deepCut: {
    dive: "Only a small slice of answers sit this deep.",
    climb: "Only a few others thought of this one — the crowd mostly missed it.",
  },
  rare: {
    dive: "Most players never think to say this one.",
    climb: "A little off the crowd's beaten path.",
  },
  schooler: {
    dive: "A steady middle-of-the-school answer.",
    climb: "A steady middle-of-the-crowd answer.",
  },
  clever: {
    dive: "A smart pick — but the school had the same idea.",
    climb: "Near the top of everyone's mind.",
  },
  plankton: {
    dive: "One of the first answers most people think of.",
    climb: "The crowd's favourite — one of the first answers most people think of.",
  },
};

/**
 * The "why is this answer rare" line for a reveal, or null when there
 * is no on-board answer to explain (No Catch).
 */
export function rarityLine(tier: Tier, mode: "dive" | "climb"): string | null {
  const key = (mode === "dive" ? DIVE_POINTS : CLIMB_POINTS)[tier.points];
  if (!key) return null;
  return LINES[key][mode];
}
