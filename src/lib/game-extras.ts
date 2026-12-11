/**
 * Game extras — pure helpers for the ArcadeUI bundle (Wave 2):
 *   (23) pass-and-play, (24) relaxed mode, (25) resume game,
 *   (14) win celebration, (17) count-up support.
 *
 * Everything here is localStorage + arithmetic — no React, no DOM —
 * so the game components and the ArcadeUI pieces share one source
 * of truth for keys and rules. All keys live under the existing
 * `krillion:` namespace from src/lib/storage.ts.
 *
 * WIRING (coordinator): the game components (KrillionGame,
 * NoillirkGame, KrillionCityGame) and usePromptGame need the small
 * integration points listed in
 * src/components/game/ARCADEUI-EXTRAS-WIRING.md — this file alone
 * does not change any game's behaviour until they are wired in.
 */

import { listDailyResults, readJSON, writeJSON } from "./storage";
import { todayKey } from "./daily";
import type { PromptResult } from "@/hooks/usePromptGame";

/* ============================================================
   (23) Pass-and-play — two players, one phone
   ============================================================ */

/** Prompt i is answered by player (i % 2): P1 takes prompts 1, 3,
 *  5, 7 … and P2 takes 2, 4, 6 … — derived purely from the
 *  results order, so no game-state change is needed to score it. */
export function playerForPrompt(promptIndex: number): 0 | 1 {
  return (promptIndex % 2) as 0 | 1;
}

/** [player 1 points, player 2 points] for the results so far. */
export function passAndPlayScores(results: readonly PromptResult[]): [number, number] {
  let p1 = 0;
  let p2 = 0;
  results.forEach((r, i) => {
    if (i % 2 === 0) p1 += r.tier.points;
    else p2 += r.tier.points;
  });
  return [p1, p2];
}

/** 0 | 1 for the winner, null while tied (or with no answers yet). */
export function passAndPlayWinner(scores: readonly [number, number]): 0 | 1 | null {
  if (scores[0] === scores[1]) return null;
  return scores[0] > scores[1] ? 0 : 1;
}

export const PASS_AND_PLAY_NAMES = ["Player 1", "Player 2"] as const;

function passAndPlayPrefKey(gameKey: string): string {
  return `krillion:${gameKey}:passplay`;
}

/** Persisted pass-and-play preference for one game ("on" / "off"). */
export function loadPassAndPlayPref(gameKey: string): boolean {
  return readJSON<string | null>(passAndPlayPrefKey(gameKey), null) === "on";
}

export function savePassAndPlayPref(gameKey: string, on: boolean): void {
  writeJSON(passAndPlayPrefKey(gameKey), on ? "on" : "off");
}

/* ============================================================
   (24) Relaxed mode — play without the timer
   ============================================================ */

function relaxedPrefKey(gameKey: string): string {
  return `krillion:${gameKey}:relaxed`;
}

/** Persisted relaxed-mode preference for one game. */
export function loadRelaxedPref(gameKey: string): boolean {
  return readJSON<boolean>(relaxedPrefKey(gameKey), false);
}

export function saveRelaxedPref(gameKey: string, relaxed: boolean): void {
  writeJSON(relaxedPrefKey(gameKey), relaxed);
}

/* ============================================================
   (25) Resume game — persist in-progress state
   ============================================================ */

export type ResumeMode = "daily" | "unlimited";

/**
 * Everything needed to pick a game up where it stopped. The deck
 * is stored as prompt ids so an unlimited (shuffled) deck resumes
 * in the same order; a daily deck is date-derived, so its ids are
 * a cheap cross-check. `results` is capped when saving (see
 * MAX_STORED_RESULTS) so a long unlimited session cannot grow the
 * entry without bound.
 */
export interface ResumeState {
  gameKey: string;
  mode: ResumeMode;
  /** local date the game started on ("YYYY-MM-DD") */
  dateKey: string;
  /** index of the next unanswered prompt */
  index: number;
  results: PromptResult[];
  /** unlimited session totals (daily totals derive from results) */
  sessionScore: number;
  sessionCount: number;
  /** prompt ids in deck order */
  deckIds: string[];
  /** Date.now() when saved */
  savedAt: number;
}

export const MAX_STORED_RESULTS = 100;
/** An unlimited resume older than this is dropped (a week). */
const UNLIMITED_RESUME_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function resumeKey(gameKey: string): string {
  return `krillion:${gameKey}:resume`;
}

export function saveResumeState(state: ResumeState): void {
  const capped: ResumeState = {
    ...state,
    results: state.results.slice(-MAX_STORED_RESULTS),
  };
  writeJSON(resumeKey(state.gameKey), capped);
}

export function loadResumeState(gameKey: string): ResumeState | null {
  const raw = readJSON<ResumeState | null>(resumeKey(gameKey), null);
  if (!raw || raw.gameKey !== gameKey) return null;
  if (typeof raw.index !== "number" || !Array.isArray(raw.results)) return null;
  // A daily deck belongs to its date — yesterday's half-finished
  // daily can never resume (today has a different deck, and the
  // record for yesterday is already closed).
  if (raw.mode === "daily" && raw.dateKey !== todayKey()) {
    clearResumeState(gameKey);
    return null;
  }
  if (
    raw.mode === "unlimited" &&
    typeof raw.savedAt === "number" &&
    Date.now() - raw.savedAt > UNLIMITED_RESUME_MAX_AGE_MS
  ) {
    clearResumeState(gameKey);
    return null;
  }
  return raw;
}

export function clearResumeState(gameKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(resumeKey(gameKey));
  } catch {
    // storage blocked — nothing to clear
  }
}

/* ============================================================
   (14) Win celebration — good score / new personal best
   ============================================================ */

/** A score at or above this share of the max counts as "good". */
export const GOOD_SCORE_FRACTION = 0.6;

export function isGoodScore(total: number, max: number): boolean {
  return max > 0 && total > 0 && total / max >= GOOD_SCORE_FRACTION;
}

/**
 * True when today's total beats every previous daily total for this
 * game. Today's own record (already saved by finishDaily before the
 * results screen renders) is excluded from the comparison.
 */
export function isNewDailyBest(gameKey: string, total: number, dateKey: string): boolean {
  if (total <= 0) return false;
  const previous = listDailyResults(gameKey).filter((r) => r.date !== dateKey);
  return previous.every((r) => total > r.total);
}

export interface Celebration {
  /** show the confetti + shining badge at all */
  celebrate: boolean;
  /** the score itself is strong */
  good: boolean;
  /** beats every previous daily total */
  newBest: boolean;
}

export function celebrationFor(
  total: number,
  max: number,
  gameKey: string,
  dateKey: string
): Celebration {
  const good = isGoodScore(total, max);
  const newBest = isNewDailyBest(gameKey, total, dateKey);
  return { celebrate: good || newBest, good, newBest };
}
