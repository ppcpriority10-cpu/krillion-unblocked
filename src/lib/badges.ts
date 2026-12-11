/**
 * Badges — per-game achievements, stored in the visitor's own
 * browser (localStorage, `krillion:badges`). No server, no account.
 *
 * Award hooks live in the game components: each game calls
 * `awardBadge(id, detail)` when its condition is met. Awarding is
 * idempotent — earning the same badge twice records it once.
 * `BadgesList.tsx` renders the full set (earned + locked) for
 * My Stats; the site-wide child wires it in there.
 */

import { readJSON, writeJSON } from "./storage";

export interface BadgeDef {
  id: string;
  name: string;
  game: string;
  /** One line shown when earned. */
  blurb: string;
  /** How to earn it (shown while locked). */
  howTo: string;
}

export const BADGES: BadgeDef[] = [
  {
    id: "krillion-perfect",
    name: "Perfect Dive",
    game: "Krillion",
    blurb: "A flawless daily dive — 700 out of 700.",
    howTo: "Score a perfect 700 in Krillion's daily dive.",
  },
  {
    id: "noillirk-crowd-reader",
    name: "Crowd Reader",
    game: "Noillirk",
    blurb: "You think like the crowd — 650+ in the daily climb.",
    howTo: "Score 650 or more in Noillirk's daily climb.",
  },
  {
    id: "city-summit",
    name: "Summit 7,000 m",
    game: "Krillion City",
    blurb: "A perfect climb — all the way to 7,000 m.",
    howTo: "Score a perfect 700 in Krillion City's daily climb.",
  },
  {
    id: "wordhunt-longest",
    name: "Word Smith",
    game: "Word Hunt",
    blurb: "You found a word of 8 letters or more.",
    howTo: "Find a word of 8 or more letters in Word Hunt.",
  },
  {
    id: "sequence-10",
    name: "Ten in a Row",
    game: "Sequence",
    blurb: "You echoed a pattern 10 flashes long.",
    howTo: "Complete a Sequence pattern of length 10.",
  },
  {
    id: "guess-90",
    name: "Sharp Eye",
    game: "What's Your Guess?",
    blurb: "90% average accuracy across the day's five questions.",
    howTo: "Average 90% accuracy or better in What's Your Guess?.",
  },
  {
    id: "colour-95",
    name: "True Eye",
    game: "Colour Memory",
    blurb: "One round matched at 95% or better.",
    howTo: "Score 95% or better on a single Colour Memory round.",
  },
];

export interface EarnedBadge {
  id: string;
  /** ISO date-time the badge was first earned. */
  earnedAt: string;
  /** Free-form detail, e.g. "700/700" or "longest: BASKET". */
  detail?: string;
}

const BADGES_KEY = "krillion:badges";

export function loadBadges(): EarnedBadge[] {
  return readJSON<EarnedBadge[]>(BADGES_KEY, []);
}

export function hasBadge(id: string): boolean {
  return loadBadges().some((b) => b.id === id);
}

/**
 * Record a badge. Returns true only the first time it is earned
 * (so a game can call this on every finish without re-notifying).
 */
export function awardBadge(id: string, detail?: string): boolean {
  if (typeof window === "undefined") return false;
  const earned = loadBadges();
  if (earned.some((b) => b.id === id)) return false;
  earned.push({ id, earnedAt: new Date().toISOString(), detail });
  writeJSON(BADGES_KEY, earned);
  return true;
}
