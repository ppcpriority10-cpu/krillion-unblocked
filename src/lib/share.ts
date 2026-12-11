/** Spoiler-free share text builders + clipboard helper. */
import { SITE } from "./site";

export function clipboardCopy(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const SITE_URL = SITE.url;

export function krillionShare(
  dateLong: string,
  score: number,
  emojis: string[],
  streak: number
): string {
  const depth = Math.min(7000, score * 10);
  return [
    `🦑 Krillion Unblocked — ${dateLong}`,
    `Depth: ${depth.toLocaleString("en-US")} m of 7,000 m · Score ${score}/700`,
    emojis.join(""),
    streak > 1 ? `Streak: ${streak} days` : "",
    `Play today's dive: ${SITE_URL}/krillion-unblocked`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function krillionCityShare(
  dateLong: string,
  score: number,
  emojis: string[],
  streak: number
): string {
  const height = Math.min(7000, score * 10);
  return [
    `🏙️ Krillion City — ${dateLong}`,
    `Height: ${height.toLocaleString("en-US")} m of 7,000 m · Score ${score}/700`,
    emojis.join(""),
    streak > 1 ? `Streak: ${streak} days` : "",
    `Play today's climb: ${SITE_URL}/krillion-city`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function noillirkShare(
  dateLong: string,
  score: number,
  emojis: string[]
): string {
  const altitude = Math.min(7000, score * 10);
  return [
    `🎈 Noillirk — ${dateLong}`,
    `Altitude: ${altitude.toLocaleString("en-US")} m · Score ${score}/700`,
    emojis.join(""),
    `Play today's climb: ${SITE_URL}/noillirk`,
  ].join("\n");
}

export function wordHuntShare(
  dateLong: string,
  score: number,
  words: number,
  longest: string
): string {
  return [
    `🔤 Word Hunt — ${dateLong}`,
    `Score ${score} pts · ${words} word${words === 1 ? "" : "s"} found${longest ? ` · Longest: ${longest.toUpperCase()}` : ""}`,
    `Play today's grid: ${SITE_URL}/word-hunt`,
  ].join("\n");
}

export function guessShare(
  dateLong: string,
  score: number,
  avgAccuracy: number
): string {
  return [
    `🎯 What's Your Guess? — ${dateLong}`,
    `Score ${score}/500 · Average accuracy ${avgAccuracy}%`,
    `Play today's questions: ${SITE_URL}/whats-your-guess`,
  ].join("\n");
}

export function colourShare(
  dateLong: string,
  score: number,
  bestRound: number
): string {
  return [
    `🎨 Colour Memory — ${dateLong}`,
    `Score ${score}/500 · Best round ${bestRound}%`,
    `Play today's colours: ${SITE_URL}/colour-memory`,
  ].join("\n");
}

export function sequenceShare(score: number, best: number, isNewBest: boolean): string {
  return [
    `🧠 Sequence${isNewBest ? " — new personal best!" : ""}`,
    `I repeated a pattern of ${score} flash${score === 1 ? "" : "es"} from memory.${best > 0 ? ` Personal best: ${best}.` : ""}`,
    `Play: ${SITE_URL}/sequence`,
  ].join("\n");
}

/* --- 11-game port additions (2026-12-10, extra 1 step 1a) — appended only;
   existing functions above untouched. --- */

/**
 * One spoiler-free square for a per-round score: 🟩 near-perfect,
 * 🟨 strong, 🟧 middling, 🟥 weak. `max` is the round's top score
 * (100 for most games, 5 for Color Logo, 200 for Tipping Point).
 */
export function scoreSquare(score: number, max = 100): string {
  const r = max > 0 ? score / max : 0;
  if (r >= 0.9) return "🟩";
  if (r >= 0.7) return "🟨";
  if (r >= 0.4) return "🟧";
  return "🟥";
}

/** One 🟩 per stage cleared; the row caps at 10 squares, then "+n". */
export function stageSquares(stages: number, square = "🟩"): string {
  const shown = Math.max(0, Math.min(stages, 10));
  return square.repeat(shown) + (stages > 10 ? ` +${stages - 10}` : "");
}

export function groupUpShare(
  dateLong: string,
  puzzleNo: number,
  gridRows: string[],
  mistakes: number,
  won: boolean
): string {
  return [
    `🧩 Group Up — ${dateLong}`,
    `Puzzle #${puzzleNo} · ${won ? "Solved!" : "Not quite"} · ${mistakes} mistake${mistakes === 1 ? "" : "s"} of 4`,
    ...gridRows,
    `Play today's groups: ${SITE_URL}/group-up`,
  ].join("\n");
}

export function groupUpPracticeShare(
  gridRows: string[],
  mistakes: number,
  won: boolean
): string {
  return [
    `🧩 Group Up — Practice`,
    `${won ? "Solved!" : "Not quite"} · ${mistakes} mistake${mistakes === 1 ? "" : "s"} of 4`,
    ...gridRows,
    `Play: ${SITE_URL}/group-up`,
  ].join("\n");
}

export function trueOrFalseShare(
  dateLong: string,
  puzzleNo: number,
  score: number,
  correct: number,
  grid: string[],
  streak: number
): string {
  return [
    `✅❌ True or False — ${dateLong}`,
    `Quiz #${puzzleNo} · Score ${score}/500 · ${correct}/5 correct`,
    grid.join(""),
    streak > 1 ? `Streak: ${streak} days` : "",
    `Play today's quiz: ${SITE_URL}/true-or-false`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function trueOrFalsePracticeShare(
  score: number,
  correct: number,
  grid: string[]
): string {
  return [
    `✅❌ True or False — Practice`,
    `Score ${score}/500 · ${correct}/5 correct`,
    grid.join(""),
    `Play: ${SITE_URL}/true-or-false`,
  ].join("\n");
}

/** mm:ss.cc — the cumulative-timer format used by Air Hockey and Traffic Jam. */
function formatRaceTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10)); // hundredths
  const cc = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cc).padStart(2, "0")}`;
}

/** m:ss — Tile Fit's elapsed-seconds format. */
function formatClockSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function airHockeyShare(
  stagesCleared: number,
  elapsedMs: number,
  isNewBest = false
): string {
  return [
    `🏒 Air Hockey${isNewBest ? " — new personal best!" : ""}`,
    `Cleared ${stagesCleared} stage${stagesCleared === 1 ? "" : "s"} in ${formatRaceTime(elapsedMs)}`,
    stageSquares(stagesCleared),
    `Play: ${SITE_URL}/air-hockey`,
  ].join("\n");
}

export function colorLogoShare(total: number, best: number, scores?: number[]): string {
  return [
    `🎨 Color Logo`,
    `Round score ${total.toFixed(1)} / 30${best > 0 ? ` · Best ${best.toFixed(1)}` : ""}`,
    scores && scores.length ? scores.map((s) => scoreSquare(s, 5)).join("") : "",
    `Play: ${SITE_URL}/color-logo`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function sizeItUpShare(
  total: number,
  best: number,
  isNewBest = false,
  roundScores?: number[]
): string {
  return [
    `📏 Size It Up${isNewBest ? " — new personal best!" : ""}`,
    `Score ${total} / 1,000${best > 0 ? ` · Best ${best}` : ""}`,
    roundScores && roundScores.length
      ? roundScores.map((s) => scoreSquare(s)).join("")
      : "",
    `Play: ${SITE_URL}/size-it-up`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function tileFitShare(
  score: number,
  best: number,
  elapsedSeconds: number,
  isNewBest = false
): string {
  // One 🟧 per 100 points banked, out of five — a score bar, not a spoiler.
  const filled = Math.max(0, Math.min(5, Math.floor(score / 100)));
  return [
    `🧩 Tile Fit${isNewBest ? " — new personal best!" : ""}`,
    `Score ${score}${best > 0 ? ` · Best ${best}` : ""} · Time ${formatClockSeconds(elapsedSeconds)}`,
    "🟧".repeat(filled) + "⬜".repeat(5 - filled),
    `Play: ${SITE_URL}/tile-fit`,
  ].join("\n");
}

export function trafficJamShare(
  stagesCleared: number,
  totalMs: number,
  totalMoves: number,
  isNewBest = false
): string {
  return [
    `🚗 Traffic Jam${isNewBest ? " — new personal best!" : ""}`,
    `Cleared ${stagesCleared} stage${stagesCleared === 1 ? "" : "s"} · ${totalMoves} move${totalMoves === 1 ? "" : "s"} in ${formatRaceTime(totalMs)}`,
    stageSquares(stagesCleared),
    `Play: ${SITE_URL}/traffic-jam`,
  ].join("\n");
}

/* --- Riddle (19th game, 2026-12-10) — appended only; existing
   functions above untouched. --- */

/**
 * Riddle run share: spoiler-free — score, correct count and a ✅/❌
 * grid of the run, never the riddles or answers.
 */
export function riddleShare(
  score: number,
  correct: number,
  total: number,
  grid: string[],
  best: number,
  isNewBest = false
): string {
  return [
    `❓ Riddle${isNewBest ? " — new personal best!" : ""}`,
    `Score ${score}${best > 0 ? ` · Best ${best}` : ""} · ${correct}/${total} correct`,
    grid.length ? grid.join("") : "",
    `Play: ${SITE_URL}/riddle`,
  ]
    .filter(Boolean)
    .join("\n");
}
