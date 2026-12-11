"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { dailyNumber, formatLongDate, mulberry32, seedFromString, todayKey } from "@/lib/daily";
import {
  listDailyResults,
  loadDailyRecord,
  readJSON,
  saveDailyRecord,
  writeJSON,
  type DailyRecord,
} from "@/lib/storage";
import { SITE_URL } from "@/lib/share";
import { MidnightCountdown } from "@/components/game/MidnightCountdown";
import { ShareBox } from "@/components/game/ShareBox";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";
import {
  colourByName,
  generateScene,
  GROUND_MIN_Y,
  hatLabel,
  hintPatch,
  HINT_PENALTY_MS,
  itemLabel,
  MAX_HINTS,
  PAINT_MS,
  speciesLabel,
  WORLD_H,
  WORLD_W,
  WRONG_TAP_PENALTY_MS,
  type DecorItem,
  type OttoFigure,
  type OttoScene,
  type OttoTheme,
  type Season,
  type SpeciesId,
} from "@/data/otto";

/**
 * Otto — daily seek-and-find. One crowded scene a day (300 animals,
 * drawn in code as inline SVG), one of them Otto. The clue names the
 * species + scarf + hat + top + carried item; decoys share part of
 * the look, so only the full combination identifies Otto.
 *
 * Stopwatch scoring: the clock starts after the ~2s "painting in"
 * delay, a wrong tap costs +10s, a hint costs +60s (max 3/day) and
 * greys out the scene except a patch around Otto. Give up reveals
 * Otto; the day counts as played but not found. One attempt per day;
 * a reload mid-search resumes the running clock.
 */

type Phase =
  | "boot"
  | "locked"
  | "ready"
  | "painting"
  | "searching"
  | "found"
  | "gaveup"
  | "finished";

interface OttoRecord extends DailyRecord {
  found: boolean;
  wrongTaps: number;
  hints: number;
  searchMs: number;
}

interface OttoStats {
  played: number;
  found: number;
}

interface OttoAttempt {
  startedAt: number;
  wrongTaps: number;
  hints: number;
}

const GAME_KEY = "otto";
const STATS_KEY = "krillion:otto:stats";
/* best time is lower-is-better, so it uses readJSON/writeJSON directly
   (saveBestIfHigher keeps the HIGHER value — wrong direction here). */
const BEST_KEY = "krillion:otto:best-ms";
const attemptKey = (dk: string) => `krillion:otto:attempt:${dk}`;

/** Consecutive days Otto was found, ending today (or yesterday if
    today isn't played yet) — computed from the real daily records
    in localStorage, so it can never invent a streak. A give-up day
    breaks it, like a missed day does. */
function computeFindStreak(): number {
  if (typeof window === "undefined") return 0;
  const entries = listDailyResults("otto", 400);
  if (entries.length === 0) return 0;
  const foundByDate = new Map<string, boolean>();
  for (const e of entries) {
    foundByDate.set(e.date, (e as OttoRecord).found === true);
  }
  const keyOf = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  const cursor = new Date();
  // today not played yet? start the count from yesterday instead.
  if (!foundByDate.has(keyOf(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (foundByDate.get(keyOf(cursor)) === true) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** ms -> "1:23.4" */
function fmtTime(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  const t = tenths % 10;
  return `${m}:${String(s).padStart(2, "0")}.${t}`;
}

function makeShareText(
  rec: OttoRecord,
  stats: OttoStats,
  bestMs: number | null
): string {
  const penalties: string[] = [];
  if (rec.wrongTaps > 0) penalties.push(`${rec.wrongTaps} wrong tap${rec.wrongTaps === 1 ? "" : "s"}`);
  if (rec.hints > 0) penalties.push(`${rec.hints} hint${rec.hints === 1 ? "" : "s"}`);
  // Spoiler-free grid: 🟩 found / 🟥 gave up, one 💡 per hint, one ❌ per
  // wrong tap (capped at 3, then "+n").
  const grid =
    (rec.found ? "🟩" : "🟥") +
    "💡".repeat(rec.hints) +
    "❌".repeat(Math.min(rec.wrongTaps, 3)) +
    (rec.wrongTaps > 3 ? `+${rec.wrongTaps - 3}` : "");
  return [
    `🔍 Otto — ${formatLongDate(rec.date)}`,
    rec.found
      ? `Found Otto in ${fmtTime(rec.total)}${penalties.length ? ` (${penalties.join(", ")})` : " — clean search, no penalties"}`
      : `Otto stayed hidden today — gave up after ${fmtTime(rec.searchMs)}.`,
    grid,
    bestMs !== null ? `Best time: ${fmtTime(bestMs)}` : "",
    `Found ${stats.found} of ${stats.played} day${stats.played === 1 ? "" : "s"}`,
    `Play today's search: ${SITE_URL}/otto`,
  ]
    .filter(Boolean)
    .join("\n");
}

/* ============================================================
   Ambient motion — gentle in-place life for the scene (CSS
   animations, keyframes in the <style> block in the component
   return). Every timing is seeded from the day + the element's
   own id/position, so the same day always moves the same way
   and neighbouring figures never move in sync. All motion is
   transform/opacity only, slow (several seconds per cycle) and
   subtle — nothing that distracts from searching for Otto.
   The prefers-reduced-motion media query in that <style> block
   switches all of it off.
   ============================================================ */

/** Deterministic per-figure ambient timings, seeded from the day. */
function motionParams(seed: string, id: number) {
  const r = mulberry32(seedFromString(`otto:motion:${seed}:${id}`));
  return {
    bobDur: 3.4 + r() * 2.2, // 3.4–5.6s gentle bob
    bobDelay: -(r() * 5.6), // negative: start mid-cycle, desynced
    blinkDur: 4.2 + r() * 2.8, // 4.2–7s between blinks
    blinkDelay: -(r() * 7),
    twitchDur: 6 + r() * 5, // 6–11s between twitches
    twitchDelay: -(r() * 11),
    twitchDelay2: -(r() * 11), // tails twitch on their own beat
  };
}

/** animation-duration + animation-delay as an inline style. */
function animStyle(dur: number, delay: number): React.CSSProperties {
  return {
    animationDuration: `${dur.toFixed(2)}s`,
    animationDelay: `${delay.toFixed(2)}s`,
  };
}

/* ============================================================
   Poses + expressions — v46: not every animal faces forward.
   Each figure gets ONE pose, seeded from the day + its own id,
   so the same day always shows the same poses. A pose is
   rendering only, inside the figure's own SVG box: it never
   moves the figure's scene x/y and never changes the tap
   target (the button around the SVG). Most figures face
   forward; the rest turn their head (3/4 view), sit, walk,
   wave, or look up/down.
   ============================================================ */

type OttoPose = "front" | "turn" | "sit" | "walk" | "wave" | "up" | "down";
type OttoExpression = "smile" | "open" | "grin";

function poseParams(
  seed: string,
  id: number
): { pose: OttoPose; expression: OttoExpression; turnDir: 1 | -1 } {
  const r = mulberry32(seedFromString(`otto:pose:${seed}:${id}`));
  const roll = r();
  const pose: OttoPose =
    roll < 0.38
      ? "front"
      : roll < 0.62
        ? "turn"
        : roll < 0.74
          ? "sit"
          : roll < 0.86
            ? "walk"
            : roll < 0.93
              ? "wave"
              : roll < 0.965
                ? "up"
                : "down";
  const eRoll = r();
  const expression: OttoExpression = eRoll < 0.7 ? "smile" : eRoll < 0.85 ? "open" : "grin";
  const turnDir: 1 | -1 = r() < 0.5 ? -1 : 1;
  return { pose, expression, turnDir };
}

/* ============================================================
   Animal figures — every creature is drawn in code (inline SVG).
   viewBox 0 0 64 84: head at the top, body below, outfit on top.
   ============================================================ */

/* The `dark` shade doubles as the outline colour, so it is kept
   deep enough to read as a clean ink line against the ground, and
   `light` is kept bright enough that the head/body gradients shade
   crisply instead of washing out into a muddy mid-tone. */
const BODY: Record<
  SpeciesId,
  { body: string; belly: string; dark: string; muzzle: string; light: string; earInner: string }
> = {
  fox: { body: "#D9702F", belly: "#F7EBDB", dark: "#96441A", muzzle: "#F7EBDB", light: "#F09C64", earInner: "#EFC1A0" },
  bear: { body: "#7F5530", belly: "#D2B08A", dark: "#4E321B", muzzle: "#D2B08A", light: "#AA7A4C", earInner: "#D2B08A" },
  rabbit: { body: "#96A0A9", belly: "#E6E9E8", dark: "#5C656C", muzzle: "#E6E9E8", light: "#C2CBD0", earInner: "#E89FAF" },
  cat: { body: "#C99A63", belly: "#EFDDB4", dark: "#8F6334", muzzle: "#EFDDB4", light: "#E6BA7F", earInner: "#DFAE96" },
  owl: { body: "#71563B", belly: "#C0A37C", dark: "#422F1C", muzzle: "#C0A37C", light: "#987F60", earInner: "#C0A37C" },
  penguin: { body: "#2E3641", belly: "#F2F0EB", dark: "#131920", muzzle: "#F2F0EB", light: "#55687C", earInner: "#F2F0EB" },
};

/* v46: each species has its own body shape, so it reads by
   silhouette alone — foxes slim, bears round, rabbits tall,
   owls wide, penguins upright. (Head is an ellipse now, not a
   circle; the face features stay centred at (32, 26).) */
const SHAPE: Record<
  SpeciesId,
  { bodyRx: number; bodyRy: number; headRx: number; headRy: number }
> = {
  fox: { bodyRx: 14.5, bodyRy: 20, headRx: 14.5, headRy: 15 },
  bear: { bodyRx: 19, bodyRy: 18.5, headRx: 16, headRy: 15 },
  rabbit: { bodyRx: 15, bodyRy: 21, headRx: 14, headRy: 15.5 },
  cat: { bodyRx: 15.5, bodyRy: 19.5, headRx: 14.5, headRy: 15 },
  owl: { bodyRx: 19.5, bodyRy: 17.5, headRx: 17, headRy: 14 },
  penguin: { bodyRx: 16, bodyRy: 20, headRx: 14.5, headRy: 15 },
};

function Ears({ species }: { species: SpeciesId }) {
  const p = BODY[species];
  if (species === "fox") {
    return (
      <g>
        {/* tall pointed ears with dark tips and cream inners */}
        <path d="M21 15 L16 0 L30 9 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M43 15 L48 0 L34 9 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18.5 6 L16.5 1 L21 5 Z" fill={p.dark} />
        <path d="M45.5 6 L47.5 1 L43 5 Z" fill={p.dark} />
        <path d="M21 12 L19 5 L25 9 Z" fill={p.earInner} />
        <path d="M43 12 L45 5 L39 9 Z" fill={p.earInner} />
        {/* fur edge along the outer ear rims */}
        <g stroke={p.dark} strokeWidth="1" strokeLinecap="round" opacity="0.65" fill="none">
          <path d="M17.5 5 L19 10 M18.5 9 L20.5 13" />
          <path d="M46.5 5 L45 10 M45.5 9 L43.5 13" />
        </g>
      </g>
    );
  }
  if (species === "bear") {
    return (
      <g>
        <circle cx="20" cy="13" r="7" fill={p.body} stroke={p.dark} strokeWidth="1.2" />
        <circle cx="44" cy="13" r="7" fill={p.body} stroke={p.dark} strokeWidth="1.2" />
        <circle cx="20" cy="13" r="3.6" fill={p.earInner} />
        <circle cx="44" cy="13" r="3.6" fill={p.earInner} />
        {/* darker ring around the inner ear + top highlight */}
        <circle cx="20" cy="13" r="3.6" fill="none" stroke={p.dark} strokeWidth="0.9" opacity="0.6" />
        <circle cx="44" cy="13" r="3.6" fill="none" stroke={p.dark} strokeWidth="0.9" opacity="0.6" />
        <circle cx="18.5" cy="11.5" r="1.2" fill="#FFFFFF" opacity="0.5" />
        <circle cx="42.5" cy="11.5" r="1.2" fill="#FFFFFF" opacity="0.5" />
      </g>
    );
  }
  if (species === "rabbit") {
    return (
      <g>
        {/* taller ears (rabbits read tall) with a centre crease */}
        <ellipse cx="23" cy="4.5" rx="5" ry="15" fill={p.body} stroke={p.dark} strokeWidth="1.2" transform="rotate(-10 23 4.5)" />
        <ellipse cx="41" cy="4.5" rx="5" ry="15" fill={p.body} stroke={p.dark} strokeWidth="1.2" transform="rotate(10 41 4.5)" />
        <ellipse cx="23" cy="5.5" rx="2.3" ry="10.5" fill={p.earInner} transform="rotate(-10 23 5.5)" />
        <ellipse cx="41" cy="5.5" rx="2.3" ry="10.5" fill={p.earInner} transform="rotate(10 41 5.5)" />
        <line x1="23" y1="-6" x2="23" y2="12" stroke={p.dark} strokeWidth="0.9" opacity="0.5" transform="rotate(-10 23 3)" />
        <line x1="41" y1="-6" x2="41" y2="12" stroke={p.dark} strokeWidth="0.9" opacity="0.5" transform="rotate(10 41 3)" />
        <ellipse cx="22" cy="-1" rx="1.2" ry="3" fill="#FFFFFF" opacity="0.45" transform="rotate(-10 22 -1)" />
        <ellipse cx="42" cy="-1" rx="1.2" ry="3" fill="#FFFFFF" opacity="0.45" transform="rotate(10 42 -1)" />
      </g>
    );
  }
  if (species === "cat") {
    return (
      <g>
        <path d="M19 16 L17 2 L31 11 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M45 16 L47 2 L33 11 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M20 13 L19.5 6 L25.5 11 Z" fill={p.earInner} />
        <path d="M44 13 L44.5 6 L38.5 11 Z" fill={p.earInner} />
        {/* little tufts at the ear tips */}
        <path d="M17 3 L15.5 0 M18.5 2.5 L18 0" stroke={p.dark} strokeWidth="1" strokeLinecap="round" />
        <path d="M47 3 L48.5 0 M45.5 2.5 L46 0" stroke={p.dark} strokeWidth="1" strokeLinecap="round" />
      </g>
    );
  }
  if (species === "owl") {
    return (
      <g>
        <path d="M19 14 L15 2 L27 10 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M45 14 L49 2 L37 10 Z" fill={p.body} stroke={p.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M20 11 L18 5 L23 9 Z" fill={p.earInner} opacity="0.85" />
        <path d="M44 11 L46 5 L41 9 Z" fill={p.earInner} opacity="0.85" />
        {/* feather barbs on the ear tufts */}
        <g stroke={p.dark} strokeWidth="0.9" strokeLinecap="round" opacity="0.65" fill="none">
          <path d="M18 8 L20 11 M19.5 5.5 L21.5 9" />
          <path d="M46 8 L44 11 M44.5 5.5 L42.5 9" />
        </g>
      </g>
    );
  }
  return null; // penguin: no visible ears
}

/* dx/dy shift the whole face inside the head (3/4 view, looking
   up/down); gazeDy shifts just the eyes (pupils looking up/down);
   expression varies the mouth (smile / open / grin). All seeded
   per figure via poseParams — same day, same faces. */
/* `simple` (wide zoom): the face keeps its eyes, nose/beak and
   mouth, but the sub-pixel specks — blush halo, forehead dots,
   whisker dots — are dropped so they can't smear into noise. */
function Face({
  species,
  blinkStyle,
  dx = 0,
  dy = 0,
  gazeDy = 0,
  expression = "smile",
  simple = false,
}: {
  species: SpeciesId;
  blinkStyle?: React.CSSProperties;
  dx?: number;
  dy?: number;
  gazeDy?: number;
  expression?: OttoExpression;
  simple?: boolean;
}) {
  const p = BODY[species];
  /* `eyes` holds ONLY the blinkable eye shapes — the owl's brows
     and forehead dots live outside the blink wrapper below, so a
     blink squashes the eyes, never the brows. */
  const eyes =
    species === "owl" ? (
      <g>
        {/* big ringed owl eyes — larger, with a second highlight */}
        <circle cx="25" cy="24" r="7" fill={p.earInner} opacity="0.9" />
        <circle cx="39" cy="24" r="7" fill={p.earInner} opacity="0.9" />
        <circle cx="25" cy="24" r="6" fill="#FFFFFF" />
        <circle cx="39" cy="24" r="6" fill="#FFFFFF" />
        <circle cx="25" cy="24" r="3.3" fill="#1F2937" />
        <circle cx="39" cy="24" r="3.3" fill="#1F2937" />
        <circle cx="26.2" cy="22.8" r="1.2" fill="#FFFFFF" />
        <circle cx="40.2" cy="22.8" r="1.2" fill="#FFFFFF" />
        <circle cx="23.8" cy="25.2" r="0.6" fill="#FFFFFF" opacity="0.7" />
        <circle cx="37.8" cy="25.2" r="0.6" fill="#FFFFFF" opacity="0.7" />
      </g>
    ) : species === "penguin" ? (
      <g>
        {/* white eye patches on the dark head */}
        <ellipse cx="25.5" cy="23.5" rx="5" ry="5.6" fill="#FFFFFF" />
        <ellipse cx="38.5" cy="23.5" rx="5" ry="5.6" fill="#FFFFFF" />
        <circle cx="25.5" cy="24" r="2.9" fill="#1F2937" />
        <circle cx="38.5" cy="24" r="2.9" fill="#1F2937" />
        <circle cx="26.4" cy="23" r="1.1" fill="#FFFFFF" />
        <circle cx="39.4" cy="23" r="1.1" fill="#FFFFFF" />
      </g>
    ) : (
      <g>
        {/* bigger eyes with a double highlight */}
        <circle cx="26" cy="24" r="3" fill="#1F2937" />
        <circle cx="38" cy="24" r="3" fill="#1F2937" />
        <circle cx="27" cy="23" r="1.1" fill="#FFFFFF" />
        <circle cx="39" cy="23" r="1.1" fill="#FFFFFF" />
        <circle cx="25" cy="25" r="0.55" fill="#FFFFFF" opacity="0.7" />
        <circle cx="37" cy="25" r="0.55" fill="#FFFFFF" opacity="0.7" />
        {/* soft upper lids, so the eyes sit in the face */}
        <path d="M22.8 21.4 Q26 19.4 29.2 21.4" fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
        <path d="M34.8 21.4 Q38 19.4 41.2 21.4" fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
      </g>
    );
  return (
    <g transform={dx !== 0 || dy !== 0 ? `translate(${dx} ${dy})` : undefined}>
      {/* fox cheek fur: cream tufts at the sides of the face */}
      {species === "fox" && (
        <g fill={p.muzzle}>
          <path d="M18 27 L22 24 L21 30 L24 31 L19 34 Z" />
          <path d="M46 27 L42 24 L43 30 L40 31 L45 34 Z" />
        </g>
      )}
      {/* cheek fur tufts on the other furry faces */}
      {(species === "bear" || species === "cat" || species === "rabbit") && (
        <g fill={p.light} opacity="0.9">
          <path d="M18.5 27.5 L21.5 25 L21 29.5 L23.5 30.5 L19.5 33.5 Z" />
          <path d="M45.5 27.5 L42.5 25 L43 29.5 L40.5 30.5 L44.5 33.5 Z" />
        </g>
      )}
      {/* cat forehead stripes */}
      {species === "cat" && (
        <g stroke={p.dark} strokeWidth="1.5" strokeLinecap="round" opacity="0.85">
          <line x1="28" y1="14" x2="28" y2="18.5" />
          <line x1="32" y1="13" x2="32" y2="18" />
          <line x1="36" y1="14" x2="36" y2="18.5" />
        </g>
      )}
      {/* soft blush on the furry faces */}
      {(species === "fox" || species === "bear" || species === "rabbit" || species === "cat") && (
        <g>
          {/* larger, fainter halo behind each blush spot */}
          {!simple && (
            <g fill="#F2A7B8" opacity="0.18">
              <ellipse cx="20.5" cy="30.5" rx="4.6" ry="3.1" />
              <ellipse cx="43.5" cy="30.5" rx="4.6" ry="3.1" />
            </g>
          )}
          <g fill="#F2A7B8" opacity="0.45">
            <ellipse cx="20.5" cy="30.5" rx="3" ry="2" />
            <ellipse cx="43.5" cy="30.5" rx="3" ry="2" />
          </g>
        </g>
      )}
      {/* eyebrows on the furry faces (the owl's brows live below) */}
      {(species === "fox" || species === "bear" || species === "rabbit" || species === "cat") && (
        <g fill="none" stroke={p.dark} strokeWidth="1.4" strokeLinecap="round" opacity="0.9">
          <path d="M22.5 19.5 Q26 17.6 29.5 19.5" />
          <path d="M34.5 19.5 Q38 17.6 41.5 19.5" />
        </g>
      )}
      {/* the blink: eyes squash shut briefly every few seconds
          (staggered per figure via blinkStyle); without a style
          the eyes render static, as before. The gaze shift sits
          OUTSIDE the blink wrapper — the blink's CSS animation
          would override a transform on the same element. */}
      <g transform={gazeDy !== 0 ? `translate(0 ${gazeDy})` : undefined}>
        {blinkStyle ? (
          <g className="otto-amb-blink" style={blinkStyle}>
            {eyes}
          </g>
        ) : (
          eyes
        )}
      </g>
      {/* owl brows + forehead feather dots (not part of the blink) */}
      {species === "owl" && (
        <g>
          <path d="M19 15 Q25 12.5 31 15" fill="none" stroke={p.dark} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M33 15 Q39 12.5 45 15" fill="none" stroke={p.dark} strokeWidth="1.4" strokeLinecap="round" />
          {!simple && (
            <g>
              <circle cx="32" cy="18" r="0.8" fill={p.dark} opacity="0.6" />
              <circle cx="28" cy="19.5" r="0.7" fill={p.dark} opacity="0.5" />
              <circle cx="36" cy="19.5" r="0.7" fill={p.dark} opacity="0.5" />
            </g>
          )}
        </g>
      )}
      {species === "penguin" ? (
        <g>
          <path d="M26 28.5 L38 28.5 L32 35 Z" fill="#F39C12" />
          <path d="M28.5 29.5 L32 29.5 L32 33 Z" fill="#F8C471" />
          {expression === "open" ? (
            <g>
              <ellipse cx="32" cy="37.6" rx="2.8" ry="1.9" fill="#5B2333" />
              <ellipse cx="32" cy="38.3" rx="1.5" ry="0.8" fill="#E87A8A" />
            </g>
          ) : expression === "grin" ? (
            <path d="M27 36.5 Q32 39.5 37 36.5" fill="none" stroke="#1B222C" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
          ) : (
            <path d="M28.5 36.5 Q32 38.5 35.5 36.5" fill="none" stroke="#1B222C" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
          )}
        </g>
      ) : species === "owl" ? (
        <g>
          <path d="M28.5 30 L35.5 30 L32 35 Z" fill="#F39C12" />
          <path d="M30 31 L32 31 L32 34 Z" fill="#F8C471" />
          {expression === "open" ? (
            <g>
              <ellipse cx="32" cy="37.6" rx="2.8" ry="1.9" fill="#5B2333" />
              <ellipse cx="32" cy="38.3" rx="1.5" ry="0.8" fill="#E87A8A" />
            </g>
          ) : expression === "grin" ? (
            <path d="M27 36.5 Q32 39.5 37 36.5" fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round" />
          ) : (
            <path d="M28.5 36.5 Q32 38.5 35.5 36.5" fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round" />
          )}
        </g>
      ) : (
        <g>
          <ellipse cx="32" cy="31" rx="6" ry="4" fill={p.muzzle} />
          <ellipse cx="32" cy="29.5" rx="2.2" ry="1.7" fill="#1F2937" />
          <circle cx="31.3" cy="29" r="0.6" fill="#FFFFFF" opacity="0.8" />
          {/* the mouth, by expression: smile / open / toothy grin */}
          {expression === "open" ? (
            <g>
              <ellipse cx="32" cy="34.2" rx="3.4" ry="2.7" fill="#5B2333" />
              <ellipse cx="32" cy="35.4" rx="1.9" ry="1.1" fill="#E87A8A" />
            </g>
          ) : expression === "grin" ? (
            <g fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round">
              <path d="M32 31.2 L32 32.4 M32 32.4 Q28.5 36.5 26 34.5 M32 32.4 Q35.5 36.5 38 34.5" />
              {!simple && <path d="M30.5 33.8 L30.5 35.2 M33.5 33.8 L33.5 35.2" strokeWidth="0.7" opacity="0.8" />}
            </g>
          ) : (
            <path d="M32 31.2 L32 32.6 M32 32.6 Q29.5 35 27.5 33.6 M32 32.6 Q34.5 35 36.5 33.6" fill="none" stroke={p.dark} strokeWidth="1.2" strokeLinecap="round" />
          )}
          {/* rabbit buck tooth (not with an open mouth) */}
          {species === "rabbit" && expression !== "open" && (
            <rect x="30.6" y="33.4" width="2.8" height="2.6" rx="0.8" fill="#FFFFFF" stroke={p.dark} strokeWidth="0.5" />
          )}
        </g>
      )}
      {species === "cat" && (
        <g>
          {/* curved whiskers, longer and bolder than before */}
          <g stroke="#5B4632" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.85">
            <path d="M18 28 Q13 26 8 25" />
            <path d="M18 31 Q12.5 30.5 7.5 31" />
            <path d="M18 34 Q13 35.5 9 37.5" />
            <path d="M46 28 Q51 26 56 25" />
            <path d="M46 31 Q51.5 30.5 56.5 31" />
            <path d="M46 34 Q51 35.5 55 37.5" />
          </g>
          {/* whisker follicle dots on the muzzle */}
          {!simple && (
            <g fill={p.dark} opacity="0.55">
              <circle cx="19" cy="28.5" r="0.7" />
              <circle cx="19" cy="31" r="0.7" />
              <circle cx="19" cy="33.5" r="0.7" />
              <circle cx="45" cy="28.5" r="0.7" />
              <circle cx="45" cy="31" r="0.7" />
              <circle cx="45" cy="33.5" r="0.7" />
            </g>
          )}
        </g>
      )}
    </g>
  );
}

function Hat({ fig }: { fig: OttoFigure }) {
  const hat = colourByName(fig.hatColour);
  if (fig.hatType === "cap") {
    return (
      <g>
        <path d="M17 16 A15 14 0 0 1 47 16 Z" fill={hat.hex} stroke={hat.dark} strokeWidth="1.2" strokeOpacity="0.8" strokeLinejoin="round" />
        {/* dome highlight + panel seams + top button */}
        <path d="M21 12 A12 11 0 0 1 32 5.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        <path d="M32 2 L32 15 M24 5 L20 15 M40 5 L44 15" stroke={hat.dark} strokeWidth="0.8" opacity="0.55" />
        <circle cx="32" cy="2.5" r="1.8" fill={hat.dark} />
        <path d="M17 16 A15 14 0 0 1 47 16 L47 17.5 L17 17.5 Z" fill={hat.dark} opacity="0.55" />
        {/* curved brim with a stitch line */}
        <path d="M44 14 L58 15.5 Q59 19.5 55 20 L44 18.5 Z" fill={hat.dark} />
        <path d="M46 16.5 L56 17.5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.35" strokeLinecap="round" />
      </g>
    );
  }
  if (fig.hatType === "beanie") {
    return (
      <g>
        <circle cx="32" cy="3.5" r="4.2" fill="#FFFFFF" stroke="#C9CDD1" strokeWidth="0.8" opacity="0.95" />
        <circle cx="30.8" cy="2.2" r="1.4" fill="#FFFFFF" />
        <path d="M17 17 A15 15 0 0 1 47 17 L47 19 L17 19 Z" fill={hat.hex} stroke={hat.dark} strokeWidth="1.2" strokeOpacity="0.8" strokeLinejoin="round" />
        {/* knitted ribs on the dome */}
        <g stroke={hat.dark} strokeWidth="1" opacity="0.5">
          <line x1="22" y1="16" x2="22" y2="9" />
          <line x1="27" y1="16" x2="27" y2="6" />
          <line x1="32" y1="16" x2="32" y2="5" />
          <line x1="37" y1="16" x2="37" y2="6" />
          <line x1="42" y1="16" x2="42" y2="9" />
        </g>
        <path d="M21 11 A12 12 0 0 1 32 5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <rect x="17" y="16" width="30" height="5.5" rx="2.5" fill={hat.dark} />
        <g stroke="#FFFFFF" strokeWidth="0.7" opacity="0.3">
          <line x1="21" y1="17" x2="21" y2="20.5" />
          <line x1="26" y1="17" x2="26" y2="20.5" />
          <line x1="31" y1="17" x2="31" y2="20.5" />
          <line x1="36" y1="17" x2="36" y2="20.5" />
          <line x1="41" y1="17" x2="41" y2="20.5" />
        </g>
      </g>
    );
  }
  if (fig.hatType === "tophat") {
    return (
      <g>
        <rect x="22" y="1" width="20" height="15" rx="2" fill={hat.hex} stroke={hat.dark} strokeWidth="1.4" strokeOpacity="0.85" />
        {/* crown sheen + band with a little buckle */}
        <rect x="24" y="2.5" width="4" height="12" rx="2" fill="#FFFFFF" opacity="0.28" />
        <rect x="22" y="12" width="20" height="4" fill={hat.dark} />
        <rect x="30" y="12.8" width="4" height="2.4" rx="0.6" fill="#E8B93C" />
        <rect x="15" y="15" width="34" height="4.5" rx="2.2" fill={hat.dark} />
        <rect x="16.5" y="15.6" width="31" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.22" />
      </g>
    );
  }
  // sun hat
  return (
    <g>
      <path d="M22 15 A10 10 0 0 1 42 15 Z" fill={hat.hex} stroke={hat.dark} strokeWidth="1.4" strokeOpacity="0.85" />
      <path d="M25 11 A8 8 0 0 1 32 6" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      {/* band around the crown */}
      <path d="M23.5 12.5 A9 9 0 0 1 40.5 12.5 L40.5 15 L23.5 15 Z" fill={hat.dark} opacity="0.85" />
      <ellipse cx="32" cy="15.5" rx="19.5" ry="4.8" fill={hat.hex} />
      <path d="M14 14.5 A19.5 4.8 0 0 1 50 14.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" />
      <ellipse cx="32" cy="15.5" rx="19.5" ry="4.8" fill="none" stroke={hat.dark} strokeWidth="1.4" strokeOpacity="0.85" />
    </g>
  );
}

function Scarf({ fig }: { fig: OttoFigure }) {
  const scarf = colourByName(fig.scarfColour);
  return (
    <g>
      {/* wrapped band with a soft top highlight and fold lines */}
      <rect x="15" y="37" width="34" height="9" rx="4.5" fill={scarf.hex} stroke={scarf.dark} strokeWidth="1.2" strokeOpacity="0.8" />
      <rect x="17" y="37.8" width="30" height="2" rx="1" fill="#FFFFFF" opacity="0.28" />
      <rect x="15" y="43.5" width="34" height="2.5" rx="1.2" fill={scarf.dark} opacity="0.45" />
      {fig.scarfPattern === "striped" && (
        <g fill={scarf.dark}>
          <rect x="19.5" y="37.5" width="4" height="8" />
          <rect x="27.5" y="37.5" width="4" height="8" />
          <rect x="35.5" y="37.5" width="4" height="8" />
        </g>
      )}
      {fig.scarfPattern === "dotted" && (
        <g fill="#FFFFFF" opacity="0.95">
          <circle cx="21" cy="40.5" r="2" />
          <circle cx="28" cy="40.5" r="2" />
          <circle cx="35" cy="40.5" r="2" />
          <circle cx="42" cy="40.5" r="2" />
          <circle cx="24.5" cy="44" r="1.7" opacity="0.8" />
          <circle cx="31.5" cy="44" r="1.7" opacity="0.8" />
          <circle cx="38.5" cy="44" r="1.7" opacity="0.8" />
        </g>
      )}
      <g stroke={scarf.dark} strokeWidth="0.7" opacity="0.4">
        <line x1="25" y1="38.5" x2="25" y2="44.5" />
        <line x1="33" y1="38.5" x2="33" y2="44.5" />
      </g>
      {/* two more wavy fold lines on the wrapped band */}
      <g stroke={scarf.dark} strokeWidth="0.7" opacity="0.4" fill="none">
        <path d="M27 38.5 Q26.4 41.5 27.2 44.5" />
        <path d="M39 38.5 Q39.6 41.5 38.8 44.5" />
      </g>
      {/* soft darker shade strip along the bottom edge of the band */}
      <rect x="17" y="44.2" width="30" height="1.8" rx="0.9" fill={scarf.dark} opacity="0.25" />
      {/* hanging tail with fringe */}
      <rect x="39" y="45" width="8" height="15" rx="3" fill={scarf.hex} stroke={scarf.dark} strokeWidth="1.2" strokeOpacity="0.8" />
      <rect x="40" y="46" width="2" height="12" rx="1" fill="#FFFFFF" opacity="0.22" />
      {fig.scarfPattern === "striped" && (
        <g fill={scarf.dark}>
          <rect x="39" y="51" width="8" height="2.8" />
          <rect x="39" y="56" width="8" height="2.8" />
        </g>
      )}
      {fig.scarfPattern === "dotted" && (
        <g fill="#FFFFFF" opacity="0.95">
          <circle cx="43" cy="51" r="1.8" />
          <circle cx="43" cy="57" r="1.8" />
        </g>
      )}
      <g stroke={scarf.dark} strokeWidth="1" strokeLinecap="round">
        <line x1="40.5" y1="59.5" x2="40.5" y2="62.5" />
        <line x1="43" y1="59.5" x2="43" y2="62.5" />
        <line x1="45.5" y1="59.5" x2="45.5" y2="62.5" />
      </g>
    </g>
  );
}

function CarriedItem({ fig }: { fig: OttoFigure }) {
  if (fig.item === "book") {
    return (
      <g transform="translate(46 50)">
        <rect x="0" y="0" width="12" height="17" rx="1.5" fill="#C0392B" stroke="#922B21" strokeWidth="1.4" strokeOpacity="0.85" />
        <rect x="0" y="0" width="3" height="17" rx="1.5" fill="#922B21" />
        <rect x="2.5" y="2" width="7" height="13" fill="#FDF6E3" />
        <line x1="4" y1="6" x2="8" y2="6" stroke="#9A9A9A" strokeWidth="1" />
        <line x1="4" y1="9" x2="8" y2="9" stroke="#9A9A9A" strokeWidth="1" />
        <line x1="4" y1="12" x2="8" y2="12" stroke="#9A9A9A" strokeWidth="1" />
        {/* bookmark ribbon peeking out the bottom */}
        <path d="M8.5 13 L10.5 13 L10.5 18.5 L9.5 17.3 L8.5 18.5 Z" fill="#E8B93C" />
        <rect x="0.8" y="1" width="1.6" height="15" rx="0.8" fill="#FFFFFF" opacity="0.25" />
      </g>
    );
  }
  if (fig.item === "umbrella") {
    return (
      <g transform="translate(50 42)">
        <path d="M-11 8 A11 11 0 0 1 11 8 Z" fill="#E74C3C" stroke="#C0392B" strokeWidth="1.4" strokeOpacity="0.85" />
        {/* alternating canopy panels */}
        <path d="M-11 8 A11 11 0 0 1 -3.7 8 L0 0 Z" fill="#C0392B" opacity="0.7" />
        <path d="M3.7 8 A11 11 0 0 1 11 8 L0 0 Z" fill="#C0392B" opacity="0.7" />
        <path d="M-7 3.5 A8 8 0 0 1 -2 0.8" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
        <line x1="0" y1="-2.5" x2="0" y2="0" stroke="#7A5C3E" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="0" y1="8" x2="0" y2="24" stroke="#7A5C3E" strokeWidth="2" />
        <path d="M0 24 C 0 27.5, 4.5 27.5, 4.5 24" fill="none" stroke="#7A5C3E" strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  }
  if (fig.item === "balloon") {
    return (
      <g transform="translate(54 40)">
        <ellipse cx="0" cy="0" rx="8" ry="9" fill="#E91E63" stroke="#AD1457" strokeWidth="1.4" strokeOpacity="0.85" />
        <ellipse cx="-2.5" cy="-3" rx="2.6" ry="3.4" fill="#FFFFFF" opacity="0.5" transform="rotate(-18 -2.5 -3)" />
        <path d="M-1.5 8.5 L1.5 8.5 L0 11.5 Z" fill="#AD1457" />
        <path d="M0 11.5 C 2 16, -2 20, 0 27" fill="none" stroke="#666666" strokeWidth="1.2" />
      </g>
    );
  }
  // fish
  return (
    <g transform="translate(52 54)">
      <ellipse cx="0" cy="0" rx="10" ry="5.5" fill="#5DADE2" stroke="#2E86C1" strokeWidth="1.4" strokeOpacity="0.85" />
      <path d="M-7 -3.5 A9 5 0 0 1 6 -3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.5" strokeLinecap="round" />
      <path d="M9 0 L16 -5 L16 5 Z" fill="#2E86C1" />
      <path d="M11 0 L15 -3.5 M11 0 L15 3.5" stroke="#1A5276" strokeWidth="0.8" />
      <circle cx="-5" cy="-1" r="1.3" fill="#1F2937" />
      <circle cx="-4.6" cy="-1.4" r="0.45" fill="#FFFFFF" />
      <path d="M-2 -4 C -4 -1, -4 1, -2 4" fill="none" stroke="#2E86C1" strokeWidth="1" />
      {/* scale arcs + top fin */}
      <path d="M2 -2.5 A2.5 2.5 0 0 1 2 2.5 M5 -2.5 A2.5 2.5 0 0 1 5 2.5" fill="none" stroke="#2E86C1" strokeWidth="0.8" opacity="0.8" />
      <path d="M-1 -5 Q1 -8.5 3.5 -5 Z" fill="#2E86C1" />
    </g>
  );
}

/* Memoized: figure props never change mid-game, so panning/zooming
   (which re-renders the parent on every frame) skips all 300 SVGs.
   `idSuffix` keeps the gradient ids unique when the same figure is
   rendered twice on one page (in the scene AND as a portrait). */
/* `simple` (wide zoom, view.k < 0.75): the figure keeps its
   silhouette and every clue feature (species shape, scarf, hat,
   top colour, carried item), but the fine detail that would
   anti-alias into mush at small sizes — buttons, pocket, fabric
   folds, fur strokes, toe lines — is dropped, and the outlines
   get thicker still, so each animal reads as a distinct shape
   even at the widest view. */
const AnimalFigure = memo(function AnimalFigure({ fig, size = 64, idSuffix = "", motionSeed, simple = false }: { fig: OttoFigure; size?: number; idSuffix?: string; motionSeed?: string; simple?: boolean }) {
  const p = BODY[fig.species];
  // outline multiplier: crisp ink lines at normal zoom, heavier
  // still when the figure is drawn small (wide zoom)
  const ow = simple ? 1.4 : 1;
  const top = colourByName(fig.topColour);
  const feet = fig.species === "penguin" ? "#F39C12" : p.dark;
  const uid = `${fig.id}${idSuffix}`; // unique gradient ids per figure (300 inline SVGs share one document)
  /* ambient motion, only when the scene passes its dateKey as
     motionSeed — portraits and UI copies stay static. Timings are
     seeded per figure, so the same day always moves the same way. */
  const motion = motionSeed ? motionParams(motionSeed, fig.id) : null;
  const bobStyle = motion ? animStyle(motion.bobDur, motion.bobDelay) : undefined;
  const blinkStyle = motion ? animStyle(motion.blinkDur, motion.blinkDelay) : undefined;
  const twitchStyle = motion ? animStyle(motion.twitchDur, motion.twitchDelay) : undefined;
  const twitchStyle2 = motion ? animStyle(motion.twitchDur, motion.twitchDelay2) : undefined;
  /* v46: per-species body shape + per-figure pose, both seeded from
     the day + figure id (portraits use a fixed seed, so the same
     figure always shows the same pose). A pose is pure rendering
     inside this SVG box: the figure's scene x/y and its tap target
     (the button around this SVG) never move. */
  const sh = SHAPE[fig.species];
  const { pose, expression, turnDir } = poseParams(motionSeed ?? "otto:portrait", fig.id);
  // geometry derived from the species' body shape
  const bodyRx = sh.bodyRx;
  const bodyRy = sh.bodyRy;
  const topX = 32 - bodyRx + 1;
  const topW = 2 * bodyRx - 2;
  const armLx = 32 - (bodyRx - 1.5);
  const armRx = 32 + (bodyRx - 1.5);
  const wingLx = 32 - (bodyRx - 1);
  const wingRx = 32 + (bodyRx - 1);
  const poolCy = 58 + bodyRy - 2.5; // watercolour pooling at the body's bottom edge
  // head transform: turn = 3/4 view (shift + tilt toward turnDir);
  // up/down = a small head tilt. Applied to ears + head + hat, all
  // on WRAPPER groups — the twitch/blink CSS animations would
  // override a transform on the same element.
  const headTransform =
    pose === "turn"
      ? `translate(${3 * turnDir} 0) rotate(${5 * turnDir} 32 40)`
      : pose === "up"
        ? "rotate(-6 32 40)"
        : pose === "down"
          ? "rotate(6 32 40)"
          : undefined;
  // face offsets inside the head, by pose
  const faceDx = pose === "turn" ? 2 * turnDir : 0;
  const faceDy = pose === "up" ? -1.5 : pose === "down" ? 1.5 : 0;
  const gazeDy = pose === "up" ? -1.6 : pose === "down" ? 1.6 : 0;
  // body transform: sitting squashes the body toward the feet
  // (fixed point y=80, so the feet stay planted); walking leans
  // the body slightly forward
  const bodyTransform =
    pose === "sit" ? "translate(0 11.2) scale(1 0.86)" : pose === "walk" ? "rotate(2.5 32 80)" : undefined;
  // walking feet: left foot steps forward, right foot trails back
  const footLTransform = pose === "walk" ? "translate(4 -2.5)" : undefined;
  const footRTransform = pose === "walk" ? "translate(-4 0.5)" : undefined;
  // arms: waving raises the LEFT arm (the carried item hangs on the
  // right); walking swings the arms opposite to the feet
  const armLTransform =
    pose === "wave" ? `rotate(135 ${armLx} 50)` : pose === "walk" ? `rotate(-14 ${armLx} 50)` : undefined;
  const armRTransform = pose === "walk" ? `rotate(14 ${armRx} 50)` : undefined;
  return (
    <svg
      viewBox="0 0 64 84"
      width={size}
      height={(size * 84) / 64}
      aria-hidden="true"
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        <radialGradient id={`otto-head-${uid}`} cx="38%" cy="28%" r="85%">
          <stop offset="0%" stopColor={p.light} />
          <stop offset="35%" stopColor={p.light} />
          <stop offset="65%" stopColor={p.body} />
          <stop offset="100%" stopColor={p.dark} />
        </radialGradient>
        <linearGradient id={`otto-body-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.light} />
          <stop offset="30%" stopColor={p.body} />
          <stop offset="70%" stopColor={p.body} />
          <stop offset="100%" stopColor={p.dark} />
        </linearGradient>
        <radialGradient id={`otto-belly-${uid}`} cx="50%" cy="32%" r="80%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor={p.belly} />
        </radialGradient>
        {/* soft watercolour wash: a pale patch that fades out */}
        <radialGradient id={`otto-wash-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        {/* soft painted ground shadow: dark centre fading to nothing.
            Same stops as the decor shadow, so figures and props share
            one light (top-left) and one softness. Deep enough to
            plant the figure on the ground instead of floating. */}
        <radialGradient id={`otto-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0B2233" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#0B2233" stopOpacity="0.17" />
          <stop offset="100%" stopColor="#0B2233" stopOpacity="0" />
        </radialGradient>
        {/* outfit top: lighter on top, shading darker toward the hem */}
        <linearGradient id={`otto-top-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top.hex} />
          <stop offset="55%" stopColor={top.hex} />
          <stop offset="100%" stopColor={top.dark} />
        </linearGradient>
      </defs>
      {/* soft ground shadow (radial wash, dark centre fading out) —
          offset down-right: the light comes from the top-left */}
      <ellipse cx="34.5" cy="81.5" rx="21" ry="3.8" fill={`url(#otto-shadow-${uid})`} />
      {/* the bob: the whole figure (never the shadow, never the
          figure's x/y) drifts up/down 2.5 units in place, so the
          tap target — the button around this SVG — never moves */}
      <g className={motion ? "otto-amb-bob" : undefined} style={bobStyle}>
      {/* tails (behind the body) */}
      {fig.species === "fox" && (
        <g className={motion ? "otto-amb-twitch" : undefined} style={twitchStyle2}>
          {/* big bushy tail with a scalloped fluffy edge + cream tip */}
          <path d="M17 69 C 5 70, -1 58, 4 47 C 6 43, 10 41, 13 43 C 16 45, 18 48, 18 52 C 19 57, 19 63, 17 69 Z" fill={p.body} stroke={p.dark} strokeWidth={1.2 * ow} />
          <path d="M4 47 C 6 43, 10 41, 13 43 C 15 45, 15 48, 14 51 C 11 54, 7 54, 5 52 C 3 50, 3 49, 4 47 Z" fill={p.belly} />
          <path d="M6 58 C 4 55, 4 51, 6 48 M10 62 C 8 59, 8 55, 10 52" fill="none" stroke={p.dark} strokeWidth="0.8" opacity="0.5" />
          {/* fur ticks along the tail's outer edge */}
          <g stroke={p.dark} strokeWidth="0.9" strokeLinecap="round" opacity="0.55">
            <line x1="1.5" y1="53" x2="4.5" y2="52" />
            <line x1="2" y1="58" x2="5" y2="57.5" />
            <line x1="5" y1="64" x2="7.5" y2="62.5" />
          </g>
        </g>
      )}
      {fig.species === "cat" && (
        <g className={motion ? "otto-amb-twitch" : undefined} style={twitchStyle2}>
          {/* tail curled up at the tip, with a dark curled end */}
          <path d="M15 70 C 5 68, 3 56, 10 50 C 14 47, 19 48, 19 52 C 19 55.5, 15 56.5, 14 54" fill="none" stroke={p.body} strokeWidth="5" strokeLinecap="round" />
          <path d="M17 47 C 19 48.5, 19.5 51, 19 53 C 18.5 55.5, 15 56.5, 14 54" fill="none" stroke={p.dark} strokeWidth="5" strokeLinecap="round" opacity="0.6" />
        </g>
      )}
      {fig.species === "rabbit" && (
        <circle cx="48" cy="68" r="5.5" fill="#FFFFFF" stroke={p.dark} strokeWidth="0.6" opacity="0.95" />
      )}
      {/* feet with toe lines, a sole line and a toe-cap highlight.
          Each foot is its own group so the walking pose can step
          one foot forward without moving the other. */}
      <g transform={footLTransform}>
        <ellipse cx="24" cy="80" rx="6" ry="3.5" fill={feet} stroke={p.dark} strokeWidth={0.9 * ow} strokeOpacity="0.7" />
        <path d="M20 78.5 Q24 76.5 28 78.5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" strokeLinecap="round" />
        <path d="M18.5 82 Q24 84.5 29.5 82" fill="none" stroke={p.dark} strokeWidth="1.3" opacity="0.55" strokeLinecap="round" />
        {!simple && (
          <g stroke={p.dark} strokeWidth="0.8" opacity="0.6">
            <line x1="22" y1="77.5" x2="22" y2="80.5" />
            <line x1="26" y1="77.5" x2="26" y2="80.5" />
          </g>
        )}
      </g>
      <g transform={footRTransform}>
        <ellipse cx="40" cy="80" rx="6" ry="3.5" fill={feet} stroke={p.dark} strokeWidth={0.9 * ow} strokeOpacity="0.7" />
        <path d="M36 78.5 Q40 76.5 44 78.5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" strokeLinecap="round" />
        <path d="M34.5 82 Q40 84.5 45.5 82" fill="none" stroke={p.dark} strokeWidth="1.3" opacity="0.55" strokeLinecap="round" />
        {!simple && (
          <g stroke={p.dark} strokeWidth="0.8" opacity="0.6">
            <line x1="38" y1="77.5" x2="38" y2="80.5" />
            <line x1="42" y1="77.5" x2="42" y2="80.5" />
          </g>
        )}
      </g>
      {/* ears sit behind the head — they twitch occasionally.
          The head-turn transform wraps the twitch group (never on
          the same element: the twitch CSS animation would win). */}
      <g transform={headTransform}>
        <g className={motion ? "otto-amb-twitch" : undefined} style={twitchStyle}>
          <Ears species={fig.species} />
        </g>
      </g>
      {/* body group: sitting squashes it toward the feet, walking
          leans it — the head, scarf and hat stay out of it */}
      <g transform={bodyTransform}>
      {/* body + belly, shaded — per-species shape (slim fox, round
          bear, tall rabbit, wide owl). The outline is a firm ink
          line, not a faint wash, so the silhouette reads at once. */}
      <ellipse cx="32" cy="58" rx={bodyRx} ry={bodyRy} fill={`url(#otto-body-${uid})`} stroke={p.dark} strokeWidth={1.5 * ow} strokeOpacity="0.9" />
      <ellipse cx="32" cy="63" rx={bodyRx * 0.62} ry={bodyRy * 0.66} fill={`url(#otto-belly-${uid})`} />
      {/* soft shading at the bottom edge of the body */}
      <ellipse cx="32" cy={poolCy} rx="9" ry="2.2" fill={p.dark} opacity="0.1" />
      {/* owl belly feather scallops */}
      {fig.species === "owl" && (
        <g fill="none" stroke={p.dark} strokeWidth="1" opacity="0.65">
          <path d="M26 57 Q29 60 32 57 Q35 60 38 57" />
          <path d="M26 63 Q29 66 32 63 Q35 66 38 63" />
          <path d="M27 69 Q30 72 33 69 Q36 72 38 69" />
        </g>
      )}
      {/* wings / flippers with a highlight edge — penguin flippers
          are longer, hanging past the body */}
      {(fig.species === "owl" || fig.species === "penguin") && (
        <g>
          <ellipse cx={wingLx} cy="58" rx={fig.species === "penguin" ? 4.5 : 4} ry={fig.species === "penguin" ? 13.5 : 11} fill={p.dark} transform={`rotate(10 ${wingLx} 58)`} />
          <ellipse cx={wingRx} cy="58" rx={fig.species === "penguin" ? 4.5 : 4} ry={fig.species === "penguin" ? 13.5 : 11} fill={p.dark} transform={`rotate(-10 ${wingRx} 58)`} />
          <path d={`M${wingLx - 2} 50 Q${wingLx - 3} 58 ${wingLx - 1.5} 66`} fill="none" stroke={p.body} strokeWidth="1" opacity="0.7" />
          <path d={`M${wingRx + 2} 50 Q${wingRx + 3} 58 ${wingRx + 1.5} 66`} fill="none" stroke={p.body} strokeWidth="1" opacity="0.7" />
        </g>
      )}
      {/* the top (outfit) — shaded with a hem and a side highlight,
          sized to the species' body. Buttons, a pocket and a collar
          make it read as real clothing. */}
      <rect x={topX} y="44" width={topW} height="30" rx="9" fill={`url(#otto-top-${uid})`} stroke={top.dark} strokeWidth={1.4 * ow} strokeOpacity="0.85" />
      <rect x={topX + 2} y="45.5" width="3" height="26" rx="1.5" fill="#FFFFFF" opacity="0.18" />
      <rect x={topX} y="70" width={topW} height="4" rx="2" fill={top.dark} opacity="0.5" />
      {/* V collar band, then the neckline seam over it */}
      <path d="M24 44 L32 51 L40 44 L40 47.5 L32 54.5 L24 47.5 Z" fill={top.dark} opacity="0.5" />
      <path d="M26 44 L32 50 L38 44" fill="none" stroke={top.dark} strokeWidth="1.5" strokeLinecap="round" />
      {/* buttons down the front */}
      {!simple && (
        <g>
          <g fill={top.dark}>
            <circle cx="32" cy="56" r="1.4" />
            <circle cx="32" cy="62" r="1.4" />
            <circle cx="32" cy="68" r="1.4" />
          </g>
          <g fill="#FFFFFF" opacity="0.85">
            <circle cx="31.6" cy="55.6" r="0.5" />
            <circle cx="31.6" cy="61.6" r="0.5" />
            <circle cx="31.6" cy="67.6" r="0.5" />
          </g>
        </g>
      )}
      {/* chest pocket with a stitch line */}
      {!simple && (
        <g>
          <rect x={topX + 4} y="60" width="7.5" height="8" rx="1.5" fill={top.dark} opacity="0.45" />
          <line x1={topX + 4.5} y1="61" x2={topX + 11} y2="61" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.4" />
        </g>
      )}
      {!simple && (
        <g>
          <path d={`M${topX + 2} 47 Q${topX + 0.5} 59 ${topX + 2} 70 M${topX + topW - 2} 47 Q${topX + topW + 0.5} 59 ${topX + topW - 2} 70`} fill="none" stroke={top.dark} strokeWidth="0.8" opacity="0.5" />
          {/* wavy fabric folds down the front of the top */}
          <path d="M25 48 Q24.2 59 25.6 70 M39 48 Q39.8 59 38.4 70" fill="none" stroke={top.dark} strokeWidth="0.8" opacity="0.45" />
        </g>
      )}
      {/* arms with paws — each arm is its own group so the waving
          pose can raise the left arm and the walking pose can
          swing both arms */}
      <g transform={armLTransform}>
        <ellipse cx={armLx} cy="58" rx="4" ry="10" fill={p.body} stroke={p.dark} strokeWidth={1 * ow} strokeOpacity="0.75" transform={`rotate(10 ${armLx} 58)`} />
        <circle cx={armLx - 1.5} cy="67" r="3.4" fill={p.body} stroke={p.dark} strokeWidth={1 * ow} strokeOpacity="0.75" />
      </g>
      <g transform={armRTransform}>
        <ellipse cx={armRx} cy="58" rx="4" ry="10" fill={p.body} stroke={p.dark} strokeWidth={1 * ow} strokeOpacity="0.75" transform={`rotate(-10 ${armRx} 58)`} />
        <circle cx={armRx + 1.5} cy="67" r="3.4" fill={p.body} stroke={p.dark} strokeWidth={1 * ow} strokeOpacity="0.75" />
      </g>
      </g>
      {/* head + face, shaded — per-species head shape (wide owl,
          tall rabbit). The whole head turns with the pose. */}
      <g transform={headTransform}>
      <ellipse cx="32" cy="26" rx={sh.headRx} ry={sh.headRy} fill={`url(#otto-head-${uid})`} stroke={p.dark} strokeWidth={1.5 * ow} strokeOpacity="0.9" />
      {/* soft shading at the bottom edge of the head */}
      <ellipse cx="32" cy={26 + sh.headRy - 2} rx="11" ry="3" fill={p.dark} opacity="0.1" />
      <ellipse cx="26" cy="18" rx="6" ry="3.5" fill="#FFFFFF" opacity="0.14" transform="rotate(-18 26 18)" />
      {/* soft light wash at the top-left of the head */}
      <ellipse cx="25" cy="17" rx="7" ry="4.5" fill={`url(#otto-wash-${uid})`} transform="rotate(-18 25 17)" />
      {/* hand-painted fur: short ink strokes on the crown + cheeks */}
      {!simple && (fig.species === "fox" || fig.species === "bear" || fig.species === "cat" || fig.species === "rabbit") && (
        <g stroke={p.dark} strokeWidth="1.1" strokeLinecap="round" opacity="0.55">
          <line x1="26" y1="14" x2="25" y2="17.5" />
          <line x1="32" y1="12.5" x2="32" y2="16" />
          <line x1="38" y1="14" x2="39" y2="17.5" />
          <line x1="19.5" y1="29" x2="21.5" y2="31.5" />
          <line x1="44.5" y1="29" x2="42.5" y2="31.5" />
        </g>
      )}
      <Face species={fig.species} blinkStyle={blinkStyle} dx={faceDx} dy={faceDy} gazeDy={gazeDy} expression={expression} simple={simple} />
      </g>
      {/* scarf, then hat (the hat turns with the head), then the carried item */}
      <Scarf fig={fig} />
      <g transform={headTransform}>
        <Hat fig={fig} />
      </g>
      <CarriedItem fig={fig} />
      </g>
    </svg>
  );
});

/* ---------- background dressing ---------- */

function DecorShape({ item, theme }: { item: DecorItem; theme?: OttoTheme }) {
  // depth: nearer (lower) props are bigger + richer, farther (higher)
  // ones smaller + paler — the same perspective the figures use
  const s = 60 * item.scale * depthScaleAt(item.y);
  const depthOpacity = 0.95 * depthFadeAt(item.y);
  const uid = useId().replace(/:/g, "");
  const leaf = theme?.leaf ?? "#3E9B4F";
  const leafDark = theme?.leafDark ?? "#2B7038";
  const wall = theme?.wall ?? "#F2E3C6";
  const roof = theme?.roof ?? "#C25B4A";
  const water = theme?.water ?? "#7EC8E3";
  const waterDark = theme?.waterDark ?? "#5FA0B8";
  // shaded side faces (light comes from the top-left, so right-facing
  // sides are darker) — fixed tones that suit every theme's walls/roofs
  const wallSide = "#C9B48A";
  const roofSide = "#8A4436";
  /* ambient motion timings, seeded from the decor item's own kind +
     position (the placement is seeded per day, so the same day
     sways the same way and no two props move in sync) */
  const dm = mulberry32(seedFromString(`otto:decor:${item.kind}:${Math.round(item.x)}:${Math.round(item.y)}`));
  const swayStyle: React.CSSProperties = animStyle(5 + dm() * 3.5, -(dm() * 8.5)); // 5–8.5s sway
  const pulseStyle: React.CSSProperties = animStyle(3.5 + dm() * 2, -(dm() * 5.5)); // 3.5–5.5s pulse
  const smokeDelay = -(dm() * 4.2); // chimney puffs start mid-cycle
  /* per-item variety, from the same seeded stream (computed for every
     item so the stream stays stable): stall awning colour + goods,
     and the time the clock tower shows */
  const STALL_COLOURS = [
    { main: "#D64541", dark: "#A92E2A" },
    { main: "#3E7FB4", dark: "#2C5F87" },
    { main: "#4B9660", dark: "#376F48" },
    { main: "#D97E4A", dark: "#A85F33" },
    { main: "#8B6BAE", dark: "#684E8A" },
  ] as const;
  const stallCol = STALL_COLOURS[Math.floor(dm() * STALL_COLOURS.length)];
  const stallGoods = Math.floor(dm() * 4); // 0 fruit, 1 bread, 2 flowers, 3 toys
  const clockHour = 1 + Math.floor(dm() * 12);
  const clockMin = Math.floor(dm() * 12) * 5;
  // clock-tower hands (face centre 30,31): minute hand r=9.5, hour hand r=6.5
  const clockMinA = (clockMin * 6 * Math.PI) / 180;
  const clockHrA = (((clockHour % 12) * 30 + clockMin * 0.5) * Math.PI) / 180;
  const clockHands = {
    mx: 30 + 9.5 * Math.sin(clockMinA),
    my: 31 - 9.5 * Math.cos(clockMinA),
    hx: 30 + 6.5 * Math.sin(clockHrA),
    hy: 31 - 6.5 * Math.cos(clockHrA),
  };
  /* v46 fairground variety + motion, from the same seeded stream
     (drawn AFTER the values above, so nothing existing shifts):
     slow spin for the ferris wheel / carousel finial, a quick
     flutter for butterflies and bees, a third bob beat for the
     carousel horses, and seeded colours for kites, butterflies
     and balloon bunches */
  const spinStyle: React.CSSProperties = animStyle(30 + dm() * 14, -(dm() * 30)); // 30–44s per turn
  const flutterStyle: React.CSSProperties = animStyle(1.1 + dm() * 0.7, -(dm() * 1.8)); // 1.1–1.8s flutter
  const bobStyle: React.CSSProperties = animStyle(2.6 + dm() * 1.4, -(dm() * 4)); // 2.6–4s bob
  const KITE_COLOURS = [
    { main: "#D64541", dark: "#A92E2A" },
    { main: "#3E7FB4", dark: "#2C5F87" },
    { main: "#E8B93C", dark: "#B98F1F" },
    { main: "#8B6BAE", dark: "#684E8A" },
    { main: "#4B9660", dark: "#376F48" },
  ] as const;
  const kiteCol = KITE_COLOURS[Math.floor(dm() * KITE_COLOURS.length)];
  const BUTTERFLY_COLOURS = [
    { main: "#E87AA0", dark: "#B26380" },
    { main: "#8B6BAE", dark: "#684E8A" },
    { main: "#E8B93C", dark: "#B98F1F" },
    { main: "#3E7FB4", dark: "#2C5F87" },
    { main: "#E8722A", dark: "#A85F33" },
  ] as const;
  const butterflyCol = BUTTERFLY_COLOURS[Math.floor(dm() * BUTTERFLY_COLOURS.length)];
  const BALLOON_COLOURS = ["#D64541", "#3E7FB4", "#E8B93C", "#4B9660", "#8B6BAE", "#E87AA0"] as const;
  const balloonCols = [
    BALLOON_COLOURS[Math.floor(dm() * BALLOON_COLOURS.length)],
    BALLOON_COLOURS[Math.floor(dm() * BALLOON_COLOURS.length)],
    BALLOON_COLOURS[Math.floor(dm() * BALLOON_COLOURS.length)],
  ];
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: item.x - s / 2,
        top: item.y - s / 2,
        width: s,
        height: s,
        transform: item.flip ? "scaleX(-1)" : undefined,
        opacity: depthOpacity,
      }}
      aria-hidden="true"
    >
      {/* overflow visible: chimney smoke rises above the box */}
      <svg viewBox="0 0 60 60" width={s} height={s} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id={`otto-leaf-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={leaf} />
            <stop offset="100%" stopColor={leafDark} />
          </linearGradient>
          <linearGradient id={`otto-wood-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A9743F" />
            <stop offset="100%" stopColor="#7A4E24" />
          </linearGradient>
          <linearGradient id={`otto-wall-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={wall} />
            <stop offset="100%" stopColor="#D9C49A" />
          </linearGradient>
          <linearGradient id={`otto-water-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={water} />
            <stop offset="100%" stopColor={waterDark} />
          </linearGradient>
          <linearGradient id={`otto-stone-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C7CDD2" />
            <stop offset="100%" stopColor="#9AA5AD" />
          </linearGradient>
          <radialGradient id={`otto-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFE082" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#FFE082" stopOpacity="0" />
          </radialGradient>
          {/* soft ground shadow — same stops as the figure shadow, so
              props and figures share one light and one softness */}
          <radialGradient id={`otto-dshadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0B2233" stopOpacity="0.26" />
            <stop offset="60%" stopColor="#0B2233" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0B2233" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* soft ground shadow, offset down-right (light from top-left);
            skipped for hollows (pond, puddle — not
            objects) and for things in the air (seagulls, kites,
            butterflies, bees, falling leaves, balloons —
            nothing to cast a shadow on) */}
        {!(
          item.kind === "pond" ||
          item.kind === "puddle" ||
          item.kind === "seagull" ||
          item.kind === "kite" ||
          item.kind === "butterfly" ||
          item.kind === "bee" ||
          item.kind === "fallingleaf" ||
          item.kind === "balloon" ||
          item.kind === "junglepond" ||
          item.kind === "lagoonpool" ||
          item.kind === "swan"
        ) && (
          <ellipse cx="33" cy="55" rx="21" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
        )}
        {item.kind === "tree" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* wider cast shadow for the broad canopy (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="23" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="26.5" y="36" width="7" height="19" rx="2" fill={`url(#otto-wood-${uid})`} />
            <path d="M29 38 L29 53 M31.5 40 L31.5 52 M27.6 42 Q28.6 46 27.8 50" stroke="#6B4423" strokeWidth="1" opacity="0.6" fill="none" />
            {/* bark knot */}
            <ellipse cx="30" cy="47" rx="1.6" ry="2.4" fill="#5C3D1E" opacity="0.7" />
            <ellipse cx="30" cy="47" rx="0.8" ry="1.3" fill="#7A4E24" opacity="0.8" />
            {/* trunk: lit left edge, shaded right side */}
            <rect x="27" y="37" width="1.4" height="17" rx="0.7" fill="#C89B6A" opacity="0.55" />
            <rect x="31.5" y="37" width="1.6" height="17" rx="0.8" fill="#5C3D1E" opacity="0.55" />
            <circle cx="30" cy="25" r="17" fill={`url(#otto-leaf-${uid})`} />
            <circle cx="19" cy="33" r="11" fill={leafDark} />
            <circle cx="41" cy="33" r="11" fill={leaf} />
            <circle cx="30" cy="20" r="10" fill={leaf} opacity="0.8" />
            {/* darker underside: the canopy's shaded belly */}
            <ellipse cx="30" cy="36" rx="13" ry="6" fill={leafDark} opacity="0.45" />
            {/* layered foliage: intermediate tone + lighter top-left wash */}
            <circle cx="35" cy="27" r="9" fill={leafDark} opacity="0.7" />
            <circle cx="23" cy="17" r="6.5" fill={leaf} opacity="0.75" />
            {/* leaf strokes across the canopy */}
            <path d="M22 28 L30 24 M32 32 L40 28 M24 34 L32 31" stroke={leafDark} strokeWidth="1" opacity="0.4" strokeLinecap="round" />
            <circle cx="24" cy="16" r="4.5" fill="#7ED07E" opacity="0.8" />
            <circle cx="36" cy="14" r="3" fill="#8FD98F" opacity="0.7" />
            {/* third foliage tone: sunlit outer leaves */}
            <circle cx="17" cy="24" r="5" fill="#8FD98F" opacity="0.55" />
            <circle cx="43" cy="22" r="4.5" fill="#7ED07E" opacity="0.55" />
            <circle cx="30" cy="12" r="4" fill="#A5E0A5" opacity="0.6" />
            <path d="M18 20 Q22 17 26 19 M34 13 Q38 15 40 19 M20 30 Q24 27 28 29" stroke={leafDark} strokeWidth="0.9" opacity="0.35" fill="none" strokeLinecap="round" />
            {/* dappled light */}
            <circle cx="27" cy="24" r="3" fill="#FFFFFF" opacity="0.14" />
            <circle cx="35" cy="29" r="2.4" fill="#FFFFFF" opacity="0.12" />
            {/* a few apples */}
            <circle cx="22" cy="26" r="2" fill="#D64541" />
            <circle cx="38" cy="24" r="2" fill="#D64541" />
            <circle cx="31" cy="32" r="2" fill="#D64541" />
            <circle cx="21.3" cy="25.3" r="0.6" fill="#FFFFFF" opacity="0.8" />
            <circle cx="37.3" cy="23.3" r="0.6" fill="#FFFFFF" opacity="0.8" />
          </g>
        )}
        {item.kind === "sagradatower" && (
          <g>
            {/* Gaudi cathedral: stone base + four tapering spires of
                different heights, dotted with coloured mosaic */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="8" y="38" width="44" height="18" rx="2" fill={`url(#otto-stone-${uid})`} />
            {/* lit left edge + shaded right side of the base */}
            <rect x="8" y="38" width="3" height="18" rx="1.5" fill="#FFFFFF" opacity="0.25" />
            <rect x="47" y="38" width="5" height="18" rx="1.5" fill="#6B7280" opacity="0.45" />
            {/* stone courses + arched doorway + rose window */}
            <path d="M8 44 L52 44 M8 50 L52 50" stroke="#8A9199" strokeWidth="0.8" opacity="0.6" />
            <path d="M26 56 L26 46 Q30 41 34 46 L34 56 Z" fill="#37474F" />
            <path d="M26 56 L26 46 Q30 41 34 46 L34 56 Z" fill="none" stroke="#F2E3C6" strokeWidth="1" opacity="0.6" />
            <circle cx="15" cy="43" r="3.4" fill="#7EC8E3" stroke="#5A8CA3" strokeWidth="0.8" />
            <circle cx="15" cy="43" r="1.2" fill="#FFE082" />
            <circle cx="45" cy="43" r="3.4" fill="#7EC8E3" stroke="#5A8CA3" strokeWidth="0.8" />
            <circle cx="45" cy="43" r="1.2" fill="#FFE082" />
            {/* four spires, tallest in the middle-left */}
            <g fill="#C7B89A" stroke="#A89468" strokeWidth="0.7">
              <path d="M11 38 L15 12 L19 38 Z" />
              <path d="M21 38 L25.5 4 L30 38 Z" />
              <path d="M31 38 L35.5 10 L40 38 Z" />
              <path d="M41 38 L45.5 16 L50 38 Z" />
            </g>
            {/* shaded right half of each spire (light from top-left) */}
            <g fill="#8A7A5A" opacity="0.45">
              <path d="M15 12 L19 38 L15 38 Z" />
              <path d="M25.5 4 L30 38 L25.5 38 Z" />
              <path d="M35.5 10 L40 38 L35.5 38 Z" />
              <path d="M45.5 16 L50 38 L45.5 38 Z" />
            </g>
            {/* spire bands + mosaic dots */}
            <g stroke="#A89468" strokeWidth="0.8" opacity="0.7">
              <path d="M12.5 30 L17.5 30 M13 24 L17 24 M22.5 30 L28.5 30 M23.5 22 L27.5 22 M24.5 14 L26.5 14 M32.5 30 L38.5 30 M33.5 23 L37.5 23 M42.5 30 L48.5 30 M43.5 25 L47.5 25" />
            </g>
            <g>
              <circle cx="15" cy="27" r="1.3" fill="#2FA89A" />
              <circle cx="25.5" cy="26" r="1.3" fill="#D64541" />
              <circle cx="25.5" cy="18" r="1.3" fill="#E8B93C" />
              <circle cx="35.5" cy="27" r="1.3" fill="#3E7FB4" />
              <circle cx="45.5" cy="27" r="1.3" fill="#E87AA0" />
              <circle cx="35.5" cy="19" r="1.1" fill="#E8B93C" />
            </g>
            {/* cross finials on the two tallest spires */}
            <path d="M25.5 4 L25.5 0 M23.5 1.5 L27.5 1.5" stroke="#37474F" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M35.5 10 L35.5 6.5 M34 8 L37 8" stroke="#37474F" strokeWidth="1" strokeLinecap="round" />
            <circle cx="15" cy="11" r="1.2" fill="#D4A017" />
            <circle cx="45.5" cy="15" r="1.2" fill="#D4A017" />
          </g>
        )}
        {item.kind === "mosaicbench" && (
          <g>
            {/* wavy mosaic bench: serpentine backrest tiled in bright
                broken-tile colours, on a stone seat */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="10" y="48" width="5" height="8" rx="1" fill="#9AA5AD" />
            <rect x="45" y="48" width="5" height="8" rx="1" fill="#9AA5AD" />
            <rect x="44" y="49" width="2" height="7" rx="1" fill="#6B7280" opacity="0.5" />
            {/* seat slab */}
            <path d="M6 42 Q30 36 54 42 L54 48 Q30 43 6 48 Z" fill="#E8DCC0" />
            <path d="M6 42 Q30 36 54 42" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.4" />
            {/* wavy backrest */}
            <path d="M6 42 Q12 22 20 26 Q26 30 30 20 Q34 12 40 20 Q48 30 54 22 L54 42 Q30 36 6 42 Z" fill="#2FA89A" />
            <path d="M40 20 Q48 30 54 22 L54 42 Q46 39 40 38 Z" fill="#1E7A6E" opacity="0.55" />
            {/* mosaic tiles: little coloured squares + dots */}
            <g>
              <rect x="10" y="30" width="4" height="4" rx="1" fill="#E8B93C" />
              <rect x="16" y="26" width="4" height="4" rx="1" fill="#D64541" />
              <rect x="22" y="27" width="4" height="4" rx="1" fill="#FFFFFF" opacity="0.9" />
              <rect x="28" y="20" width="4" height="4" rx="1" fill="#E8B93C" />
              <rect x="34" y="18" width="4" height="4" rx="1" fill="#D64541" />
              <rect x="41" y="22" width="4" height="4" rx="1" fill="#3E7FB4" />
              <rect x="47" y="27" width="4" height="4" rx="1" fill="#E8B93C" />
              <circle cx="13" cy="37" r="1.6" fill="#E87AA0" />
              <circle cx="25" cy="34" r="1.6" fill="#3E7FB4" />
              <circle cx="37" cy="30" r="1.6" fill="#FFFFFF" opacity="0.9" />
              <circle cx="48" cy="35" r="1.6" fill="#D64541" />
            </g>
            {/* grout lines following the wave */}
            <path d="M8 36 Q30 30 52 34 M10 30 Q30 24 50 28" fill="none" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.35" />
          </g>
        )}
        {item.kind === "banffcanoe" && (
          <g className="otto-amb-bob" style={bobStyle}>
            {/* red canoe floating on turquoise lake water, paddle
                resting across the hull */}
            <rect x="2" y="46" width="56" height="9" rx="4" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 50 q6 -2 12 0 t12 0 t12 0 M12 53 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* hull: red, with a lit top edge + shaded right end */}
            <path d="M6 40 Q8 50 16 50 L44 50 Q52 50 54 40 L50 38 L10 38 Z" fill="#C94F3D" />
            <path d="M44 38 L54 40 Q52 50 44 50 L42 50 Z" fill="#8A2E22" opacity="0.55" />
            <path d="M6 40 L54 40 L50 38 L10 38 Z" fill="#E86A52" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" />
            {/* seats + thwarts */}
            <rect x="18" y="38" width="8" height="2.4" rx="1" fill="#8B5A2B" />
            <rect x="34" y="38" width="8" height="2.4" rx="1" fill="#8B5A2B" />
            <path d="M14 44 Q30 47 46 44" fill="none" stroke="#8A2E22" strokeWidth="1" opacity="0.5" />
            {/* paddle resting diagonally across the canoe */}
            <g transform="rotate(-18 30 34)">
              <line x1="12" y1="34" x2="44" y2="34" stroke="#B08D5F" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M44 34 L52 30.5 L52 37.5 Z" fill="#D9A85F" />
              <circle cx="12" cy="34" r="1.6" fill="#8B5A2B" />
            </g>
            {/* life-jacket + little pack in the hull */}
            <path d="M26 38 Q28 33 30 38 L34 38 Q34 33 32 33 Q30 31 28 33 Q26 33 26 38 Z" fill="#E8B93C" />
            <rect x="36" y="35" width="6" height="3" rx="1" fill="#3E7FB4" />
          </g>
        )}
        {item.kind === "banfflodge" && (
          <g>
            {/* log lodge: horizontal log walls, steep peaked roof,
                stone chimney, warm windows, little porch */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="10" y="30" width="40" height="26" rx="2" fill={`url(#otto-wood-${uid})`} />
            {/* log courses + end grain */}
            <g stroke="#5C3D1E" strokeWidth="1" opacity="0.6">
              <path d="M10 35 L50 35 M10 40 L50 40 M10 45 L50 45 M10 50 L50 50" />
            </g>
            <g fill="#C4A06B">
              <circle cx="12" cy="32.5" r="1.2" />
              <circle cx="12" cy="42.5" r="1.2" />
              <circle cx="12" cy="52.5" r="1.2" />
            </g>
            {/* lit left edge + shaded right side of the walls */}
            <rect x="10" y="30" width="2.5" height="26" rx="1" fill="#FFFFFF" opacity="0.18" />
            <rect x="45" y="30" width="5" height="26" rx="1" fill="#4A2E15" opacity="0.45" />
            {/* steep roof with overhang + snow-free shingles */}
            <path d="M6 30 L30 10 L54 30 L50 30 L30 14 L10 30 Z" fill="#5C3D1E" />
            <path d="M30 10 L54 30 L50 30 L30 14 Z" fill="#3D2812" opacity="0.6" />
            <path d="M6 30 L30 10" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.25" strokeLinecap="round" />
            <path d="M16 22 L20 25 M24 17 L28 20 M36 17 L40 20 M44 22 L48 25" stroke="#7A4E24" strokeWidth="1" opacity="0.6" />
            {/* stone chimney + smoke */}
            <rect x="40" y="12" width="7" height="14" rx="1" fill={`url(#otto-stone-${uid})`} />
            <path d="M40 16 L47 16 M40 21 L47 21" stroke="#8A9199" strokeWidth="0.8" opacity="0.6" />
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${smokeDelay.toFixed(2)}s`, "--otto-amb-rise": "-22px" } as React.CSSProperties}>
              <circle cx="43.5" cy="9" r="3.4" fill="#FFFFFF" />
            </g>
            {/* door + warm windows */}
            <rect x="26" y="42" width="9" height="14" rx="1.5" fill="#37474F" />
            <circle cx="33" cy="49" r="0.9" fill="#FFE082" />
            <rect x="14" y="40" width="8" height="8" rx="1" fill="#FFE082" />
            <rect x="39" y="40" width="8" height="8" rx="1" fill="#FFE082" />
            <path d="M18 40 L18 48 M14 44 L22 44 M43 40 L43 48 M39 44 L47 44" stroke="#5C3D1E" strokeWidth="0.9" />
            {/* porch roof + antler sign */}
            <path d="M22 40 L39 40 L37 36 L24 36 Z" fill="#7A4E24" />
            <path d="M28 34 Q30 31 32 34 M28 34 Q26 31 24 32 M32 34 Q34 31 36 32" fill="none" stroke="#F2E3C6" strokeWidth="1" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "goldenpalace" && (
          <g>
            {/* golden temple: three stacked roofs with upturned
                eaves, white walls, gold spire, arched door */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* stepped platform */}
            <rect x="8" y="52" width="44" height="4" rx="1" fill="#D9C49A" />
            <rect x="12" y="49" width="36" height="3.5" rx="1" fill="#E8D9B0" />
            {/* walls */}
            <rect x="14" y="34" width="32" height="16" rx="1" fill={`url(#otto-wall-${uid})`} />
            <rect x="14" y="34" width="2.5" height="16" rx="1" fill="#FFFFFF" opacity="0.3" />
            <rect x="42" y="34" width="4" height="16" rx="1" fill={wallSide} opacity="0.6" />
            {/* gold trim + arched door + windows */}
            <rect x="14" y="34" width="32" height="2" fill="#D4A017" />
            <path d="M26 50 L26 41 Q30 37 34 41 L34 50 Z" fill="#37474F" />
            <path d="M26 50 L26 41 Q30 37 34 41 L34 50 Z" fill="none" stroke="#D4A017" strokeWidth="1" />
            <rect x="17" y="39" width="5" height="7" rx="1" fill="#FFE082" />
            <rect x="38" y="39" width="5" height="7" rx="1" fill="#FFE082" />
            {/* three roof tiers, upturned at the corners */}
            <g fill="#D4A017" stroke="#A87A10" strokeWidth="0.7">
              <path d="M10 34 L30 24 L50 34 L47 34 L30 27 L13 34 Z" />
              <path d="M15 25 L30 17 L45 25 L42.5 25 L30 19.5 L17.5 25 Z" />
              <path d="M20 18 L30 12 L40 18 L38 18 L30 14.5 L22 18 Z" />
            </g>
            {/* shaded right half of each tier (light from top-left) */}
            <g fill="#8A6408" opacity="0.4">
              <path d="M30 24 L50 34 L47 34 L30 27 Z" />
              <path d="M30 17 L45 25 L42.5 25 L30 19.5 Z" />
              <path d="M30 12 L40 18 L38 18 L30 14.5 Z" />
            </g>
            {/* upturned eave tips + gold finial spire */}
            <g stroke="#D4A017" strokeWidth="1.4" strokeLinecap="round">
              <path d="M10 34 Q7 31 8 28 M50 34 Q53 31 52 28" fill="none" />
              <path d="M15 25 Q13 22.5 14 20 M45 25 Q47 22.5 46 20" fill="none" />
            </g>
            <path d="M30 12 L27.5 4 L30 0 L32.5 4 Z" fill="#E8B93C" stroke="#A87A10" strokeWidth="0.6" />
            <circle cx="30" cy="3" r="1" fill="#FFF3C4" />
            {/* hanging lanterns under the eaves */}
            <g className="otto-amb-sway" style={swayStyle}>
              <line x1="19" y1="34" x2="19" y2="36" stroke="#8B5A2B" strokeWidth="0.8" />
              <line x1="41" y1="34" x2="41" y2="36" stroke="#8B5A2B" strokeWidth="0.8" />
              <circle cx="19" cy="38" r="1.8" fill="#D64541" />
              <circle cx="41" cy="38" r="1.8" fill="#D64541" />
            </g>
          </g>
        )}
        {item.kind === "thaispire" && (
          <g>
            {/* golden chedi: stepped base, bell dome, ringed spire */}
            <ellipse cx="33" cy="55.5" rx="22" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="12" y="50" width="36" height="5" rx="1" fill="#D9C49A" />
            <rect x="16" y="46" width="28" height="4.5" rx="1" fill="#E8D9B0" />
            <rect x="42" y="50" width="6" height="5" rx="1" fill="#A89468" opacity="0.5" />
            {/* bell dome */}
            <path d="M20 46 Q20 30 30 28 Q40 30 40 46 Z" fill="#D4A017" stroke="#A87A10" strokeWidth="0.7" />
            <path d="M30 28 Q40 30 40 46 L30 46 Z" fill="#8A6408" opacity="0.35" />
            <path d="M22 44 Q30 40 38 44 M23 39 Q30 35.5 37 39 M25 34 Q30 31.5 35 34" fill="none" stroke="#A87A10" strokeWidth="0.8" opacity="0.6" />
            {/* sunlit gold highlight on the dome's left */}
            <ellipse cx="25" cy="38" rx="3" ry="5" fill="#FFE082" opacity="0.5" transform="rotate(-12 25 38)" />
            {/* ringed spire + finial */}
            <rect x="27" y="24" width="6" height="4" rx="1" fill="#C9962E" />
            <path d="M28.5 24 L30 8 L31.5 24 Z" fill="#E8B93C" stroke="#A87A10" strokeWidth="0.6" />
            <path d="M28.8 20 L31.2 20 M29 16 L31 16 M29.3 12 L30.7 12" stroke="#A87A10" strokeWidth="0.7" />
            <circle cx="30" cy="6" r="1.6" fill="#E8B93C" stroke="#A87A10" strokeWidth="0.6" />
            <circle cx="30" cy="3.5" r="0.8" fill="#FFF3C4" />
            {/* little offering bowls at the base */}
            <path d="M16 50 Q18 47 20 50 Z" fill="#3E7FB4" />
            <path d="M40 50 Q42 47 44 50 Z" fill="#D64541" />
          </g>
        )}
        {item.kind === "junkboat" && (
          <g className="otto-amb-bob" style={bobStyle}>
            {/* Chinese junk: red-brown hull, two battened sails,
                riding on emerald water */}
            <rect x="2" y="48" width="56" height="8" rx="4" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 52 q6 -2 12 0 t12 0 t12 0 M12 55 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* hull with panel lines + gold trim */}
            <path d="M8 38 L52 38 L46 50 L14 50 Z" fill="#8A4436" />
            <path d="M42 38 L52 38 L46 50 L40 50 Z" fill="#5C2A20" opacity="0.55" />
            <path d="M8 38 L52 38 L50 41 L10 41 Z" fill="#D4A017" opacity="0.85" />
            <line x1="8" y1="38" x2="52" y2="38" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            <path d="M10 44 L50 44 M13 47 L47 47" stroke="#5C2A20" strokeWidth="1" opacity="0.6" />
            {/* painted eye on the bow (good luck) */}
            <ellipse cx="48" cy="44" rx="2" ry="2.6" fill="#FFFFFF" opacity="0.9" />
            <circle cx="48" cy="44" r="1" fill="#1B242B" />
            {/* mast + two battened sails */}
            <line x1="26" y1="38" x2="26" y2="6" stroke="#7A5C3E" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M26 8 L26 36 L44 36 L44 12 Q35 8 26 8 Z" fill="#E8D9B0" stroke="#B08D5F" strokeWidth="0.9" />
            <path d="M26 15 L44 15 M26 22 L44 22 M26 29 L44 29" stroke="#8A4436" strokeWidth="1.6" />
            <path d="M26 8 L26 36 L32 36 L32 9 Z" fill="#D9C49A" opacity="0.6" />
            <path d="M26 12 L26 36 L12 36 L12 20 Q19 14 26 12 Z" fill="#D64541" stroke="#A92E2A" strokeWidth="0.9" opacity="0.95" />
            <path d="M26 19 L12 19 M26 26 L12 26 M26 32 L12 32" stroke="#A92E2A" strokeWidth="1.4" />
            {/* stern rudder + waving pennant */}
            <path d="M50 38 L55 30 L55 44 Z" fill="#7A5C3E" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M26 6 L34 8.5 L26 11 Z" fill="#D64541" />
            </g>
            {/* cargo crates on deck */}
            <rect x="36" y="33" width="7" height="5" rx="1" fill="#B08D5F" stroke="#8B5A2B" strokeWidth="0.7" />
            <path d="M36 33 L43 38 M43 33 L36 38" stroke="#8B5A2B" strokeWidth="0.7" />
          </g>
        )}
        {item.kind === "halongkarst" && (
          <g>
            {/* limestone karst island rising from emerald water,
                jungle cap on top, dark cave at the waterline */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="2" y="50" width="56" height="6" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 53 q6 -2 12 0 t12 0 t12 0 M14 55 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* the rock: bulging limestone tower */}
            <path d="M18 52 Q12 40 16 28 Q19 16 26 10 Q30 6 34 10 Q42 16 44 28 Q48 40 42 52 Z" fill="#8A9A8E" />
            {/* shaded right face + lit left edge (light from top-left) */}
            <path d="M34 10 Q42 16 44 28 Q48 40 42 52 L30 52 Q32 30 30 12 Z" fill="#5E6E62" opacity="0.55" />
            <path d="M18 52 Q12 40 16 28 Q19 16 26 10" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.3" strokeLinecap="round" />
            {/* rock strata + cracks */}
            <path d="M16 34 Q30 30 44 33 M17 42 Q30 39 43 41 M20 24 Q30 21 40 24" fill="none" stroke="#5E6E62" strokeWidth="1" opacity="0.6" />
            <path d="M28 14 L26 26 M36 20 L34 32" stroke="#5E6E62" strokeWidth="0.9" opacity="0.5" />
            {/* jungle cap, swaying gently */}
            <g className="otto-amb-sway" style={swayStyle}>
              <circle cx="24" cy="10" r="7" fill={leaf} />
              <circle cx="32" cy="7" r="8" fill={leafDark} />
              <circle cx="38" cy="11" r="6" fill={leaf} />
              <circle cx="28" cy="5" r="4" fill="#7ED07E" opacity="0.8" />
              <path d="M22 12 Q24 16 22 19 M36 13 Q38 17 36 20" stroke={leafDark} strokeWidth="1" fill="none" strokeLinecap="round" />
            </g>
            {/* cave mouth at the waterline + hanging vines */}
            <path d="M26 52 L26 44 Q30 40 34 44 L34 52 Z" fill="#1B242B" />
            <path d="M26 52 L26 44 Q30 40 34 44 L34 52 Z" fill="none" stroke="#5E6E62" strokeWidth="1" />
            <path d="M20 30 Q19 36 21 40 M42 30 Q43 36 41 40" stroke={leaf} strokeWidth="1.2" fill="none" strokeLinecap="round" />
            {/* a tiny boat by the cave */}
            <path d="M8 50 L16 50 L14.5 53 L9.5 53 Z" fill="#8A4436" />
          </g>
        )}
        {item.kind === "koreanpalace" && (
          <g>
            {/* Korean palace hall: stone platform, red pillars,
                wide curved roof with upturned corners */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="8" y="52" width="44" height="4" rx="1" fill="#D9C49A" />
            <rect x="12" y="49" width="36" height="3.5" rx="1" fill="#E8D9B0" />
            {/* steps up to the hall */}
            <path d="M26 56 L26 52 L34 52 L34 56 Z" fill="#9AA5AD" />
            {/* red pillars + plaster walls */}
            <rect x="14" y="34" width="32" height="16" rx="1" fill={`url(#otto-wall-${uid})`} />
            <rect x="14" y="34" width="2.5" height="16" rx="1" fill="#FFFFFF" opacity="0.3" />
            <rect x="42" y="34" width="4" height="16" rx="1" fill={wallSide} opacity="0.6" />
            <g fill="#A84A3A">
              <rect x="16" y="34" width="3.4" height="16" rx="1" />
              <rect x="28.3" y="34" width="3.4" height="16" rx="1" />
              <rect x="40.6" y="34" width="3.4" height="16" rx="1" />
            </g>
            {/* dancheong colour dots under the eaves */}
            <g>
              <circle cx="22" cy="36" r="1.3" fill="#3E7FB4" />
              <circle cx="26" cy="36" r="1.3" fill="#4B9660" />
              <circle cx="34" cy="36" r="1.3" fill="#E8B93C" />
              <circle cx="38" cy="36" r="1.3" fill="#3E7FB4" />
            </g>
            {/* lattice doors + windows */}
            <rect x="21" y="40" width="7" height="10" rx="1" fill="#8B5A2B" />
            <rect x="32" y="40" width="7" height="10" rx="1" fill="#8B5A2B" />
            <path d="M21 43 L28 43 M21 46.5 L28 46.5 M24.5 40 L24.5 50 M32 43 L39 43 M32 46.5 L39 46.5 M35.5 40 L35.5 50" stroke="#F2E3C6" strokeWidth="0.8" />
            {/* wide curved roof: dark blue-grey tiles, upturned corners */}
            <path d="M6 34 Q30 22 54 34 L50 34 Q30 27 10 34 Z" fill="#2F5D8A" />
            <path d="M6 34 Q30 22 54 34 L52 36.5 Q30 26 8 36.5 Z" fill="#2F5D8A" stroke="#1E3D5C" strokeWidth="0.7" />
            <path d="M30 23 Q44 28 54 34 L52 36.5 Q42 30 30 26 Z" fill="#1E3D5C" opacity="0.55" />
            <path d="M6 34 Q30 22 54 34" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.25" />
            {/* roof tile lines + ridge caps */}
            <path d="M14 32 Q30 26 46 32 M18 30.5 Q30 26 42 30.5" fill="none" stroke="#1E3D5C" strokeWidth="0.8" opacity="0.6" />
            <path d="M6 34 Q2 31 3 27 M54 34 Q58 31 57 27" fill="none" stroke="#2F5D8A" strokeWidth="2" strokeLinecap="round" />
            <circle cx="3.5" cy="26" r="1.4" fill="#D4A017" />
            <circle cx="56.5" cy="26" r="1.4" fill="#D4A017" />
            <path d="M26 25 Q30 21 34 25 L34 27 Q30 24 26 27 Z" fill="#D4A017" />
            {/* blossom branch leaning over the roof, swaying */}
            <g className="otto-amb-sway" style={swayStyle}>
              <path d="M6 30 Q2 24 4 18" fill="none" stroke="#6B4423" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="4" cy="17" r="2.2" fill="#F2A0B5" />
              <circle cx="7" cy="20" r="2" fill="#F7C6D4" />
              <circle cx="2" cy="21" r="1.8" fill="#E87AA0" />
            </g>
          </g>
        )}
        {item.kind === "koreanpavilion" && (
          <g>
            {/* palace pavilion on a pond: curved roof on slim
                pillars, wooden floor, railing, steps to the water */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="2" y="50" width="56" height="6" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 53 q6 -2 12 0 t12 0 t12 0 M14 55 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* posts standing in the water */}
            <rect x="14" y="44" width="3" height="8" fill="#5C3D1E" />
            <rect x="43" y="44" width="3" height="8" fill="#5C3D1E" />
            {/* wooden floor + railing */}
            <rect x="12" y="40" width="36" height="5" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <line x1="12" y1="40.5" x2="48" y2="40.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            <rect x="44" y="40" width="4" height="5" rx="1" fill="#4A2E15" opacity="0.5" />
            <path d="M12 40 L12 33 M24 40 L24 33 M36 40 L36 33 M48 40 L48 33" stroke="#8B5A2B" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="12" y="32" width="36" height="2.4" rx="1" fill="#8B5A2B" />
            {/* slim red pillars */}
            <g fill="#A84A3A">
              <rect x="14" y="20" width="3" height="14" rx="1" />
              <rect x="43" y="20" width="3" height="14" rx="1" />
              <rect x="28.5" y="20" width="3" height="14" rx="1" />
            </g>
            {/* curved roof */}
            <path d="M8 20 Q30 9 52 20 L49 23 Q30 14 11 23 Z" fill="#2F5D8A" stroke="#1E3D5C" strokeWidth="0.7" />
            <path d="M30 10.5 Q44 14 52 20 L49 23 Q40 16 30 13 Z" fill="#1E3D5C" opacity="0.55" />
            <path d="M8 20 Q30 9 52 20" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.25" />
            <path d="M8 20 Q4 17 5 13 M52 20 Q56 17 55 13" fill="none" stroke="#2F5D8A" strokeWidth="2" strokeLinecap="round" />
            <circle cx="5.5" cy="12" r="1.3" fill="#D4A017" />
            <circle cx="54.5" cy="12" r="1.3" fill="#D4A017" />
            <path d="M27 11 Q30 8 33 11 L33 12.5 Q30 10 27 12.5 Z" fill="#D4A017" />
            {/* paper lantern hanging under the roof, swaying */}
            <g className="otto-amb-sway" style={swayStyle}>
              <line x1="30" y1="16" x2="30" y2="19" stroke="#8B5A2B" strokeWidth="0.8" />
              <ellipse cx="30" cy="22.5" rx="2.6" ry="3.2" fill="#FFE082" stroke="#D4A017" strokeWidth="0.7" />
              <path d="M27.8 21 L32.2 21 M27.8 24 L32.2 24" stroke="#D4A017" strokeWidth="0.6" />
            </g>
            {/* lotus leaves + bloom on the pond */}
            <g>
              <ellipse cx="8" cy="52" rx="3.4" ry="1.6" fill={leaf} transform="rotate(-12 8 52)" />
              <ellipse cx="52" cy="53" rx="3" ry="1.4" fill={leafDark} transform="rotate(10 52 53)" />
              <circle cx="52" cy="51" r="1.6" fill="#F2A0B5" />
              <circle cx="52" cy="51" r="0.7" fill="#E8B93C" />
            </g>
          </g>
        )}
        {item.kind === "fjordfall" && (
          <g>
            {/* waterfall down a dark fjord cliff, mist at the base,
                pool below, ferns on the ledges */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* cliff face */}
            <path d="M12 54 L14 12 Q22 6 30 8 Q40 5 46 12 L48 54 Z" fill="#4A5A52" />
            <path d="M30 8 Q40 5 46 12 L48 54 L30 54 Z" fill="#33413A" opacity="0.6" />
            <path d="M14 12 Q22 6 30 8" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.2" strokeLinecap="round" />
            {/* rock strata + cracks */}
            <path d="M14 22 Q30 18 46 21 M14 34 Q30 31 46 33 M14 46 Q30 43 46 45" fill="none" stroke="#33413A" strokeWidth="1" opacity="0.7" />
            <path d="M20 10 L18 24 M42 12 L40 30" stroke="#33413A" strokeWidth="0.9" opacity="0.6" />
            {/* ferns on the ledges */}
            <g stroke={leaf} strokeWidth="1.2" strokeLinecap="round">
              <path d="M16 24 L14 18 M16 24 L17 17 M16 24 L19 18" fill="none" />
              <path d="M44 36 L42 30 M44 36 L45 29 M44 36 L47 30" fill="none" />
              <path d="M17 46 L15 40 M17 46 L18 39 M17 46 L20 40" fill="none" />
            </g>
            {/* the waterfall: white ribbon with wavy edges */}
            <path d="M26 8 Q24 20 27 32 Q25 42 27 54 L33 54 Q31 42 33 32 Q36 20 34 8 Z" fill="#FFFFFF" opacity="0.95" />
            <path d="M28 8 Q27 20 29 32 Q28 42 29 54" fill="none" stroke="#C9E4F2" strokeWidth="1.6" opacity="0.8" />
            <path d="M31 8 Q32 20 31 32 Q32 42 31 54" fill="none" stroke="#C9E4F2" strokeWidth="1.2" opacity="0.6" />
            {/* mist at the base, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <circle cx="26" cy="53" r="4" fill="#FFFFFF" opacity="0.7" />
              <circle cx="30" cy="55" r="5" fill="#FFFFFF" opacity="0.7" />
              <circle cx="34" cy="53" r="4" fill="#FFFFFF" opacity="0.7" />
            </g>
            {/* pool the fall lands in */}
            <ellipse cx="30" cy="55" rx="18" ry="2.6" fill={`url(#otto-water-${uid})`} />
            <path d="M16 55 q7 -1.5 14 0 t14 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "milfordpeak" && (
          <g>
            {/* Mitre Peak: steep dark mountain rising from the
                fjord, thin waterfall streak, pines at its foot */}
            <ellipse cx="33" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            <rect x="2" y="50" width="56" height="6" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 53 q6 -2 12 0 t12 0 t12 0 M14 55 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* the peak: steep triangle with a shoulder */}
            <path d="M8 52 L28 4 L34 10 L44 26 L52 52 Z" fill="#4A5A52" />
            <path d="M28 4 L34 10 L44 26 L52 52 L30 52 Z" fill="#33413A" opacity="0.6" />
            <path d="M8 52 L28 4" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.22" strokeLinecap="round" />
            {/* rock ribs + scree */}
            <path d="M28 4 L20 30 L16 52 M28 4 L38 34 L42 52 M34 10 L30 34" fill="none" stroke="#33413A" strokeWidth="1" opacity="0.6" />
            <path d="M12 48 Q30 44 48 48" fill="none" stroke="#33413A" strokeWidth="1" opacity="0.5" />
            {/* thin waterfall streak down the shaded face */}
            <path d="M36 16 Q35 28 37 40 Q36 46 37 52" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.85" strokeLinecap="round" />
            <path d="M36 16 Q35 28 37 40" fill="none" stroke="#C9E4F2" strokeWidth="0.8" opacity="0.7" />
            {/* mist band across the middle, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="26" cy="34" rx="12" ry="2.6" fill="#FFFFFF" opacity="0.35" />
              <ellipse cx="38" cy="40" rx="8" ry="2" fill="#FFFFFF" opacity="0.3" />
            </g>
            {/* pines at the foot, swaying gently */}
            <g className="otto-amb-sway" style={swayStyle}>
              <path d="M12 52 L15 40 L18 52 Z" fill={leafDark} />
              <path d="M17 52 L20 42 L23 52 Z" fill={leaf} />
              <path d="M44 52 L47 42 L50 52 Z" fill={leafDark} />
              <path d="M49 52 L52 44 L55 52 Z" fill={leaf} />
            </g>
          </g>
        )}
        {item.kind === "bush" && (
          <g className="otto-amb-sway" style={swayStyle}>
            <circle cx="19" cy="42" r="12" fill={`url(#otto-leaf-${uid})`} stroke={leafDark} strokeWidth="1" strokeOpacity="0.4" />
            <circle cx="39" cy="43" r="13" fill={leaf} stroke={leafDark} strokeWidth="1" strokeOpacity="0.4" />
            <circle cx="30" cy="34" r="12" fill={leafDark} stroke={leafDark} strokeWidth="1" strokeOpacity="0.4" />
            {/* darker underside: the shaded belly of the bush */}
            <ellipse cx="30" cy="49" rx="15" ry="5" fill={leafDark} opacity="0.4" />
            <circle cx="26" cy="30" r="5" fill={leaf} opacity="0.8" />
            <circle cx="35" cy="36" r="5" fill={leaf} opacity="0.7" />
            <circle cx="24" cy="40" r="2.5" fill="#FFFFFF" opacity="0.12" />
            <circle cx="38" cy="32" r="2" fill="#FFFFFF" opacity="0.12" />
            {/* berries */}
            <circle cx="22" cy="38" r="1.8" fill="#E87AA0" />
            <circle cx="38" cy="40" r="1.8" fill="#E87AA0" />
            <circle cx="29" cy="44" r="1.8" fill="#E87AA0" />
            <circle cx="21.4" cy="37.4" r="0.55" fill="#FFFFFF" opacity="0.85" />
            <circle cx="37.4" cy="39.4" r="0.55" fill="#FFFFFF" opacity="0.85" />
            {/* small flowers tucked in the bush */}
            <g>
              <circle cx="25" cy="33" r="1.6" fill="#FFFFFF" />
              <circle cx="25" cy="33" r="0.7" fill="#E8B93C" />
              <circle cx="35" cy="31" r="1.6" fill="#F2A0BC" />
              <circle cx="35" cy="31" r="0.7" fill="#E8B93C" />
              <circle cx="32" cy="46" r="1.6" fill="#FFFFFF" />
              <circle cx="32" cy="46" r="0.7" fill="#E8B93C" />
              <circle cx="19" cy="45" r="1.6" fill="#F2A0BC" />
              <circle cx="19" cy="45" r="0.7" fill="#E8B93C" />
            </g>
          </g>
        )}
        {item.kind === "flower" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* grass blades at the base */}
            <path d="M22 58 L20 50 M38 58 L40 50 M26 58 L25 52" stroke={leaf} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="30" y1="58" x2="30" y2="38" stroke={leaf} strokeWidth="3" strokeLinecap="round" />
            <path d="M30 50 Q24 48 22 43 Q28 44 30 48 Z" fill={leaf} />
            <path d="M30 46 Q36 44 38 39 Q32 40 30 44 Z" fill={leafDark} />
            <g fill="#E87AA0">
              <circle cx="30" cy="22" r="5.5" />
              <circle cx="22" cy="28" r="5.5" />
              <circle cx="38" cy="28" r="5.5" />
              <circle cx="25" cy="36" r="5.5" />
              <circle cx="35" cy="36" r="5.5" />
            </g>
            <circle cx="30" cy="22" r="3" fill="#F2A0BC" opacity="0.7" />
            <circle cx="30" cy="29" r="4.5" fill="#E8B93C" />
            <circle cx="28.5" cy="27.5" r="1.4" fill="#FFF3C4" />
            <circle cx="30" cy="29" r="1" fill="#B98F1F" opacity="0.7" />
            {/* a small second bloom */}
            <line x1="44" y1="58" x2="44" y2="46" stroke={leaf} strokeWidth="2" strokeLinecap="round" />
            <g fill="#FFFFFF">
              <circle cx="44" cy="40" r="3" />
              <circle cx="40" cy="43" r="3" />
              <circle cx="48" cy="43" r="3" />
            </g>
            <circle cx="44" cy="42.5" r="2" fill="#E8B93C" />
          </g>
        )}
        {item.kind === "lamp" && (
          <g>
            {/* warm pool of light on the ground */}
            <ellipse cx="30" cy="56" rx="16" ry="2.5" fill="#FFE082" opacity="0.3" />
            <circle cx="30" cy="17" r="14" fill={`url(#otto-glow-${uid})`} />
            <rect x="24" y="54" width="12" height="4" rx="1.5" fill="#37474F" />
            <rect x="28" y="22" width="4" height="33" fill="#37474F" />
            <rect x="28.8" y="24" width="1.2" height="29" fill="#FFFFFF" opacity="0.18" />
            {/* shaded right side of the post + base (light from top-left) */}
            <rect x="31" y="23" width="1" height="32" fill="#1B242B" opacity="0.6" />
            <rect x="34.5" y="54" width="1.5" height="4" rx="0.75" fill="#1B242B" opacity="0.5" />
            <circle cx="30" cy="40" r="2.6" fill="#263238" />
            {/* ornate collars on the post + curved side scrolls */}
            <rect x="27" y="30" width="6" height="2" rx="1" fill="#263238" />
            <rect x="27" y="48" width="6" height="2" rx="1" fill="#263238" />
            <path d="M28 32 Q24 36 26 40 M32 32 Q36 36 34 40" fill="none" stroke="#263238" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M24 22 L36 22 L33 14 L27 14 Z" fill="#263238" />
            <circle cx="30" cy="12" r="2" fill="#263238" />
            <circle cx="30" cy="9.5" r="1.1" fill="#FFE082" />
            <circle cx="30" cy="17" r="9.5" fill="#FFE082" opacity="0.25" />
            <circle cx="30" cy="17" r="6" fill="#FFE082" />
            <circle cx="28" cy="15" r="2" fill="#FFF8E1" />
            {/* glass panes in the lamp head */}
            <path d="M30 11.5 L30 22.5 M25 14.5 Q30 12 35 14.5 M25 19.5 Q30 22 35 19.5" stroke="#263238" strokeWidth="0.8" fill="none" opacity="0.7" />
          </g>
        )}
        {item.kind === "bench" && (
          <g>
            {/* back slats */}
            <rect x="8" y="18" width="44" height="4.5" rx="2" fill={`url(#otto-wood-${uid})`} />
            <rect x="8" y="25" width="44" height="4.5" rx="2" fill="#7A4E24" />
            <rect x="9" y="18.4" width="42" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
            <path d="M10 20.2 L50 20.2 M10 27.2 L50 27.2" stroke="#5C3D1E" strokeWidth="0.8" opacity="0.5" />
            {/* seat slats */}
            <rect x="8" y="34" width="44" height="5" rx="2" fill={`url(#otto-wood-${uid})`} />
            <rect x="8" y="41" width="44" height="4" rx="2" fill="#7A4E24" />
            <rect x="10" y="35" width="40" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.18" />
            {/* legs + armrests */}
            <rect x="12" y="45" width="5" height="11" rx="1" fill="#5C3D1E" />
            <rect x="43" y="45" width="5" height="11" rx="1" fill="#5C3D1E" />
            {/* shaded right side of each leg, so the legs read solid */}
            <rect x="15.5" y="46" width="1.5" height="9" rx="0.75" fill="#3D2812" opacity="0.55" />
            <rect x="46.5" y="46" width="1.5" height="9" rx="0.75" fill="#3D2812" opacity="0.55" />
            <path d="M12 34 L12 24 M48 34 L48 24" stroke="#5C3D1E" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="12" cy="23" r="1.8" fill="#37474F" />
            <circle cx="48" cy="23" r="1.8" fill="#37474F" />
            {/* bolts on the slats + curved armrest scrolls */}
            <g fill="#5C3D1E" opacity="0.8">
              <circle cx="12" cy="20.2" r="0.9" />
              <circle cx="48" cy="20.2" r="0.9" />
              <circle cx="12" cy="27.2" r="0.9" />
              <circle cx="48" cy="27.2" r="0.9" />
              <circle cx="12" cy="36.5" r="0.9" />
              <circle cx="48" cy="36.5" r="0.9" />
            </g>
            <path d="M12 24 Q9 30 12 34 M48 24 Q51 30 48 34" fill="none" stroke="#37474F" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "stall" && (
          <g>
            {/* striped awning with scalloped edge — it sways gently,
                hinged along its top edge */}
            <g className="otto-amb-awning" style={swayStyle}>
            <path d="M4 16 L56 16 L52 26 L8 26 Z" fill={stallCol.main} />
            {/* shaded underside below the awning's front edge */}
            <path d="M8 26 L52 26 L50 29 L10 29 Z" fill={stallCol.dark} opacity="0.45" />
            {/* lit top edge of the awning */}
            <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
            <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
            {/* wavy fabric fold lines between the stripes */}
            <path d="M23 16 Q24.5 21 23 26 M37 16 Q35.5 21 37 26 M51 16 Q52 21 50 26" fill="none" stroke={stallCol.dark} strokeWidth="1" opacity="0.35" />
            <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke={stallCol.dark} strokeWidth="1" />
            <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke={stallCol.dark} strokeWidth="1" opacity="0.6" />
            </g>
            {/* sign board */}
            <rect x="22" y="8" width="16" height="7" rx="1.5" fill="#F2E3C6" stroke="#8B5A2B" strokeWidth="0.8" />
            <circle cx="30" cy="11.5" r="1.6" fill={stallCol.main} />
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with goods */}
            <rect x="10" y="38" width="40" height="15" rx="2" fill="#B08D5F" />
            <rect x="10" y="38" width="40" height="3" rx="1.5" fill="#8B5A2B" />
            {/* shaded right side face of the counter + lit top edge */}
            <rect x="47" y="38" width="3" height="15" rx="1" fill="#6B4423" opacity="0.55" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            <path d="M12 45 L48 45" stroke="#8B5A2B" strokeWidth="1" opacity="0.5" />
            {/* goods on the counter — fruit, bread, flowers or toys,
                seeded per stall so no two stalls sell the same thing */}
            {stallGoods === 0 && (
              <g>
                <circle cx="18" cy="35" r="3" fill="#E8722A" />
                <circle cx="24" cy="34" r="3" fill="#3E9B4F" />
                <circle cx="36" cy="34" r="3" fill="#D64541" />
                <circle cx="42" cy="35" r="3" fill="#E8B93C" />
                <circle cx="30" cy="33" r="3" fill="#8B6BAE" />
                <circle cx="17.2" cy="34.2" r="0.8" fill="#FFFFFF" opacity="0.7" />
                <circle cx="35.2" cy="33.2" r="0.8" fill="#FFFFFF" opacity="0.7" />
                <path d="M24 31 Q25 29 27 29" stroke={leafDark} strokeWidth="1" fill="none" strokeLinecap="round" />
              </g>
            )}
            {stallGoods === 1 && (
              <g>
                {/* bread loaves with score marks */}
                <ellipse cx="19" cy="35" rx="4.5" ry="3" fill="#D9A85F" />
                <ellipse cx="30" cy="34" rx="5" ry="3.2" fill="#C9964A" />
                <ellipse cx="41" cy="35" rx="4.5" ry="3" fill="#D9A85F" />
                <path d="M16 34.5 Q19 33 22 34.5 M27 33.5 Q30 32 33 33.5 M38 34.5 Q41 33 44 34.5" stroke="#8B5A2B" strokeWidth="0.9" fill="none" strokeLinecap="round" />
                <ellipse cx="19" cy="33.6" rx="3" ry="1" fill="#EFC98F" opacity="0.7" />
                <ellipse cx="30" cy="32.6" rx="3.4" ry="1" fill="#E0B26A" opacity="0.7" />
              </g>
            )}
            {stallGoods === 2 && (
              <g>
                {/* flower bunches */}
                <g stroke={leafDark} strokeWidth="1.2" strokeLinecap="round">
                  <line x1="19" y1="38" x2="19" y2="32" />
                  <line x1="30" y1="38" x2="30" y2="31" />
                  <line x1="41" y1="38" x2="41" y2="32" />
                </g>
                <circle cx="19" cy="30" r="2.6" fill="#E87AA0" />
                <circle cx="19" cy="30" r="1" fill="#E8B93C" />
                <circle cx="30" cy="29" r="2.6" fill="#FFFFFF" />
                <circle cx="30" cy="29" r="1" fill="#E8B93C" />
                <circle cx="41" cy="30" r="2.6" fill="#8B6BAE" />
                <circle cx="41" cy="30" r="1" fill="#E8B93C" />
                <circle cx="15" cy="33" r="1.8" fill="#D64541" />
                <circle cx="34" cy="32" r="1.8" fill="#E8B93C" />
                <circle cx="45" cy="33" r="1.8" fill="#E87AA0" />
              </g>
            )}
            {stallGoods === 3 && (
              <g>
                {/* toys: striped ball, spinning top, little doll */}
                <circle cx="18" cy="34" r="3.4" fill="#3E7FB4" />
                <path d="M15 32 Q18 34.5 21 32" stroke="#FFFFFF" strokeWidth="1" fill="none" opacity="0.8" />
                <circle cx="17.2" cy="33" r="0.8" fill="#FFFFFF" opacity="0.8" />
                <path d="M30 30 L34 35 L26 35 Z" fill="#D64541" />
                <circle cx="30" cy="30" r="1.2" fill="#E8B93C" />
                <circle cx="42" cy="31" r="2.4" fill="#F2C49B" />
                <path d="M39 37 Q42 33.5 45 37 L45 38 L39 38 Z" fill="#4B9660" />
              </g>
            )}
          </g>
        )}
        {item.kind === "cliffmonastery" && (
          <g>
            {/* wider cast shadow for the tall cliff (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* the cliff face: steep rock rising from the ground */}
            <path d="M10 56 L14 34 L12 26 L18 18 L42 18 L48 26 L46 34 L50 56 Z" fill="#8A7A68" />
            {/* shaded right side of the cliff (light from top-left) */}
            <path d="M42 18 L48 26 L46 34 L50 56 L42 56 Z" fill="#6B5D4C" opacity="0.7" />
            {/* lit left edge of the cliff */}
            <path d="M10 56 L14 34 L12 26 L18 18" fill="none" stroke="#C9BBA6" strokeWidth="1.4" opacity="0.6" strokeLinecap="round" />
            {/* rock strata + cracks */}
            <path d="M13 30 L47 30 M14 40 L49 40 M15 49 L48 49" stroke="#6B5D4C" strokeWidth="1" opacity="0.5" fill="none" />
            <path d="M24 34 L22 44 M38 28 L40 38" stroke="#6B5D4C" strokeWidth="0.9" opacity="0.5" fill="none" />
            {/* tiny pines clinging to the cliff ledges */}
            <g fill={leafDark}>
              <path d="M15 30 L17.5 24 L20 30 Z" />
              <path d="M44 36 L46.5 30 L49 36 Z" />
            </g>
            {/* the white monastery perched on the cliff top */}
            <rect x="19" y="6" width="22" height="13" fill="#F7F3E8" />
            <rect x="19" y="6" width="3" height="13" fill="#FFFFFF" opacity="0.5" />
            <rect x="38" y="6" width="3" height="13" fill="#D9CFAE" opacity="0.6" />
            {/* red ochre band under the roof */}
            <rect x="19" y="11" width="22" height="2.5" fill="#A84A3A" />
            {/* golden tiered roof */}
            <path d="M16.5 6 L30 -1 L43.5 6 Z" fill="#D9A85F" />
            <path d="M30 -1 L43.5 6 L38 6 L30 1.5 Z" fill="#B98F1F" opacity="0.7" />
            <circle cx="30" cy="-1" r="1.4" fill="#E8B93C" />
            {/* small dark windows + door */}
            <rect x="22" y="8" width="3.4" height="3.4" fill="#37474F" />
            <rect x="28.3" y="8" width="3.4" height="3.4" fill="#37474F" />
            <rect x="34.6" y="8" width="3.4" height="3.4" fill="#37474F" />
            <path d="M28 19 L28 15.5 Q28 14 30 14 Q32 14 32 15.5 L32 19 Z" fill="#8B5A2B" />
            {/* side wing with its own little golden roof */}
            <rect x="41" y="11" width="7" height="8" fill="#F7F3E8" />
            <path d="M40 11 L44.5 7 L49 11 Z" fill="#D9A85F" />
            <rect x="43" y="14" width="3" height="3" fill="#37474F" />
            {/* mist drifting at the cliff base, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="22" cy="53" rx="12" ry="3.4" fill="#FFFFFF" opacity="0.5" />
              <ellipse cx="40" cy="54" rx="10" ry="3" fill="#FFFFFF" opacity="0.4" />
            </g>
          </g>
        )}
        {item.kind === "prayerflags" && (
          <g>
            {/* two wooden poles with stone bases */}
            <line x1="10" y1="14" x2="10" y2="54" stroke="#7A5C3E" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="50" y1="14" x2="50" y2="54" stroke="#7A5C3E" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="10" cy="54" rx="4" ry="1.8" fill="#9AA5AD" />
            <ellipse cx="50" cy="54" rx="4" ry="1.8" fill="#9AA5AD" />
            {/* sagging strings between the poles */}
            <path d="M10 16 Q30 26 50 16" fill="none" stroke="#37474F" strokeWidth="0.9" opacity="0.7" />
            <path d="M10 30 Q30 38 50 30" fill="none" stroke="#37474F" strokeWidth="0.9" opacity="0.7" />
            {/* five coloured prayer flags on each string, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <g>
                <rect x="13.8" y="18.6" width="4.4" height="5" fill="#3E7FB4" />
                <rect x="19.8" y="20.2" width="4.4" height="5" fill="#F2F2F2" stroke="#C9C9C9" strokeWidth="0.5" />
                <rect x="27.8" y="21" width="4.4" height="5" fill="#D64541" />
                <rect x="35.8" y="20.2" width="4.4" height="5" fill="#4B9660" />
                <rect x="41.8" y="18.6" width="4.4" height="5" fill="#E8B93C" />
                {/* little printed square on each flag */}
                <rect x="15" y="20" width="2" height="2" fill="#FFFFFF" opacity="0.6" />
                <rect x="29" y="22.4" width="2" height="2" fill="#FFFFFF" opacity="0.6" />
                <rect x="37" y="21.6" width="2" height="2" fill="#FFFFFF" opacity="0.6" />
              </g>
              <g>
                <rect x="15.8" y="32.6" width="4.4" height="5" fill="#E8B93C" />
                <rect x="27.8" y="34" width="4.4" height="5" fill="#3E7FB4" />
                <rect x="39.8" y="32.6" width="4.4" height="5" fill="#D64541" />
              </g>
            </g>
            {/* small stones piled at the foot of each pole */}
            <g fill="#9AA5AD">
              <circle cx="7" cy="52" r="1.6" />
              <circle cx="13" cy="52.5" r="1.3" />
              <circle cx="47" cy="52" r="1.6" />
              <circle cx="53" cy="52.5" r="1.3" />
            </g>
          </g>
        )}
        {item.kind === "bhutanchorten" && (
          <g>
            {/* wider cast shadow for the white stupa */}
            <ellipse cx="34" cy="55.5" rx="23" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* stepped square base */}
            <rect x="10" y="48" width="40" height="7" rx="1.5" fill="#E8E0C8" />
            <rect x="14" y="43" width="32" height="6" rx="1.5" fill="#F2EDE0" />
            <rect x="18" y="38" width="24" height="6" rx="1.5" fill="#F7F3E8" />
            {/* lit left edges of the steps + shaded right edges */}
            <rect x="10.5" y="48.5" width="1.6" height="6" fill="#FFFFFF" opacity="0.5" />
            <rect x="48" y="48.5" width="1.6" height="6" fill="#C9BFA0" opacity="0.6" />
            {/* the white dome (bell) */}
            <path d="M16 38 Q16 24 30 22 Q44 24 44 38 Z" fill="#FBF8F0" />
            <path d="M30 22 Q44 24 44 38 L38 38 Q38 27 30 24 Z" fill="#DDD5BA" opacity="0.7" />
            <path d="M18 34 Q20 26 28 23.5" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.8" strokeLinecap="round" />
            {/* red band around the dome's waist */}
            <path d="M16.5 36 Q30 33 43.5 36 L43.5 38 L16.5 38 Z" fill="#A84A3A" opacity="0.9" />
            {/* harmika: small square chamber above the dome */}
            <rect x="26" y="16" width="8" height="6" fill="#F2EDE0" stroke="#C9BFA0" strokeWidth="0.8" />
            <rect x="26" y="16" width="8" height="2" fill="#D9A85F" />
            {/* tapering spire rings + golden finial */}
            <rect x="27" y="12.5" width="6" height="3.5" rx="1" fill="#D9A85F" />
            <rect x="28" y="9.5" width="4" height="3" rx="1" fill="#E8B93C" />
            <rect x="28.8" y="6.5" width="2.4" height="3" rx="1" fill="#D9A85F" />
            <circle cx="30" cy="4.5" r="1.8" fill="#E8B93C" />
            <path d="M30 2.5 L31.2 4.5 L28.8 4.5 Z" fill="#E8B93C" />
          </g>
        )}
        {item.kind === "rockfortress" && (
          <g>
            {/* wider cast shadow for the great rock */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* the monolith: steep ochre rock with a flat top */}
            <path d="M12 56 L14 30 L18 16 L42 16 L46 30 L48 56 Z" fill="#B08A5A" />
            {/* shaded right face of the rock */}
            <path d="M42 16 L46 30 L48 56 L40 56 L40 16 Z" fill="#8A6A42" opacity="0.7" />
            {/* lit left edge + sunlit top rim */}
            <path d="M12 56 L14 30 L18 16" fill="none" stroke="#D9BE8A" strokeWidth="1.6" opacity="0.7" strokeLinecap="round" />
            <line x1="18" y1="16" x2="42" y2="16" stroke="#E8D9A8" strokeWidth="1.6" opacity="0.7" />
            {/* vertical rock fissures + strata */}
            <path d="M22 22 L21 48 M30 20 L31 52 M38 22 L37 46" stroke="#8A6A42" strokeWidth="1" opacity="0.5" fill="none" />
            <path d="M14 34 L46 34 M13 44 L47 44" stroke="#8A6A42" strokeWidth="0.9" opacity="0.4" fill="none" />
            {/* zigzag stair climbing the rock face */}
            <path d="M20 54 L26 46 L22 40 L28 32 L24 26 L30 18" fill="none" stroke="#E8D9A8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
            {/* palace ruins on the flat top: broken walls + pool */}
            <rect x="20" y="9" width="20" height="7" fill="#C9B48A" />
            <rect x="20" y="9" width="4" height="7" fill="#E8D9A8" opacity="0.6" />
            <path d="M20 9 L24 9 L24 6 L28 6 L28 9 L32 9 L32 6.5 L36 6.5 L36 9 L40 9" fill="#C9B48A" />
            <rect x="24" y="11" width="12" height="3.4" rx="1" fill={water} opacity="0.9" />
            {/* a lone tree on the summit */}
            <line x1="44" y1="16" x2="44" y2="10" stroke="#7A5C3E" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="44" cy="8" r="3.4" fill={leaf} />
            <circle cx="42" cy="10" r="2" fill={leafDark} />
            {/* royal gardens at the foot: green terraces + a pool */}
            <ellipse cx="30" cy="54" rx="26" ry="3.6" fill={leaf} opacity="0.55" />
            <ellipse cx="18" cy="53" rx="7" ry="2.2" fill={water} opacity="0.8" />
            <ellipse cx="42" cy="54" rx="6" ry="2" fill={water} opacity="0.8" />
          </g>
        )}
        {item.kind === "liongate" && (
          <g>
            {/* wider cast shadow for the stone gate */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* the stair climbing between the paws, narrowing as it rises */}
            <g fill="#D9C49A">
              <rect x="22" y="50" width="16" height="4" rx="1" />
              <rect x="23" y="45" width="14" height="4" rx="1" />
              <rect x="24" y="40" width="12" height="4" rx="1" />
              <rect x="25" y="35" width="10" height="4" rx="1" />
              <rect x="26" y="30" width="8" height="4" rx="1" />
              <rect x="26.5" y="25" width="7" height="4" rx="1" />
            </g>
            {/* lit left edges of the steps + shaded right edges */}
            <g stroke="#FFFFFF" strokeWidth="1" opacity="0.4">
              <line x1="22.5" y1="50.5" x2="22.5" y2="53.5" />
              <line x1="23.5" y1="45.5" x2="23.5" y2="48.5" />
              <line x1="24.5" y1="40.5" x2="24.5" y2="43.5" />
            </g>
            {/* terrace platform at the top of the stair */}
            <rect x="24" y="19" width="12" height="6" rx="1" fill="#C9B48A" />
            <rect x="24" y="19" width="12" height="1.6" fill="#E8D9A8" opacity="0.7" />
            <path d="M25 19 L25 15.5 M30 19 L30 15 M35 19 L35 15.5" stroke="#8B5A2B" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="24" y1="15.5" x2="36" y2="15.5" stroke="#8B5A2B" strokeWidth="1.2" strokeLinecap="round" />
            {/* LEFT lion paw: great stone paw with three toes + claws */}
            <path d="M4 56 L4 44 Q4 36 12 35 Q20 35 21 42 L21 56 Z" fill="#C9B48A" />
            <path d="M4 56 L4 44 Q4 36 12 35 Q14 35 16 36 L16 56 Z" fill="#E8D9A8" opacity="0.55" />
            <g fill="#D9C49A">
              <ellipse cx="8" cy="40" rx="3" ry="4" />
              <ellipse cx="13.5" cy="38.5" rx="3" ry="4.4" />
              <ellipse cx="18.5" cy="40" rx="3" ry="4" />
            </g>
            <g fill="#F2EDE0">
              <path d="M6.5 44 L8 47 L9.5 44 Z" />
              <path d="M12 43.5 L13.5 46.5 L15 43.5 Z" />
              <path d="M17 44 L18.5 47 L20 44 Z" />
            </g>
            {/* RIGHT lion paw: shaded side (light from top-left) */}
            <path d="M56 56 L56 44 Q56 36 48 35 Q40 35 39 42 L39 56 Z" fill="#B3A078" />
            <path d="M56 56 L56 44 Q56 36 48 35 Q46 35 44 36 L44 56 Z" fill="#8F7F5C" opacity="0.55" />
            <g fill="#C9B48A">
              <ellipse cx="52" cy="40" rx="3" ry="4" />
              <ellipse cx="46.5" cy="38.5" rx="3" ry="4.4" />
              <ellipse cx="41.5" cy="40" rx="3" ry="4" />
            </g>
            <g fill="#E8E0C8">
              <path d="M50.5 44 L52 47 L53.5 44 Z" />
              <path d="M45 43.5 L46.5 46.5 L48 43.5 Z" />
              <path d="M40 44 L41.5 47 L43 44 Z" />
            </g>
            {/* moss + grass tufts growing on the old stone */}
            <g fill={leaf} opacity="0.8">
              <path d="M6 36 L7.5 33 L9 36 Z" />
              <path d="M51 36 L52.5 33 L54 36 Z" />
              <path d="M25 25 L26.5 22.5 L28 25 Z" />
            </g>
          </g>
        )}
        {item.kind === "junglepond" && (
          <g>
            {/* royal garden pond: still water ringed with stone */}
            <ellipse cx="30" cy="40" rx="27" ry="14" fill="#C9B48A" opacity="0.9" />
            <ellipse cx="30" cy="40" rx="25" ry="12.5" fill={`url(#otto-water-${uid})`} />
            {/* lit rim on the sun side (top-left) */}
            <path d="M8 34 Q14 29 24 28" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.6" strokeLinecap="round" />
            <ellipse cx="22" cy="36" rx="9" ry="3.4" fill="#FFFFFF" opacity="0.25" />
            {/* lily pads with their notch cut out */}
            <g fill={leaf}>
              <path d="M16 42 A5 3.4 0 1 1 16.6 41.6 L16 42 Z" />
              <path d="M40 36 A4.4 3 0 1 1 40.6 35.6 L40 36 Z" />
              <path d="M32 45 A3.6 2.6 0 1 1 32.5 44.7 L32 45 Z" />
            </g>
            <g fill={leafDark} opacity="0.7">
              <path d="M16 42.5 A5 3.4 0 0 0 20.5 43.5" fill="none" stroke={leafDark} strokeWidth="0.8" />
            </g>
            {/* pink lotus blooms on the pads */}
            <g>
              <path d="M16 39 Q14 35.5 16 34 Q18 35.5 16 39 Z" fill="#E87AA0" />
              <path d="M13.5 38.5 Q12 36 14 35 Q15.5 36.5 13.5 38.5 Z" fill="#F2A0B5" />
              <path d="M18.5 38.5 Q20 36 18 35 Q16.5 36.5 18.5 38.5 Z" fill="#F2A0B5" />
              <circle cx="16" cy="38" r="1" fill="#E8B93C" />
              <path d="M40 33.5 Q38 30 40 28.5 Q42 30 40 33.5 Z" fill="#E87AA0" />
              <path d="M37.5 33 Q36 30.5 38 29.5 Q39.5 31 37.5 33 Z" fill="#F2A0B5" />
              <path d="M42.5 33 Q44 30.5 42 29.5 Q40.5 31 42.5 33 Z" fill="#F2A0B5" />
              <circle cx="40" cy="32.5" r="1" fill="#E8B93C" />
            </g>
            {/* reeds at the water's edge */}
            <g stroke={leafDark} strokeWidth="1.2" strokeLinecap="round">
              <line x1="7" y1="40" x2="6" y2="31" />
              <line x1="9.5" y1="41" x2="9" y2="33" />
              <line x1="52" y1="41" x2="53" y2="32" />
              <line x1="54" y1="40" x2="54.5" y2="34" />
            </g>
            <g fill="#8A6A42">
              <ellipse cx="6" cy="30" rx="1.2" ry="2.2" />
              <ellipse cx="53" cy="31" rx="1.2" ry="2.2" />
            </g>
            {/* ripples, softly pulsing */}
            <g className="otto-amb-pulse" style={pulseStyle}>
              <path d="M24 42 Q27 41 30 42 T36 42" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" strokeLinecap="round" />
              <path d="M12 46 Q15 45.2 18 46 T24 46" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.4" strokeLinecap="round" />
            </g>
          </g>
        )}
        {item.kind === "bagantemple" && (
          <g>
            {/* wider cast shadow for the brick temple */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* stepped brick base */}
            <rect x="8" y="50" width="44" height="5" rx="1" fill="#8A4436" />
            <rect x="12" y="45" width="36" height="5" rx="1" fill="#96543F" />
            {/* main hall: warm brick with a shaded right side */}
            <rect x="18" y="26" width="24" height="20" fill="#A8553F" />
            <rect x="38" y="26" width="4" height="20" fill="#7E3F2E" opacity="0.7" />
            <rect x="18.4" y="26.5" width="1.6" height="19" fill="#D98A6A" opacity="0.5" />
            {/* brick courses */}
            <path d="M18 31 L42 31 M18 36 L42 36 M18 41 L42 41" stroke="#7E3F2E" strokeWidth="0.8" opacity="0.5" fill="none" />
            {/* arched doorway + warm light inside */}
            <path d="M26 46 L26 36 Q26 32.5 30 32.5 Q34 32.5 34 36 L34 46 Z" fill="#5C2E22" />
            <path d="M28 46 L28 37 Q28 35 30 35 Q32 35 32 37 L32 46 Z" fill="#E8B93C" opacity="0.75" />
            {/* small windows flanking the door */}
            <rect x="20.5" y="33" width="3" height="4.5" fill="#5C2E22" />
            <rect x="36.5" y="33" width="3" height="4.5" fill="#5C2E22" />
            <rect x="20.5" y="33" width="3" height="1.6" fill="#FFE082" opacity="0.8" />
            <rect x="36.5" y="33" width="3" height="1.6" fill="#FFE082" opacity="0.8" />
            {/* receding upper tiers */}
            <rect x="23" y="18" width="14" height="8" fill="#96543F" />
            <rect x="34" y="18" width="3" height="8" fill="#7E3F2E" opacity="0.7" />
            <rect x="26" y="12" width="8" height="6" fill="#A8553F" />
            {/* tall tapering spire with rings + golden finial */}
            <path d="M27 12 L30 1 L33 12 Z" fill="#C97B5A" />
            <path d="M30 1 L33 12 L30.8 12 Z" fill="#96543F" opacity="0.7" />
            <path d="M28 9.5 L32 9.5 M28.6 7 L31.4 7" stroke="#7E3F2E" strokeWidth="0.8" opacity="0.6" />
            <circle cx="30" cy="1" r="1.5" fill="#E8B93C" />
            {/* a palm leaning by the temple wall */}
            <path d="M48 46 Q47 36 50 30" fill="none" stroke="#7A5C3E" strokeWidth="2" strokeLinecap="round" />
            <g fill={leaf} stroke="none">
              <path d="M50 30 Q44 26 41 29 Q46 30 50 30 Z" />
              <path d="M50 30 Q52 24 56 23 Q54 28 50 30 Z" />
              <path d="M50 30 Q56 28 58 31 Q54 31 50 30 Z" />
            </g>
          </g>
        )}
        {item.kind === "baganpagoda" && (
          <g>
            {/* wider cast shadow for the golden stupa */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* wide stepped base */}
            <rect x="8" y="50" width="44" height="5" rx="1" fill="#8A4436" />
            <rect x="12" y="45" width="36" height="5" rx="1" fill="#96543F" />
            <rect x="16" y="41" width="28" height="4" rx="1" fill="#A8553F" />
            {/* the golden bell dome */}
            <path d="M15 41 Q15 25 30 21 Q45 25 45 41 Z" fill="#D9A85F" />
            <path d="M30 21 Q45 25 45 41 L38 41 Q38 28 30 24 Z" fill="#B98F1F" opacity="0.6" />
            <path d="M17.5 36 Q19 27 28 23" fill="none" stroke="#F2D492" strokeWidth="1.6" opacity="0.8" strokeLinecap="round" />
            {/* moulded rings where the dome meets the base */}
            <path d="M15 41 Q30 38.5 45 41" fill="none" stroke="#8A4436" strokeWidth="1.4" opacity="0.6" />
            <path d="M16 38 Q30 35.5 44 38" fill="none" stroke="#B98F1F" strokeWidth="1" opacity="0.5" />
            {/* harmika + tapering spire rings */}
            <rect x="26.5" y="17" width="7" height="4" rx="1" fill="#C9964A" />
            <rect x="27.5" y="13.5" width="5" height="3.5" rx="1" fill="#D9A85F" />
            <rect x="28.3" y="10.5" width="3.4" height="3" rx="1" fill="#E8B93C" />
            <rect x="29" y="7.5" width="2" height="3" rx="0.8" fill="#D9A85F" />
            {/* umbrella finial: little cone + ball + point */}
            <path d="M26.5 7.5 L30 4 L33.5 7.5 Z" fill="#E8B93C" />
            <circle cx="30" cy="3.4" r="1.3" fill="#E8B93C" />
            <path d="M30 1 L30.9 3.4 L29.1 3.4 Z" fill="#E8B93C" />
            {/* tiny shrine niches at the foot of the dome */}
            <path d="M20 41 L20 37 Q20 35.5 22 35.5 Q24 35.5 24 37 L24 41 Z" fill="#5C2E22" />
            <path d="M36 41 L36 37 Q36 35.5 38 35.5 Q40 35.5 40 37 L40 41 Z" fill="#5C2E22" />
            <circle cx="22" cy="39" r="0.9" fill="#FFE082" opacity="0.9" />
            <circle cx="38" cy="39" r="0.9" fill="#FFE082" opacity="0.9" />
          </g>
        )}
        {item.kind === "acacia" && (
          <g>
            {/* wider cast shadow for the flat-top tree */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* trunk splitting into branches */}
            <path d="M28 54 L29 40 L22 30 M29 40 L30 36 M29 40 L38 29" fill="none" stroke="#7A5C3E" strokeWidth="3" strokeLinecap="round" />
            <path d="M29 40 L24 32 M29 40 L35 31" fill="none" stroke="#8B6A48" strokeWidth="2" strokeLinecap="round" />
            {/* lit left edge of the trunk */}
            <path d="M27.6 52 L28.4 42" stroke="#C89B6A" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
            {/* flat umbrella canopy, swaying very gently */}
            <g className="otto-amb-sway" style={swayStyle}>
              <path d="M4 24 Q30 12 56 24 Q56 30 30 31 Q4 30 4 24 Z" fill={`url(#otto-leaf-${uid})`} />
              {/* darker shaded underside of the canopy */}
              <path d="M8 27 Q30 33 52 27 Q52 30 30 31 Q8 30 8 27 Z" fill={leafDark} opacity="0.7" />
              {/* sunlit top-left wash on the flat crown */}
              <ellipse cx="22" cy="20" rx="14" ry="3.6" fill="#FFFFFF" opacity="0.22" />
              {/* foliage stipple across the crown */}
              <g fill={leafDark} opacity="0.5">
                <circle cx="14" cy="23" r="1.2" />
                <circle cx="26" cy="21" r="1.2" />
                <circle cx="36" cy="23" r="1.2" />
                <circle cx="46" cy="24" r="1.2" />
                <circle cx="20" cy="26" r="1" />
                <circle cx="42" cy="26" r="1" />
              </g>
              {/* a few hanging seed pods */}
              <g stroke="#8A6A42" strokeWidth="0.8" strokeLinecap="round">
                <line x1="18" y1="29" x2="18" y2="33" />
                <line x1="40" y1="29" x2="40" y2="33" />
              </g>
              <ellipse cx="18" cy="34" rx="1.4" ry="2.2" fill="#C9B48A" />
              <ellipse cx="40" cy="34" rx="1.4" ry="2.2" fill="#C9B48A" />
            </g>
            {/* dry grass tufts at the foot */}
            <g stroke="#B89A52" strokeWidth="1.2" strokeLinecap="round">
              <path d="M20 54 L18 49 M22 54 L22 48.5 M24 54 L26 49" fill="none" />
              <path d="M36 54 L34 49 M38 54 L38 48.5 M40 54 L42 49" fill="none" />
            </g>
          </g>
        )}
        {item.kind === "safarigiraffe" && (
          <g>
            {/* DECOR ONLY: a small muted giraffe, far in the
                background — no outfit, no face, never a findable
                figure. Flat side profile, facing left. */}
            {/* legs */}
            <g stroke="#B08A5A" strokeWidth="2.4" strokeLinecap="round">
              <line x1="24" y1="44" x2="23" y2="55" />
              <line x1="29" y1="44" x2="29" y2="55" />
              <line x1="40" y1="44" x2="41" y2="55" />
              <line x1="45" y1="44" x2="46" y2="55" />
            </g>
            {/* body + neck + head, one muted silhouette */}
            <path d="M20 44 Q18 34 26 32 L42 32 Q49 33 48 40 Q47 45 42 45 L26 45 Q21 45 20 44 Z" fill="#C9A06B" />
            <path d="M24 34 Q22 22 18 14 Q17 11 20 10 Q23 10 24 13 Q27 22 29 32 Z" fill="#C9A06B" />
            <path d="M16 12 Q14 8 17 6 Q20 5 21 8 Q22 11 19 13 Q17 13.5 16 12 Z" fill="#C9A06B" />
            {/* ossicones (horn knobs) + ears */}
            <line x1="17" y1="6" x2="16" y2="3.5" stroke="#B08A5A" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="20" y1="6" x2="20.5" y2="3.5" stroke="#B08A5A" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="16" cy="3" r="1.1" fill="#8A6A42" />
            <circle cx="20.5" cy="3" r="1.1" fill="#8A6A42" />
            <path d="M14 9 L11 8 L13.5 10.5 Z" fill="#B08A5A" />
            {/* mane ridge down the neck */}
            <path d="M24 13 Q26 20 28 30" fill="none" stroke="#8A6A42" strokeWidth="1.6" opacity="0.6" strokeLinecap="round" />
            {/* muted patch pattern, low contrast */}
            <g fill="#A8844C" opacity="0.45">
              <path d="M28 35 L33 34 L34 38 L29 39 Z" />
              <path d="M38 35 L43 34 L44 38 L39 39 Z" />
              <path d="M30 41 L35 40.5 L35 44 L30 44 Z" />
              <path d="M22 18 L25 17 L26 21 L23 22 Z" />
              <path d="M20 24 L23 23 L24 27 L21 28 Z" />
            </g>
            {/* tail with a dark tuft */}
            <path d="M48 36 Q50 42 49 48" fill="none" stroke="#B08A5A" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="49" cy="49.5" rx="1.4" ry="2.4" fill="#8A6A42" />
          </g>
        )}
        {item.kind === "safarizebra" && (
          <g>
            {/* DECOR ONLY: a small muted zebra, far in the
                background — no outfit, no face, never a findable
                figure. Flat side profile, facing right. */}
            {/* legs */}
            <g stroke="#B8B0A0" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="46" x2="17" y2="55" />
              <line x1="23" y1="46" x2="23" y2="55" />
              <line x1="38" y1="46" x2="39" y2="55" />
              <line x1="43" y1="46" x2="44" y2="55" />
            </g>
            {/* body + neck + head, one muted silhouette */}
            <path d="M13 46 Q11 36 19 34 L40 34 Q47 35 46 42 Q45 47 40 47 L19 47 Q14 47 13 46 Z" fill="#D9D2C4" />
            <path d="M40 36 Q44 28 48 22 Q50 19 47 17 Q44 16 42 19 Q39 26 37 34 Z" fill="#D9D2C4" />
            <path d="M46 20 Q48 15 51 14 Q54 14 54 17 Q54 20 51 21 L48 22 Q46 22 46 20 Z" fill="#D9D2C4" />
            {/* ears + short upright mane */}
            <path d="M48 16 L46 12.5 L49.5 14.5 Z" fill="#B8B0A0" />
            <path d="M51 15 L51.5 11.5 L53 14.5 Z" fill="#B8B0A0" />
            <path d="M42 19 Q44 24 42 30 Q40 35 38 35" fill="none" stroke="#8A8578" strokeWidth="2" opacity="0.55" strokeLinecap="round" />
            {/* muted stripes, low contrast */}
            <g stroke="#8A8578" strokeWidth="1.6" opacity="0.55" strokeLinecap="round">
              <path d="M18 35 Q17 40 18 45" fill="none" />
              <path d="M24 35 Q23 40 24 46" fill="none" />
              <path d="M30 35 Q29 40 30 46" fill="none" />
              <path d="M36 35 Q35 40 36 46" fill="none" />
              <path d="M42 35 Q41 40 42 46" fill="none" />
              <path d="M43 22 Q45 25 44 28" fill="none" />
              <path d="M45 19 Q47 22 46 25" fill="none" />
            </g>
            {/* tail with a dark tuft */}
            <path d="M13 38 Q10 43 11 49" fill="none" stroke="#B8B0A0" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="11" cy="50.5" rx="1.4" ry="2.4" fill="#8A8578" />
          </g>
        )}
        {item.kind === "iguazufalls" && (
          <g>
            {/* wider cast shadow for the great falls */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* rainforest rim along the cliff top */}
            <path d="M4 14 Q8 6 14 10 Q18 4 24 9 Q30 3 36 9 Q42 4 48 10 Q54 6 56 12 L56 16 L4 16 Z" fill={leaf} />
            <path d="M4 14 Q8 6 14 10 Q18 4 24 9 Q30 3 36 9 Q42 4 48 10 Q54 6 56 12" fill="none" stroke={leafDark} strokeWidth="1" opacity="0.5" />
            <circle cx="12" cy="8" r="2.4" fill={leafDark} opacity="0.7" />
            <circle cx="34" cy="6" r="2.6" fill={leafDark} opacity="0.7" />
            <circle cx="48" cy="8" r="2.2" fill={leafDark} opacity="0.7" />
            {/* the cliff rim the water pours over */}
            <rect x="4" y="15" width="52" height="4" rx="1.5" fill="#8A6A42" />
            <rect x="4" y="15" width="52" height="1.4" rx="0.7" fill="#B08A5A" opacity="0.8" />
            {/* horseshoe: the two side cliffs jut forward, darker */}
            <path d="M4 19 L14 19 L12 44 L4 44 Z" fill="#6B4F30" />
            <path d="M56 19 L46 19 L48 44 L56 44 Z" fill="#5C4429" />
            {/* falling water sheets in the recessed centre */}
            <g fill="#EAF6FB">
              <path d="M15 19 L21 19 L20 44 L15 44 Z" opacity="0.95" />
              <path d="M23 19 L29 19 L29 44 L23 44 Z" opacity="0.9" />
              <path d="M31 19 L37 19 L37 44 L31 44 Z" opacity="0.95" />
              <path d="M39 19 L45 19 L44 44 L39 44 Z" opacity="0.9" />
            </g>
            {/* water streaks + foam lines down the sheets */}
            <g stroke="#FFFFFF" strokeWidth="1.2" opacity="0.8" strokeLinecap="round">
              <line x1="18" y1="22" x2="18" y2="42" />
              <line x1="26" y1="22" x2="26" y2="42" />
              <line x1="34" y1="22" x2="34" y2="42" />
              <line x1="42" y1="22" x2="42" y2="42" />
            </g>
            <g stroke="#B8DCE8" strokeWidth="1" opacity="0.7" strokeLinecap="round">
              <line x1="20.5" y1="24" x2="20.5" y2="40" />
              <line x1="28.5" y1="24" x2="28.5" y2="40" />
              <line x1="36.5" y1="24" x2="36.5" y2="40" />
            </g>
            {/* plunge pool at the foot */}
            <ellipse cx="30" cy="48" rx="27" ry="6.5" fill={water} />
            <ellipse cx="30" cy="48" rx="27" ry="6.5" fill="none" stroke={waterDark} strokeWidth="1.2" opacity="0.6" />
            <ellipse cx="22" cy="46.5" rx="9" ry="2.4" fill="#FFFFFF" opacity="0.3" />
            {/* mist rising off the pool, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="20" cy="44" rx="10" ry="4" fill="#FFFFFF" opacity="0.55" />
              <ellipse cx="32" cy="42" rx="12" ry="4.6" fill="#FFFFFF" opacity="0.6" />
              <ellipse cx="43" cy="44" rx="9" ry="3.6" fill="#FFFFFF" opacity="0.5" />
              <circle cx="26" cy="38" r="2.6" fill="#FFFFFF" opacity="0.5" />
              <circle cx="36" cy="37" r="2.2" fill="#FFFFFF" opacity="0.45" />
            </g>
            {/* faint rainbow arcing through the mist */}
            <g fill="none" strokeLinecap="round" opacity="0.55">
              <path d="M14 44 Q30 26 46 44" stroke="#E8722A" strokeWidth="1.6" />
              <path d="M16.5 44 Q30 29 43.5 44" stroke="#E8B93C" strokeWidth="1.4" />
              <path d="M19 44 Q30 32 41 44" stroke="#3E9B4F" strokeWidth="1.2" />
            </g>
          </g>
        )}
        {item.kind === "fallsplatform" && (
          <g>
            {/* wooden viewing walkway over the river, by the falls */}
            {/* river water + mist below the deck */}
            <ellipse cx="30" cy="52" rx="27" ry="5" fill={water} opacity="0.9" />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="18" cy="50" rx="9" ry="2.8" fill="#FFFFFF" opacity="0.45" />
              <ellipse cx="42" cy="51" rx="8" ry="2.6" fill="#FFFFFF" opacity="0.4" />
            </g>
            {/* support posts down into the water */}
            <g fill="#6B4423">
              <rect x="12" y="40" width="3" height="14" rx="1" />
              <rect x="28" y="40" width="3" height="14" rx="1" />
              <rect x="45" y="40" width="3" height="14" rx="1" />
            </g>
            {/* the deck: planks with a lit top edge + shaded front */}
            <rect x="6" y="34" width="48" height="7" rx="1.5" fill="#B08D5F" />
            <rect x="6" y="34" width="48" height="2" rx="1" fill="#D9BE8A" opacity="0.8" />
            <rect x="6" y="39" width="48" height="2" rx="1" fill="#7A5C3E" opacity="0.6" />
            <path d="M14 34 L14 41 M22 34 L22 41 M30 34 L30 41 M38 34 L38 41 M46 34 L46 41" stroke="#8B5A2B" strokeWidth="0.9" opacity="0.6" />
            {/* railing posts + top rail */}
            <g stroke="#7A5C3E" strokeWidth="1.8" strokeLinecap="round">
              <line x1="9" y1="34" x2="9" y2="24" />
              <line x1="20" y1="34" x2="20" y2="24" />
              <line x1="31" y1="34" x2="31" y2="24" />
              <line x1="42" y1="34" x2="42" y2="24" />
              <line x1="51" y1="34" x2="51" y2="24" />
            </g>
            <line x1="7" y1="24" x2="53" y2="24" stroke="#8B5A2B" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="7" y1="24" x2="53" y2="24" stroke="#D9BE8A" strokeWidth="1" opacity="0.5" strokeLinecap="round" />
            <line x1="7" y1="29" x2="53" y2="29" stroke="#8B5A2B" strokeWidth="1.2" opacity="0.7" />
            {/* stairs stepping down at the right end */}
            <g fill="#B08D5F">
              <rect x="50" y="41" width="7" height="3" rx="0.8" />
              <rect x="52" y="44" width="6" height="3" rx="0.8" />
              <rect x="54" y="47" width="5" height="3" rx="0.8" />
            </g>
            {/* a fern growing by the walkway */}
            <g stroke={leaf} strokeWidth="1.2" strokeLinecap="round" fill="none">
              <path d="M8 34 Q4 28 6 22" />
              <path d="M8 34 Q8 27 10 21" />
              <path d="M8 34 Q12 28 13 23" />
            </g>
          </g>
        )}
        {item.kind === "boat" && (
          <g>
            {/* hull with plank lines */}
            <path d="M8 40 L52 40 L44 54 L16 54 Z" fill={`url(#otto-wood-${uid})`} />
            {/* shaded right side of the hull (light from top-left) */}
            <path d="M40 40 L52 40 L44 54 L38 54 Z" fill="#7A4E24" opacity="0.45" />
            <path d="M10 45 L50 45 M13 50 L47 50" stroke="#6B4423" strokeWidth="1" opacity="0.7" />
            {/* wavy wood-grain lines following the hull */}
            <path d="M12 44 Q30 47 48 44 M14 48 Q30 51 46 48 M17 52 Q30 54 43 52" fill="none" stroke="#6B4423" strokeWidth="1" opacity="0.5" />
            <path d="M8 40 L52 40 L50 43 L10 43 Z" fill="#A9743F" />
            <line x1="8" y1="40" x2="52" y2="40" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            <line x1="30" y1="40" x2="30" y2="12" stroke="#7A5C3E" strokeWidth="3" strokeLinecap="round" />
            <path d="M30 14 L30 38 L47 38 Z" fill="#FFFFFF" />
            <path d="M30 14 L30 38 L47 38 Z" fill="none" stroke="#C9D6DF" strokeWidth="1" />
            <path d="M30 20 L40 35" stroke="#E8EEF2" strokeWidth="1" />
            <path d="M30 16 L30 38 L38 38 Z" fill="#E8EEF2" opacity="0.5" />
            {/* jib sail in front of the mast + rigging lines */}
            <path d="M30 16 L30 38 L15 38 Z" fill="#F4F8FA" />
            <path d="M30 16 L30 38 L15 38 Z" fill="none" stroke="#C9D6DF" strokeWidth="1" />
            <path d="M30 18 L20 35" stroke="#E8EEF2" strokeWidth="1" />
            <path d="M30 12 L52 40 M30 12 L8 40" stroke="#8B8F94" strokeWidth="0.8" opacity="0.6" />
            {/* cargo: a crate and a barrel riding in the hull */}
            <rect x="34" y="33" width="8" height="7" rx="1" fill="#B08D5F" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M34 33 L42 40 M42 33 L34 40" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M17 33 Q16 36.5 17 40 L22 40 Q23 36.5 22 33 Z" fill="#A9743F" />
            <path d="M16.8 36.5 Q19.5 37.5 22.2 36.5" fill="none" stroke="#37474F" strokeWidth="1" />
            {/* little flag, waving gently from its hoist */}
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 12 L38 14.5 L30 17 Z" fill="#D64541" />
            </g>
            {/* water line + ripples, softly pulsing */}
            <g className="otto-amb-pulse" style={pulseStyle}>
              <path d="M6 56 Q12 54 18 56 T30 56 T42 56 T54 56" fill="none" stroke={water} strokeWidth="1.5" opacity="0.7" strokeLinecap="round" />
              <path d="M14 58.5 Q20 57.5 26 58.5 T38 58.5 T50 58.5" fill="none" stroke={water} strokeWidth="1" opacity="0.4" strokeLinecap="round" />
              <path d="M22 59.4 Q27 58.6 32 59.4 T42 59.4" fill="none" stroke={water} strokeWidth="0.8" opacity="0.25" strokeLinecap="round" />
            </g>
          </g>
        )}
        {item.kind === "oldtownwall" && (
          <g>
            {/* Dubrovnik city wall: crenellated stone wall + round tower */}
            <rect x="4" y="36" width="38" height="19" fill={`url(#otto-stone-${uid})`} />
            {/* stone block joints */}
            <path d="M4 42 L42 42 M4 48 L42 48" stroke="#8A9198" strokeWidth="0.8" opacity="0.6" />
            <path d="M12 36 L12 42 M24 42 L24 48 M36 36 L36 42 M18 48 L18 55 M30 48 L30 55" stroke="#8A9198" strokeWidth="0.8" opacity="0.5" />
            {/* crenellations along the wall top */}
            <g fill={`url(#otto-stone-${uid})`}>
              <rect x="5" y="31" width="5" height="5" />
              <rect x="14" y="31" width="5" height="5" />
              <rect x="23" y="31" width="5" height="5" />
              <rect x="32" y="31" width="5" height="5" />
            </g>
            {/* arched gate in the wall */}
            <path d="M18 55 L18 46 Q22 42 26 46 L26 55 Z" fill="#5C4A33" />
            <path d="M18 46 Q22 42 26 46" fill="none" stroke="#8A9198" strokeWidth="1" opacity="0.7" />
            {/* lit left edge + shaded right side of the wall */}
            <rect x="4" y="36" width="1.6" height="19" fill="#FFFFFF" opacity="0.25" />
            <rect x="40" y="36" width="2" height="19" fill="#6B7280" opacity="0.4" />
            {/* round tower, rising above the wall */}
            <rect x="40" y="14" width="16" height="41" rx="3" fill={`url(#otto-stone-${uid})`} />
            <path d="M40 20 L56 20 M40 28 L56 28 M40 44 L56 44" stroke="#8A9198" strokeWidth="0.8" opacity="0.5" />
            {/* tower crenellations */}
            <g fill={`url(#otto-stone-${uid})`}>
              <rect x="40" y="9" width="4" height="5" />
              <rect x="46" y="9" width="4" height="5" />
              <rect x="52" y="9" width="4" height="5" />
            </g>
            {/* tower shading: lit left curve, shaded right side */}
            <rect x="40" y="14" width="2.5" height="41" rx="1.2" fill="#FFFFFF" opacity="0.28" />
            <rect x="52" y="14" width="4" height="41" rx="2" fill="#6B7280" opacity="0.45" />
            {/* arrow slits + a small warm window */}
            <rect x="47" y="22" width="2" height="6" rx="1" fill="#3A3F45" />
            <rect x="47" y="34" width="2" height="6" rx="1" fill="#3A3F45" />
            <path d="M45 50 L45 45 Q48 42 51 45 L51 50 Z" fill="#FFE082" opacity="0.9" />
            {/* little flag on the tower, waving gently */}
            <line x1="48" y1="9" x2="48" y2="3" stroke="#6B4423" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M48 3 L55 4.8 L48 6.6 Z" fill="#C25B4A" />
            </g>
          </g>
        )}
        {item.kind === "dubbell" && (
          <g>
            {/* Dubrovnik bell tower: stone shaft, arched belfry, pyramid roof */}
            <rect x="20" y="52" width="20" height="3" rx="1" fill="#9AA5AD" />
            <rect x="23" y="12" width="14" height="40" fill={`url(#otto-wall-${uid})`} />
            <path d="M23 22 L37 22 M23 42 L37 42" stroke="#C9B48A" strokeWidth="0.8" opacity="0.7" />
            {/* lit left edge + shaded right side */}
            <rect x="23" y="12" width="2" height="40" fill="#FFFFFF" opacity="0.3" />
            <rect x="34.5" y="12" width="2.5" height="40" fill="#8A7A5C" opacity="0.45" />
            {/* belfry arches with tiny bells */}
            <path d="M25 24 L25 16 Q27.5 13.5 30 16 L30 24 Z" fill="#5C4A33" />
            <path d="M30 24 L30 16 Q32.5 13.5 35 16 L35 24 Z" fill="#5C4A33" />
            <circle cx="27.5" cy="21" r="1.6" fill="#E8B93C" />
            <circle cx="32.5" cy="21" r="1.6" fill="#E8B93C" />
            {/* clock face */}
            <circle cx="30" cy="33" r="5.5" fill="#FFF8E1" stroke="#8A7A5C" strokeWidth="1" />
            <path d="M30 33 L30 29.5 M30 33 L33 34" stroke="#3A3F45" strokeWidth="1" strokeLinecap="round" />
            {/* arched doorway */}
            <path d="M26 52 L26 45 Q30 41.5 34 45 L34 52 Z" fill="#6B4423" />
            {/* pyramid roof in terracotta, lit on the sun side */}
            <path d="M20 12 L30 2 L40 12 Z" fill={roof} />
            <path d="M20 12 L30 2 L30 12 Z" fill="#FFFFFF" opacity="0.22" />
            <path d="M30 2 L40 12 L35 12 Z" fill={roofSide} opacity="0.5" />
            <circle cx="30" cy="2" r="1.4" fill="#E8B93C" />
          </g>
        )}
        {item.kind === "dubcannon" && (
          <g>
            {/* old cannon on a stone platform, guarding the wall */}
            <rect x="6" y="50" width="48" height="5" rx="1" fill={`url(#otto-stone-${uid})`} />
            <rect x="6" y="50" width="48" height="1.2" fill="#FFFFFF" opacity="0.25" />
            {/* wooden carriage */}
            <path d="M18 50 L24 36 L38 36 L42 50 Z" fill={`url(#otto-wood-${uid})`} />
            <rect x="36" y="36" width="3" height="14" fill="#5C3D1E" opacity="0.5" />
            {/* barrel, angled up to the right */}
            <line x1="14" y1="38" x2="46" y2="24" stroke="#4A4A4A" strokeWidth="7" strokeLinecap="round" />
            <line x1="15" y1="36.5" x2="45" y2="22.5" stroke="#8A9198" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
            <circle cx="46" cy="24" r="4.2" fill="#3A3F45" />
            <circle cx="46" cy="24" r="2" fill="#1F2226" />
            <circle cx="14" cy="38" r="3.4" fill="#3A3F45" />
            {/* big spoked wheel */}
            <circle cx="28" cy="44" r="8.5" fill="none" stroke="#7A4E24" strokeWidth="2.4" />
            <circle cx="28" cy="44" r="2" fill="#7A4E24" />
            <g stroke="#7A4E24" strokeWidth="1.4">
              <line x1="28" y1="35.5" x2="28" y2="52.5" />
              <line x1="19.5" y1="44" x2="36.5" y2="44" />
              <line x1="22" y1="38" x2="34" y2="50" />
              <line x1="34" y1="38" x2="22" y2="50" />
            </g>
            {/* cannonballs stacked by the carriage */}
            <circle cx="48" cy="48" r="2.6" fill="#3A3F45" />
            <circle cx="51" cy="48" r="2.6" fill="#3A3F45" />
            <circle cx="49.5" cy="44.5" r="2.6" fill="#4A4A4A" />
            <circle cx="47.2" cy="47.2" r="0.7" fill="#FFFFFF" opacity="0.5" />
          </g>
        )}
        {item.kind === "ricehut" && (
          <g>
            {/* Banaue rice hut on stilts, steep thatched roof */}
            <g fill={`url(#otto-wood-${uid})`}>
              <rect x="15" y="40" width="3" height="15" />
              <rect x="25" y="40" width="3" height="15" />
              <rect x="32" y="40" width="3" height="15" />
              <rect x="42" y="40" width="3" height="15" />
            </g>
            <rect x="43.5" y="40" width="1.5" height="15" fill="#5C3D1E" opacity="0.5" />
            {/* cross-brace between the stilts */}
            <path d="M15 46 L45 46" stroke="#7A4E24" strokeWidth="1.6" />
            {/* hut body: woven bamboo */}
            <rect x="12" y="26" width="36" height="14" fill="#C9A86B" />
            <path d="M12 30 L48 30 M12 34 L48 34 M12 38 L48 38" stroke="#A8854D" strokeWidth="0.8" opacity="0.7" />
            <path d="M20 26 L20 40 M28 26 L28 40 M36 26 L36 40" stroke="#A8854D" strokeWidth="0.8" opacity="0.5" />
            <rect x="12" y="26" width="1.6" height="14" fill="#FFFFFF" opacity="0.25" />
            <rect x="46" y="26" width="2" height="14" fill="#8A6B3F" opacity="0.5" />
            {/* window + door */}
            <rect x="16" y="29" width="7" height="7" rx="1" fill="#5C4A33" />
            <path d="M19.5 29 L19.5 36 M16 32.5 L23 32.5" stroke="#C9A86B" strokeWidth="0.8" />
            <rect x="36" y="29" width="8" height="11" rx="1" fill="#8B5A2B" />
            <circle cx="42" cy="34.5" r="0.8" fill="#E8B93C" />
            {/* steep thatched roof, lit on the sun side */}
            <path d="M6 26 L30 4 L54 26 Z" fill="#8B5A2B" />
            <path d="M6 26 L30 4 L30 26 Z" fill="#A9743F" opacity="0.85" />
            <path d="M30 4 L54 26 L46 26 Z" fill="#6B4423" opacity="0.6" />
            <g stroke="#6B4423" strokeWidth="0.9" opacity="0.6">
              <path d="M14 22 L30 8 M20 24 L30 12 M40 24 L30 12 M46 22 L30 8" />
            </g>
            <path d="M6 26 L54 26" stroke="#5C3D1E" strokeWidth="1.4" />
            <circle cx="30" cy="4" r="1.6" fill="#C9A86B" />
            {/* ladder up to the door */}
            <path d="M38 55 L41 40 M43 55 L44.5 40" stroke="#7A4E24" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M38.8 51 L43.4 51 M39.4 47 L43.8 47 M40 43 L44.2 43" stroke="#7A4E24" strokeWidth="1.2" />
          </g>
        )}
        {item.kind === "ricegranary" && (
          <g>
            {/* small granary hut on short stilts, pyramid thatch roof */}
            <g fill={`url(#otto-wood-${uid})`}>
              <rect x="19" y="44" width="3" height="11" />
              <rect x="27" y="44" width="3" height="11" />
              <rect x="33" y="44" width="3" height="11" />
              <rect x="39" y="44" width="3" height="11" />
            </g>
            {/* square body with cross-bracing */}
            <rect x="16" y="32" width="28" height="12" fill="#D9B878" />
            <path d="M16 32 L44 44 M44 32 L16 44" stroke="#A8854D" strokeWidth="1.4" opacity="0.8" />
            <rect x="16" y="32" width="1.6" height="12" fill="#FFFFFF" opacity="0.25" />
            <rect x="42" y="32" width="2" height="12" fill="#8A6B3F" opacity="0.5" />
            {/* round gable vent */}
            <circle cx="30" cy="38" r="2.6" fill="#5C4A33" />
            <circle cx="30" cy="38" r="1.2" fill="#2E2620" />
            {/* pyramid thatch roof */}
            <path d="M10 32 L30 14 L50 32 Z" fill="#7A4E24" />
            <path d="M10 32 L30 14 L30 32 Z" fill="#A9743F" opacity="0.85" />
            <path d="M30 14 L50 32 L42 32 Z" fill="#5C3D1E" opacity="0.6" />
            <g stroke="#5C3D1E" strokeWidth="0.9" opacity="0.6">
              <path d="M18 28 L30 18 M42 28 L30 18 M24 30 L30 22 M36 30 L30 22" />
            </g>
            <path d="M10 32 L50 32" stroke="#5C3D1E" strokeWidth="1.4" />
            <circle cx="30" cy="13" r="1.8" fill="#E8B93C" />
            {/* rice bundles drying under the hut */}
            <g fill="#E8B93C">
              <ellipse cx="24" cy="49" rx="2.4" ry="3.4" />
              <ellipse cx="36" cy="49" rx="2.4" ry="3.4" />
            </g>
            <path d="M24 45.6 L24 52.4 M36 45.6 L36 52.4" stroke="#B98F1F" strokeWidth="0.8" />
          </g>
        )}
        {item.kind === "ricepalm" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* tall palm, fronds swaying gently */}
            <path d="M28 55 Q30 42 30 28" fill="none" stroke={`url(#otto-wood-${uid})`} strokeWidth="4.5" strokeLinecap="round" />
            <path d="M27 50 L31 50 M27.5 44 L31.5 44 M28 38 L32 38" stroke="#6B4423" strokeWidth="0.9" opacity="0.6" />
            <path d="M30 28 C22 14 12 12 4 16 C12 18 22 22 30 28 Z" fill={`url(#otto-leaf-${uid})`} />
            <path d="M30 28 C38 14 48 12 56 16 C48 18 38 22 30 28 Z" fill={leaf} />
            <path d="M30 28 C20 20 10 22 4 30 C12 28 22 28 30 29 Z" fill={leafDark} />
            <path d="M30 28 C40 20 50 22 56 30 C48 28 38 28 30 29 Z" fill={leaf} />
            <path d="M30 28 C26 16 26 8 30 4 C34 8 34 16 30 28 Z" fill={leaf} />
            <path d="M30 28 C28 20 24 34 22 40 C26 36 28 32 30 29 Z" fill={leafDark} opacity="0.9" />
            {/* shaded underside of the right fronds (light from top-left) */}
            <path d="M30 28 C38 14 48 12 56 16 C48 18 38 22 30 28 Z" fill={leafDark} opacity="0.3" />
            {/* coconuts at the crown */}
            <circle cx="27" cy="29" r="2.4" fill="#7A4E24" />
            <circle cx="32.5" cy="28.5" r="2.4" fill="#8B5A2B" />
            <circle cx="30" cy="31" r="2" fill="#6B4423" />
          </g>
        )}
        {item.kind === "twintowers" && (
          <g>
            {/* Petronas Twin Towers with the skybridge */}
            <rect x="8" y="53" width="44" height="2.5" rx="1" fill="#9AA5AD" />
            {/* left tower: stepped shaft + spire */}
            <rect x="11" y="16" width="14" height="37" fill={`url(#otto-stone-${uid})`} />
            <rect x="13" y="10" width="10" height="6" fill={`url(#otto-stone-${uid})`} />
            <rect x="15" y="6" width="6" height="4" fill="#C7CDD2" />
            <path d="M18 6 L16.5 1 L19.5 1 Z" fill="#8A9198" />
            {/* right tower: stepped shaft + spire */}
            <rect x="35" y="16" width="14" height="37" fill={`url(#otto-stone-${uid})`} />
            <rect x="37" y="10" width="10" height="6" fill={`url(#otto-stone-${uid})`} />
            <rect x="39" y="6" width="6" height="4" fill="#C7CDD2" />
            <path d="M42 6 L40.5 1 L43.5 1 Z" fill="#8A9198" />
            {/* vertical rib lines on both shafts */}
            <g stroke="#8A9198" strokeWidth="0.8" opacity="0.6">
              <path d="M15 18 L15 52 M21 18 L21 52 M39 18 L39 52 M45 18 L45 52" />
            </g>
            {/* window dots, some warm-lit */}
            <g fill="#BFE0F0" opacity="0.85">
              <rect x="13" y="20" width="2" height="2" /><rect x="19" y="20" width="2" height="2" />
              <rect x="13" y="27" width="2" height="2" /><rect x="19" y="27" width="2" height="2" />
              <rect x="13" y="34" width="2" height="2" /><rect x="19" y="34" width="2" height="2" />
              <rect x="37" y="20" width="2" height="2" /><rect x="43" y="20" width="2" height="2" />
              <rect x="37" y="27" width="2" height="2" /><rect x="43" y="27" width="2" height="2" />
              <rect x="37" y="34" width="2" height="2" /><rect x="43" y="34" width="2" height="2" />
            </g>
            <rect x="19" y="41" width="2" height="2" fill="#FFE082" opacity="0.9" />
            <rect x="43" y="41" width="2" height="2" fill="#FFE082" opacity="0.9" />
            {/* lit left edges + shaded right sides */}
            <rect x="11" y="16" width="1.8" height="37" fill="#FFFFFF" opacity="0.35" />
            <rect x="35" y="16" width="1.8" height="37" fill="#FFFFFF" opacity="0.35" />
            <rect x="23" y="16" width="2" height="37" fill="#6B7280" opacity="0.45" />
            <rect x="47" y="16" width="2" height="37" fill="#6B7280" opacity="0.45" />
            {/* skybridge between the towers */}
            <rect x="25" y="30" width="10" height="5" fill="#DCE6EC" />
            <rect x="25" y="30" width="10" height="1.4" fill="#FFFFFF" opacity="0.5" />
            <path d="M25 35 L30 38 L35 35" fill="none" stroke="#8A9198" strokeWidth="1" />
            {/* little palms at the base */}
            <circle cx="9" cy="51" r="2.6" fill={leaf} />
            <circle cx="51" cy="51" r="2.6" fill={leaf} />
            <circle cx="9" cy="50" r="1.2" fill={leafDark} />
            <circle cx="51" cy="50" r="1.2" fill={leafDark} />
          </g>
        )}
        {item.kind === "petpalm" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* tropical palm with a full crown and flower cluster */}
            <path d="M31 55 Q29 42 28 26" fill="none" stroke={`url(#otto-wood-${uid})`} strokeWidth="4.5" strokeLinecap="round" />
            <path d="M28.5 50 L32.5 50 M28 44 L32 44 M27.5 38 L31.5 38" stroke="#6B4423" strokeWidth="0.9" opacity="0.6" />
            {/* broad fronds */}
            <path d="M28 26 C20 12 10 10 2 14 C10 16 20 20 28 26 Z" fill={`url(#otto-leaf-${uid})`} />
            <path d="M28 26 C36 12 46 10 54 14 C46 16 36 20 28 26 Z" fill={leaf} />
            <path d="M28 26 C18 18 8 20 2 28 C10 26 20 26 28 27 Z" fill={leafDark} />
            <path d="M28 26 C38 18 48 20 54 28 C46 26 36 26 28 27 Z" fill={leaf} />
            <path d="M28 26 C24 14 24 6 28 2 C32 6 32 14 28 26 Z" fill={leaf} />
            <path d="M28 26 C26 18 20 32 18 38 C22 34 26 30 28 27 Z" fill={leafDark} opacity="0.9" />
            <path d="M28 26 C30 18 36 32 38 38 C34 34 30 30 28 27 Z" fill={leafDark} opacity="0.9" />
            {/* sunlit tips on the upper-left fronds */}
            <path d="M28 26 C20 12 10 10 2 14 C10 16 20 20 28 26 Z" fill="#FFFFFF" opacity="0.12" />
            {/* red flower cluster at the crown */}
            <g fill="#D64541">
              <circle cx="25" cy="28" r="1.8" />
              <circle cx="30" cy="29" r="1.8" />
              <circle cx="27.5" cy="31" r="1.6" />
            </g>
            <circle cx="32" cy="27" r="2.2" fill="#8B5A2B" />
          </g>
        )}
        {item.kind === "petfountain" && (
          <g>
            {/* modern fountain: wide basin, arcing jets */}
            <g className="otto-amb-pulse-soft" style={pulseStyle} fill="none" stroke={water} strokeLinecap="round">
              <path d="M30 38 Q18 28 12 44" strokeWidth="1.6" opacity="0.8" />
              <path d="M30 38 Q42 28 48 44" strokeWidth="1.6" opacity="0.8" />
              <path d="M30 38 Q24 26 22 40" strokeWidth="1.2" opacity="0.6" />
              <path d="M30 38 Q36 26 38 40" strokeWidth="1.2" opacity="0.6" />
              <path d="M30 38 L30 26" strokeWidth="1.8" opacity="0.85" />
            </g>
            <circle cx="30" cy="25" r="1.8" fill={water} className="otto-amb-pulse-soft" style={pulseStyle} />
            <circle cx="12" cy="44" r="1.3" fill={water} opacity="0.7" />
            <circle cx="48" cy="44" r="1.3" fill={water} opacity="0.7" />
            {/* slim centre column + top disc */}
            <rect x="28" y="38" width="4" height="10" fill="#9AA5AD" />
            <rect x="31" y="38" width="1" height="10" fill="#7E8890" opacity="0.6" />
            <ellipse cx="30" cy="38" rx="6" ry="2" fill="#B9C2C8" />
            <ellipse cx="30" cy="37.6" rx="4" ry="1.3" fill={water} opacity="0.9" />
            {/* wide basin: stone rim + water */}
            <ellipse cx="30" cy="50" rx="25" ry="6" fill={`url(#otto-stone-${uid})`} />
            <ellipse cx="30" cy="49.4" rx="21" ry="4.4" fill={`url(#otto-water-${uid})`} />
            <path d="M12 49.4 Q30 52.5 48 49.4" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" />
            {/* shaded right rim (light from top-left) */}
            <path d="M30 44 A25 6 0 0 1 55 50 L51 50 A21 4.4 0 0 0 30 45.6 Z" fill="#7E8890" opacity="0.5" />
            {/* ripple ring on the water */}
            <ellipse cx="30" cy="49.4" rx="12" ry="2.4" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.4" className="otto-amb-pulse" style={pulseStyle} />
          </g>
        )}
        {item.kind === "boatbuilding" && (
          <g>
            {/* Marina Bay Sands: three towers under a boat-shaped roof */}
            <rect x="7" y="24" width="11" height="31" fill={`url(#otto-stone-${uid})`} />
            <rect x="24" y="24" width="12" height="31" fill={`url(#otto-stone-${uid})`} />
            <rect x="42" y="24" width="11" height="31" fill={`url(#otto-stone-${uid})`} />
            {/* window grids */}
            <g fill="#BFE0F0" opacity="0.8">
              <rect x="9" y="28" width="2" height="2" /><rect x="13" y="28" width="2" height="2" />
              <rect x="9" y="34" width="2" height="2" /><rect x="13" y="34" width="2" height="2" />
              <rect x="9" y="40" width="2" height="2" /><rect x="13" y="40" width="2" height="2" />
              <rect x="26" y="28" width="2" height="2" /><rect x="31" y="28" width="2" height="2" />
              <rect x="26" y="34" width="2" height="2" /><rect x="31" y="34" width="2" height="2" />
              <rect x="26" y="40" width="2" height="2" /><rect x="31" y="40" width="2" height="2" />
              <rect x="44" y="28" width="2" height="2" /><rect x="48" y="28" width="2" height="2" />
              <rect x="44" y="34" width="2" height="2" /><rect x="48" y="34" width="2" height="2" />
              <rect x="44" y="40" width="2" height="2" /><rect x="48" y="40" width="2" height="2" />
            </g>
            <rect x="13" y="46" width="2" height="2" fill="#FFE082" opacity="0.9" />
            <rect x="31" y="46" width="2" height="2" fill="#FFE082" opacity="0.9" />
            <rect x="48" y="46" width="2" height="2" fill="#FFE082" opacity="0.9" />
            {/* lit left edges + shaded right sides */}
            <rect x="7" y="24" width="1.6" height="31" fill="#FFFFFF" opacity="0.35" />
            <rect x="24" y="24" width="1.6" height="31" fill="#FFFFFF" opacity="0.35" />
            <rect x="42" y="24" width="1.6" height="31" fill="#FFFFFF" opacity="0.35" />
            <rect x="16.4" y="24" width="1.6" height="31" fill="#6B7280" opacity="0.45" />
            <rect x="34.4" y="24" width="1.6" height="31" fill="#6B7280" opacity="0.45" />
            <rect x="51.4" y="24" width="1.6" height="31" fill="#6B7280" opacity="0.45" />
            {/* the boat roof: deck + curved hull, bow pointing right */}
            <path d="M3 18 L58 14 L54 22 Q30 26 6 22 Z" fill="#E8EEF2" />
            <path d="M3 18 L58 14 L54 22 Q30 26 6 22 Z" fill="none" stroke="#B8C4CC" strokeWidth="1" />
            <path d="M6 22 Q30 26 54 22" fill="none" stroke="#8A9198" strokeWidth="1" opacity="0.6" />
            {/* deck railing + pool shimmer on the roof */}
            <path d="M8 17.5 L52 14.6" stroke="#8A9198" strokeWidth="0.8" opacity="0.6" />
            <path d="M12 18.5 Q20 17 28 17.8 T44 16.6" fill="none" stroke={water} strokeWidth="1.4" opacity="0.7" />
            {/* warm windows glowing under the boat roof */}
            <rect x="20" y="19" width="3" height="3" fill="#FFE082" opacity="0.9" />
            <rect x="38" y="18.5" width="3" height="3" fill="#FFE082" opacity="0.9" />
            {/* palms at the base */}
            <circle cx="5" cy="52" r="2.4" fill={leaf} />
            <circle cx="55" cy="52" r="2.4" fill={leaf} />
          </g>
        )}
        {item.kind === "supertree" && (
          <g>
            {/* Gardens by the Bay supertree: tall trunk, wide canopy, lights */}
            <path d="M22 55 L26 44 L34 44 L38 55 Z" fill="#8A7A6A" />
            <path d="M34 44 L38 55 L35 55 L32 44 Z" fill="#6B5E50" opacity="0.6" />
            {/* trunk with vertical ribs */}
            <rect x="26" y="16" width="8" height="28" fill="#9A8A76" />
            <path d="M28.5 16 L28.5 44 M31 16 L31 44 M33 16 L33 44" stroke="#7A6A56" strokeWidth="0.9" opacity="0.7" />
            <rect x="26" y="16" width="1.6" height="28" fill="#FFFFFF" opacity="0.25" />
            <rect x="32.4" y="16" width="1.6" height="28" fill="#5C5044" opacity="0.5" />
            {/* hanging vines from the canopy */}
            <g stroke={leafDark} strokeWidth="1" opacity="0.8">
              <line x1="12" y1="14" x2="12" y2="22" />
              <line x1="20" y1="15" x2="20" y2="24" />
              <line x1="40" y1="15" x2="40" y2="24" />
              <line x1="48" y1="14" x2="48" y2="22" />
            </g>
            {/* wide canopy disc */}
            <ellipse cx="30" cy="11" rx="26" ry="7" fill="#6B5A8A" />
            <ellipse cx="30" cy="9.5" rx="26" ry="7" fill="#7A6A9A" />
            <ellipse cx="30" cy="9.5" rx="18" ry="4.5" fill={leafDark} opacity="0.7" />
            {/* radial ribs on the canopy */}
            <g stroke="#4A3E66" strokeWidth="0.9" opacity="0.7">
              <path d="M30 9.5 L8 8 M30 9.5 L14 13 M30 9.5 L46 13 M30 9.5 L52 8 M30 9.5 L30 3" />
            </g>
            {/* canopy rim lights, gently pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <circle cx="10" cy="9" r="1.4" fill="#E87AA0" />
              <circle cx="22" cy="13" r="1.4" fill="#7EC8E3" />
              <circle cx="30" cy="14" r="1.4" fill="#FFE082" />
              <circle cx="38" cy="13" r="1.4" fill="#E87AA0" />
              <circle cx="50" cy="9" r="1.4" fill="#7EC8E3" />
            </g>
            {/* soft glow under the canopy */}
            <ellipse cx="30" cy="16" rx="16" ry="3" fill={`url(#otto-glow-${uid})`} opacity="0.6" />
          </g>
        )}
        {item.kind === "sgflyer" && (
          <g>
            {/* Singapore Flyer: sleek white observation wheel */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* base + pylon + angled supports (static) */}
            <rect x="10" y="53" width="40" height="2.6" rx="1.3" fill="#9AA5AD" />
            <rect x="28.5" y="30" width="3" height="23" fill="#B8C4CC" />
            <path d="M30 30 L16 53 M30 30 L44 53" stroke="#B8C4CC" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M30 30 L16 53" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.5" />
            {/* the wheel — slowly rotating; round capsules stay upright */}
            <g className="otto-amb-spin-slow" style={spinStyle}>
              <circle cx="30" cy="26" r="20" fill="none" stroke="#E8EEF2" strokeWidth="2.4" />
              <circle cx="30" cy="26" r="16" fill="none" stroke="#C9D6DF" strokeWidth="1" opacity="0.7" />
              <g stroke="#9AA5AD" strokeWidth="1.1">
                <line x1="30" y1="26" x2="50" y2="26" />
                <line x1="30" y1="26" x2="44.1" y2="11.9" />
                <line x1="30" y1="26" x2="30" y2="6" />
                <line x1="30" y1="26" x2="15.9" y2="11.9" />
                <line x1="30" y1="26" x2="10" y2="26" />
                <line x1="30" y1="26" x2="15.9" y2="40.1" />
                <line x1="30" y1="26" x2="30" y2="46" />
                <line x1="30" y1="26" x2="44.1" y2="40.1" />
              </g>
              {/* round capsules, white with blue windows */}
              <g fill="#FFFFFF" stroke="#2E7FC2" strokeWidth="0.8">
                <circle cx="50" cy="26" r="3.2" />
                <circle cx="44.1" cy="11.9" r="3.2" />
                <circle cx="30" cy="6" r="3.2" />
                <circle cx="15.9" cy="11.9" r="3.2" />
                <circle cx="10" cy="26" r="3.2" />
                <circle cx="15.9" cy="40.1" r="3.2" />
                <circle cx="30" cy="46" r="3.2" />
                <circle cx="44.1" cy="40.1" r="3.2" />
              </g>
              <g fill="#7EC8E3" opacity="0.9">
                <circle cx="50" cy="26" r="1.4" />
                <circle cx="44.1" cy="11.9" r="1.4" />
                <circle cx="30" cy="6" r="1.4" />
                <circle cx="15.9" cy="11.9" r="1.4" />
                <circle cx="10" cy="26" r="1.4" />
                <circle cx="15.9" cy="40.1" r="1.4" />
                <circle cx="30" cy="46" r="1.4" />
                <circle cx="44.1" cy="40.1" r="1.4" />
              </g>
              {/* rim lights, gently pulsing as they ride around */}
              <g className="otto-amb-pulse-soft" style={pulseStyle} fill="#FFE082">
                <circle cx="48.5" cy="18.2" r="0.9" />
                <circle cx="37.8" cy="7.5" r="0.9" />
                <circle cx="22.2" cy="7.5" r="0.9" />
                <circle cx="11.5" cy="18.2" r="0.9" />
                <circle cx="11.5" cy="33.8" r="0.9" />
                <circle cx="22.2" cy="44.5" r="0.9" />
                <circle cx="37.8" cy="44.5" r="0.9" />
                <circle cx="48.5" cy="33.8" r="0.9" />
              </g>
            </g>
            {/* hub cap on top of the turning wheel */}
            <circle cx="30" cy="26" r="2.8" fill="#D9A85F" stroke="#8B5A2B" strokeWidth="0.8" />
            <circle cx="29" cy="25" r="0.9" fill="#FFF3C4" />
          </g>
        )}
        {item.kind === "everestflags" && (
          <g>
            {/* prayer flags strung between two poles, fluttering */}
            <line x1="10" y1="55" x2="10" y2="12" stroke="#7A5C3E" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="50" y1="55" x2="50" y2="12" stroke="#7A5C3E" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="10" cy="11" r="1.8" fill="#E8B93C" />
            <circle cx="50" cy="11" r="1.8" fill="#E8B93C" />
            {/* rocky bases */}
            <ellipse cx="10" cy="55" rx="5" ry="2" fill="#9AA5AD" opacity="0.8" />
            <ellipse cx="50" cy="55" rx="5" ry="2" fill="#9AA5AD" opacity="0.8" />
            {/* sagging rope */}
            <path d="M10 14 Q30 26 50 14" fill="none" stroke="#4A3F33" strokeWidth="1.2" />
            {/* five flags in the traditional colours, fluttering */}
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M13 15.4 L19 17 L19 24 L13 22.4 Z" fill="#2E7FC2" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M21 18.4 L27 19.6 L27 26.6 L21 25.4 Z" fill="#F2F5F7" stroke="#C9D6DF" strokeWidth="0.5" />
            </g>
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M29 20 L35 20 L35 27 L29 27 Z" fill="#D64541" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M37 19.6 L43 18.4 L43 25.4 L37 26.6 Z" fill="#3E9B4F" />
            </g>
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M44.5 18 L50 14.8 L50 21.8 L44.5 25 Z" fill="#E8B93C" />
            </g>
          </g>
        )}
        {item.kind === "everesthut" && (
          <g>
            {/* stone mountain teahouse with a snow-capped roof */}
            <rect x="42" y="14" width="4" height="12" fill="#8A9198" />
            <rect x="41" y="13" width="6" height="2" rx="0.8" fill="#6B7280" />
            {/* chimney smoke: soft puffs rising + fading */}
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${smokeDelay.toFixed(2)}s` }}>
              <circle cx="44" cy="10" r="2.2" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s` }}>
              <circle cx="45" cy="8" r="1.7" fill="#FFFFFF" />
            </g>
            {/* stone walls */}
            <rect x="12" y="28" width="36" height="27" fill={`url(#otto-stone-${uid})`} />
            <path d="M12 36 L48 36 M12 44 L48 44" stroke="#8A9198" strokeWidth="0.8" opacity="0.6" />
            <path d="M20 28 L20 36 M32 36 L32 44 M24 44 L24 55 M40 28 L40 36" stroke="#8A9198" strokeWidth="0.8" opacity="0.5" />
            <rect x="12" y="28" width="1.8" height="27" fill="#FFFFFF" opacity="0.3" />
            <rect x="46" y="28" width="2" height="27" fill="#6B7280" opacity="0.45" />
            {/* flat roof slab with a snow cap */}
            <rect x="8" y="24" width="44" height="4" rx="1" fill="#7A5C3E" />
            <path d="M8 24 Q14 21 20 23 Q26 20.5 32 23 Q38 21 44 23 Q48 22 52 24 L52 25 L8 25 Z" fill="#FFFFFF" />
            {/* warm-lit windows */}
            <rect x="15" y="33" width="7" height="7" rx="1" fill="#FFE082" />
            <path d="M18.5 33 L18.5 40 M15 36.5 L22 36.5" stroke="#8B5A2B" strokeWidth="0.8" />
            <rect x="38" y="33" width="7" height="7" rx="1" fill="#FFE082" />
            <path d="M41.5 33 L41.5 40 M38 36.5 L45 36.5" stroke="#8B5A2B" strokeWidth="0.8" />
            {/* wooden door */}
            <rect x="26" y="41" width="8" height="14" rx="1" fill="#7A4E24" />
            <path d="M26 46 L34 46 M26 50 L34 50" stroke="#5C3D1E" strokeWidth="0.8" opacity="0.7" />
            <circle cx="32.4" cy="48" r="0.8" fill="#E8B93C" />
            {/* snow drift against the wall */}
            <path d="M12 55 Q20 50 28 54 Q36 51 48 55 Z" fill="#FFFFFF" opacity="0.85" />
          </g>
        )}
        {item.kind === "everesttent" && (
          <g>
            {/* bright expedition tent in the snow */}
            <ellipse cx="30" cy="55" rx="25" ry="3" fill="#FFFFFF" opacity="0.9" />
            {/* guy ropes + pegs */}
            <path d="M30 18 L4 54 M30 18 L56 54" stroke="#8A9198" strokeWidth="0.9" opacity="0.7" />
            <circle cx="4" cy="54" r="1.2" fill="#6B7280" />
            <circle cx="56" cy="54" r="1.2" fill="#6B7280" />
            {/* A-frame tent: lit left slope, shaded right slope */}
            <path d="M10 55 L30 18 L50 55 Z" fill="#E8722A" />
            <path d="M10 55 L30 18 L30 55 Z" fill="#F08A3C" opacity="0.9" />
            <path d="M30 18 L50 55 L42 55 Z" fill="#B85C28" opacity="0.65" />
            <path d="M10 55 L30 18" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" />
            {/* front door, dark triangle */}
            <path d="M25 55 L30 38 L35 55 Z" fill="#5C3D1E" />
            <path d="M30 38 L30 55" stroke="#8B5A2B" strokeWidth="0.8" />
            {/* tent seams */}
            <path d="M18 42 L30 18 M42 42 L30 18" stroke="#B85C28" strokeWidth="0.8" opacity="0.6" />
            {/* little backpack leaning by the door */}
            <rect x="44" y="46" width="7" height="9" rx="2" fill="#D64541" />
            <path d="M44 49 L51 49" stroke="#A92E2A" strokeWidth="1" />
            <rect x="46" y="44" width="3" height="2.5" rx="1" fill="#A92E2A" />
          </g>
        )}
        {item.kind === "crate" && (
          <g>
            {/* isometric top face (lit) + right side face (shaded) */}
            <polygon points="14,30 20,24 52,24 46,30" fill="#C4A06B" />
            <polygon points="46,30 52,24 52,48 46,54" fill="#8B5A2B" />
            <polygon points="46,30 52,24 52,48 46,54" fill="none" stroke="#6B4423" strokeWidth="1" opacity="0.5" />
            <rect x="14" y="30" width="32" height="24" rx="2" fill="#B08D5F" />
            <line x1="14" y1="30.5" x2="46" y2="30.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" />
            <path d="M14 38 L46 38 M14 46 L46 46" stroke="#8B5A2B" strokeWidth="1.2" opacity="0.7" />
            <path d="M14 30 L46 54 M46 30 L14 54" stroke="#8B5A2B" strokeWidth="2.5" />
            <rect x="15.5" y="31.5" width="29" height="3" rx="1.5" fill="#FFFFFF" opacity="0.18" />
            <g fill="#6B4423">
              <circle cx="17" cy="33" r="1" />
              <circle cx="43" cy="33" r="1" />
              <circle cx="17" cy="51" r="1" />
              <circle cx="43" cy="51" r="1" />
            </g>
            {/* stencilled star */}
            <path d="M30 39 l1.4 2.8 3 .4 -2.2 2.1 .5 3 -2.7 -1.4 -2.7 1.4 .5 -3 -2.2 -2.1 3 -.4 Z" fill="#8B5A2B" opacity="0.55" />
          </g>
        )}
        {item.kind === "pine" && (
          <g className="otto-amb-sway" style={swayStyle}>
            <rect x="27.5" y="44" width="5" height="12" rx="1.5" fill="#6B4423" />
            <rect x="31" y="45" width="1.5" height="10" rx="0.75" fill="#4A2E15" opacity="0.55" />
            <path d="M30 6 L42 26 L36 26 L46 42 L14 42 L24 26 L18 26 Z" fill={`url(#otto-leaf-${uid})`} />
            {/* shaded right half of the pine (light from top-left) */}
            <path d="M30 6 L42 26 L36 26 L46 42 L30 42 Z" fill={leafDark} opacity="0.28" />
            <path d="M30 6 L42 26 L36 26 L46 42 L14 42 L24 26 L18 26 Z" fill="none" stroke={leafDark} strokeWidth="1" opacity="0.5" />
            <path d="M30 12 L36 22 M30 22 L39 34 M30 32 L26 40" stroke={leafDark} strokeWidth="1" opacity="0.45" />
            <path d="M30 10 L26 18 M30 24 L25 32" stroke="#FFFFFF" strokeWidth="1" opacity="0.18" />
            {/* pine cones */}
            <ellipse cx="25" cy="30" rx="2" ry="3" fill="#8B5A2B" />
            <ellipse cx="36" cy="34" rx="2" ry="3" fill="#8B5A2B" />
          </g>
        )}
        {item.kind === "fence" && (
          <g>
            <rect x="12" y="26" width="5" height="30" rx="1" fill={`url(#otto-wood-${uid})`} />
            <path d="M12 27 L14.5 22 L17 27 Z" fill="#7A4E24" />
            <rect x="43" y="26" width="5" height="30" rx="1" fill={`url(#otto-wood-${uid})`} />
            <path d="M43 27 L45.5 22 L48 27 Z" fill="#7A4E24" />
            {/* post thickness: lit left edge + shaded right side */}
            <rect x="12.2" y="27" width="1" height="28" fill="#FFFFFF" opacity="0.15" />
            <rect x="15.5" y="27" width="1.5" height="28" fill="#6B4423" opacity="0.6" />
            <rect x="43.2" y="27" width="1" height="28" fill="#FFFFFF" opacity="0.15" />
            <rect x="46.5" y="27" width="1.5" height="28" fill="#6B4423" opacity="0.6" />
            <rect x="6" y="32" width="48" height="5" rx="2" fill="#A9743F" />
            <rect x="6" y="44" width="48" height="5" rx="2" fill="#8B5A2B" />
            {/* rail thickness: lit top edge + shaded bottom edge */}
            <rect x="6.5" y="32.2" width="47" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
            <rect x="6.5" y="35.6" width="47" height="1.2" rx="0.6" fill="#5C3D1E" opacity="0.5" />
            <rect x="6.5" y="44.2" width="47" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
            <rect x="6.5" y="47.6" width="47" height="1.2" rx="0.6" fill="#5C3D1E" opacity="0.5" />
            <path d="M8 34 L52 34 M8 46 L52 46" stroke="#6B4423" strokeWidth="0.8" opacity="0.5" />
            <circle cx="14.5" cy="34.5" r="0.9" fill="#6B4423" />
            <circle cx="45.5" cy="34.5" r="0.9" fill="#6B4423" />
            <circle cx="14.5" cy="46.5" r="0.9" fill="#6B4423" />
            <circle cx="45.5" cy="46.5" r="0.9" fill="#6B4423" />
          </g>
        )}
        {item.kind === "fountain" && (
          <g>
            {/* top jet + side jets, softly pulsing */}
            <path d="M30 6 Q23 14 20 20 M30 6 Q37 14 40 20 M30 6 L30 14" fill="none" stroke={water} strokeWidth="1.8" strokeLinecap="round" opacity="0.85" className="otto-amb-pulse-soft" style={pulseStyle} />
            <circle cx="30" cy="5" r="2" fill={water} />
            <circle cx="20" cy="21" r="1.4" fill={water} opacity="0.8" />
            <circle cx="40" cy="21" r="1.4" fill={water} opacity="0.8" />
            {/* upper tier: small bowl on a slim column */}
            <rect x="28.5" y="14" width="3" height="6" fill="#9AA5AD" />
            <ellipse cx="30" cy="21" rx="8" ry="2.6" fill="#B9C2C8" />
            <ellipse cx="30" cy="20.5" rx="5.5" ry="1.7" fill={water} opacity="0.9" />
            <path d="M25 22 Q24 27 22 31 M35 22 Q36 27 38 31" fill="none" stroke={water} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* middle tier */}
            <rect x="27" y="23" width="6" height="12" fill="#9AA5AD" />
            <rect x="31.5" y="23" width="1.5" height="12" fill="#7E8890" opacity="0.6" />
            <ellipse cx="30" cy="34" rx="13" ry="3.4" fill="#B9C2C8" />
            <ellipse cx="30" cy="33.5" rx="10" ry="2.4" fill={water} opacity="0.9" />
            <path d="M17 35.5 Q30 38.5 43 35.5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" />
            <path d="M20 36 Q18 40 17 43 M40 36 Q42 40 43 43" fill="none" stroke={water} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* base column + wide basin */}
            <rect x="27.5" y="36" width="5" height="10" fill="#9AA5AD" />
            <rect x="31" y="36" width="1.5" height="10" fill="#7E8890" opacity="0.6" />
            <ellipse cx="30" cy="47" rx="24" ry="8" fill="#B9C2C8" />
            <ellipse cx="30" cy="45.8" rx="20" ry="6" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="45.8" rx="20" ry="6" fill="none" stroke="#8A949B" strokeWidth="1" opacity="0.6" />
            {/* lit rim (top-left) + shaded basin side (right) */}
            <path d="M16 43 Q22 40 30 40" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.45" />
            <path d="M48 41 Q54 47 48 53" fill="none" stroke="#7E8890" strokeWidth="2.5" opacity="0.55" />
            <path d="M16 45.5 q7 -3 14 0 t14 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            <rect x="8" y="49" width="44" height="5" rx="2" fill="#9AA5AD" />
            <rect x="10" y="49.5" width="40" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
          </g>
        )}
        {item.kind === "lagoonpool" && (
          <g>
            {/* dark volcanic rock rim around the pool */}
            <ellipse cx="30" cy="40" rx="28" ry="16.5" fill="#454D4A" />
            <ellipse cx="30" cy="39" rx="26" ry="15" fill="#5A6360" />
            {/* rock lumps on the rim, lit on the sun side */}
            <circle cx="8" cy="34" r="3.5" fill="#454D4A" />
            <circle cx="52" cy="36" r="4" fill="#454D4A" />
            <circle cx="14" cy="47" r="3" fill="#454D4A" />
            <circle cx="47" cy="48" r="3.2" fill="#454D4A" />
            <circle cx="7" cy="33" r="1.2" fill="#8A8F8B" opacity="0.7" />
            <circle cx="51" cy="35" r="1.4" fill="#8A8F8B" opacity="0.7" />
            {/* milky-blue geothermal water */}
            <ellipse cx="30" cy="39" rx="24" ry="13.5" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="39" rx="24" ry="13.5" fill="none" stroke={waterDark} strokeWidth="1" opacity="0.6" />
            {/* milky swirls + sunlit top-left wash */}
            <ellipse cx="22" cy="33" rx="11" ry="4.5" fill="#FFFFFF" opacity="0.22" />
            <path d="M14 40 q8 -3 16 0 t16 0" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.45" strokeLinecap="round" />
            <path d="M18 45 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" strokeLinecap="round" />
            {/* steam rising off the warm water — soft puffs that rise + fade */}
            <g className="otto-amb-smoke" opacity="0.5" style={{ animationDelay: `${smokeDelay.toFixed(2)}s`, "--otto-amb-rise": "-16px" } as React.CSSProperties}>
              <ellipse cx="22" cy="26" rx="5" ry="3" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s`, "--otto-amb-rise": "-16px" } as React.CSSProperties}>
              <ellipse cx="36" cy="24" rx="6" ry="3.4" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${(smokeDelay - 2.8).toFixed(2)}s`, "--otto-amb-rise": "-16px" } as React.CSSProperties}>
              <ellipse cx="30" cy="27" rx="4" ry="2.6" fill="#FFFFFF" />
            </g>
            {/* mossy green patches on the rocks */}
            <ellipse cx="10" cy="42" rx="3.5" ry="1.8" fill={leaf} opacity="0.8" />
            <ellipse cx="50" cy="44" rx="3" ry="1.6" fill={leafDark} opacity="0.8" />
          </g>
        )}
        {item.kind === "lagoonrock" && (
          <g>
            {/* jagged volcanic rock stack — dark lava stone */}
            <polygon points="12,56 16,34 22,40 26,22 32,30 38,18 44,32 48,28 50,56" fill="#454D4A" />
            {/* lit left faces (sun is top-left) */}
            <polygon points="16,34 22,40 26,22 22,44" fill="#6B7470" opacity="0.8" />
            <polygon points="32,30 38,18 40,34" fill="#6B7470" opacity="0.7" />
            {/* shaded right faces */}
            <polygon points="38,18 44,32 48,28 50,56 44,56 42,34" fill="#2E3331" opacity="0.7" />
            {/* mossy green caps on the peaks */}
            <ellipse cx="26" cy="23" rx="3.5" ry="1.6" fill={leaf} opacity="0.85" />
            <ellipse cx="38" cy="19" rx="3" ry="1.5" fill={leaf} opacity="0.85" />
            <ellipse cx="16" cy="35" rx="2.5" ry="1.3" fill={leafDark} opacity="0.8" />
            {/* pale lichen flecks */}
            <circle cx="30" cy="44" r="1" fill="#C9C4B4" opacity="0.7" />
            <circle cx="40" cy="46" r="0.8" fill="#C9C4B4" opacity="0.6" />
            <circle cx="20" cy="48" r="0.9" fill="#C9C4B4" opacity="0.6" />
          </g>
        )}
        {item.kind === "fjordfarm" && (
          <g>
            {/* rocky ledge the farm stands on */}
            <polygon points="6,56 10,44 50,44 54,56" fill="#6B6A5E" />
            <polygon points="10,44 18,44 14,56 6,56" fill="#8A897C" opacity="0.7" />
            <polygon points="42,44 50,44 54,56 48,56" fill="#4E4D42" opacity="0.7" />
            {/* white farmhouse walls */}
            <rect x="14" y="26" width="32" height="19" fill="#F2EDE0" />
            <rect x="14" y="26" width="3" height="19" fill="#FFFFFF" opacity="0.5" />
            <rect x="43" y="26" width="3" height="19" fill="#C9BFA8" opacity="0.6" />
            {/* turf roof: green grass over the ridge */}
            <path d="M10 26 L30 12 L50 26 Z" fill={leafDark} />
            <path d="M10 26 L30 12 L50 26 L46 26 L30 16 L14 26 Z" fill={leaf} opacity="0.8" />
            {/* grass tufts along the roof ridge, swaying */}
            <g className="otto-amb-sway" style={swayStyle} stroke={leaf} strokeWidth="1.2" strokeLinecap="round">
              <path d="M24 15 L23 11 M26 14 L26 10 M28 14 L29 10 M33 14 L34 10 M36 15 L37 11" fill="none" />
            </g>
            {/* windows with warm light + red door */}
            <rect x="18" y="31" width="7" height="7" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <rect x="35" y="31" width="7" height="7" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M21.5 31 L21.5 38 M18 34.5 L25 34.5 M38.5 31 L38.5 38 M35 34.5 L42 34.5" stroke="#8B5A2B" strokeWidth="0.7" />
            <rect x="27" y="32" width="6" height="13" rx="2" fill="#A84A3A" />
            <circle cx="31.5" cy="38.5" r="0.8" fill="#E8B93C" />
            {/* little fence + hay */}
            <path d="M8 45 L8 52 M12 45 L12 52 M8 47 L12 47 M8 50 L12 50" stroke="#7A5C3E" strokeWidth="1" />
            <ellipse cx="49" cy="42" rx="3.5" ry="2" fill="#E8D48F" />
          </g>
        )}
        {item.kind === "geirangerfall" && (
          <g>
            {/* steep cliff face */}
            <polygon points="8,56 12,8 28,4 44,10 50,56" fill="#7A7568" />
            {/* lit left cliff edge + shaded right side */}
            <polygon points="12,8 20,6 18,56 8,56" fill="#9A958A" opacity="0.8" />
            <polygon points="44,10 50,56 40,56 38,12" fill="#57544A" opacity="0.7" />
            {/* green ledges on the cliff */}
            <ellipse cx="16" cy="30" rx="4" ry="1.6" fill={leaf} opacity="0.8" />
            <ellipse cx="44" cy="36" rx="3.5" ry="1.5" fill={leaf} opacity="0.8" />
            <ellipse cx="20" cy="48" rx="3" ry="1.4" fill={leafDark} opacity="0.8" />
            {/* the waterfall: white ribbon down the middle, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M28 6 L34 8 L32 56 L26 56 Z" fill="#FFFFFF" opacity="0.95" />
              <path d="M29 8 L31 56 M32 8 L32.5 56" stroke="#BFE0EE" strokeWidth="1" opacity="0.8" />
            </g>
            {/* mist at the base */}
            <g className="otto-amb-pulse-soft" style={swayStyle}>
              <ellipse cx="30" cy="54" rx="10" ry="3" fill="#FFFFFF" opacity="0.55" />
              <ellipse cx="22" cy="55" rx="6" ry="2.2" fill="#FFFFFF" opacity="0.45" />
              <ellipse cx="38" cy="55" rx="6" ry="2.2" fill="#FFFFFF" opacity="0.45" />
            </g>
          </g>
        )}
        {item.kind === "logcabin" && (
          <g>
            {/* snow mound the cabin sits in */}
            <ellipse cx="30" cy="55" rx="26" ry="3.5" fill="#FFFFFF" opacity="0.9" />
            {/* log walls: horizontal logs with round ends */}
            <rect x="12" y="26" width="36" height="28" fill="#8B5A2B" />
            <path d="M12 31 L48 31 M12 36 L48 36 M12 41 L48 41 M12 46 L48 46 M12 51 L48 51" stroke="#6B4423" strokeWidth="1.2" opacity="0.7" />
            {/* log ends: lit on the left, shaded on the right */}
            <g fill="#A9743F">
              <circle cx="13" cy="29" r="1.8" /><circle cx="13" cy="34" r="1.8" /><circle cx="13" cy="39" r="1.8" /><circle cx="13" cy="44" r="1.8" /><circle cx="13" cy="49" r="1.8" />
            </g>
            <g fill="#5C3D1E">
              <circle cx="47" cy="29" r="1.8" /><circle cx="47" cy="34" r="1.8" /><circle cx="47" cy="39" r="1.8" /><circle cx="47" cy="44" r="1.8" /><circle cx="47" cy="49" r="1.8" />
            </g>
            <rect x="12.5" y="27" width="1.5" height="26" fill="#C89B6A" opacity="0.5" />
            {/* snow-covered roof */}
            <path d="M6 27 L30 10 L54 27 Z" fill="#5C3D1E" />
            <path d="M6 27 L30 10 L54 27 L50 27 L30 14 L10 27 Z" fill="#FFFFFF" opacity="0.95" />
            {/* snow drips on the eaves */}
            <path d="M12 27 L12 30 M20 27 L20 29 M40 27 L40 29 M48 27 L48 30" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            {/* chimney + smoke */}
            <rect x="42" y="12" width="5" height="9" fill="#7A7568" />
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${smokeDelay.toFixed(2)}s` }}>
              <circle cx="44.5" cy="9" r="2.8" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s` }}>
              <circle cx="46" cy="8" r="2.2" fill="#FFFFFF" />
            </g>
            {/* warm windows + door */}
            <rect x="17" y="33" width="8" height="8" rx="1" fill="#FFE082" stroke="#5C3D1E" strokeWidth="1" />
            <path d="M21 33 L21 41 M17 37 L25 37" stroke="#5C3D1E" strokeWidth="0.8" />
            <rect x="35" y="33" width="8" height="8" rx="1" fill="#FFE082" stroke="#5C3D1E" strokeWidth="1" />
            <path d="M39 33 L39 41 M35 37 L43 37" stroke="#5C3D1E" strokeWidth="0.8" />
            <rect x="27" y="38" width="7" height="16" rx="2" fill="#6B4423" />
            <circle cx="32.5" cy="46" r="0.9" fill="#E8B93C" />
            {/* firewood pile by the door */}
            <g fill="#A9743F">
              <circle cx="46" cy="52" r="1.8" /><circle cx="49.5" cy="52" r="1.8" /><circle cx="47.8" cy="49" r="1.8" />
            </g>
            <circle cx="46" cy="52" r="0.8" fill="#E8D48F" />
            <circle cx="49.5" cy="52" r="0.8" fill="#E8D48F" />
          </g>
        )}
        {item.kind === "laplandsnowman" && (
          <g>
            {/* snow mound */}
            <ellipse cx="30" cy="55" rx="20" ry="3" fill="#FFFFFF" opacity="0.9" />
            {/* three snowballs, shaded on the right */}
            <circle cx="30" cy="46" r="11" fill="#F2F7FA" />
            <circle cx="30" cy="34" r="8" fill="#F7FBFD" />
            <circle cx="30" cy="24" r="6" fill="#FFFFFF" />
            <path d="M38 40 Q41 46 38 53" fill="none" stroke="#C9D6DE" strokeWidth="2" opacity="0.7" />
            <path d="M36 29 Q38 34 36 39" fill="none" stroke="#C9D6DE" strokeWidth="1.6" opacity="0.7" />
            {/* coal buttons + eyes, carrot nose, smile */}
            <circle cx="30" cy="32" r="1" fill="#1B242B" />
            <circle cx="30" cy="37" r="1" fill="#1B242B" />
            <circle cx="30" cy="44" r="1" fill="#1B242B" />
            <circle cx="30" cy="49" r="1" fill="#1B242B" />
            <circle cx="27.5" cy="22.5" r="1" fill="#1B242B" />
            <circle cx="32.5" cy="22.5" r="1" fill="#1B242B" />
            <path d="M30 24 L36 25.5 L30 27 Z" fill="#E8722A" />
            <path d="M27 27 Q30 29 33 27" fill="none" stroke="#1B242B" strokeWidth="0.9" strokeLinecap="round" />
            {/* red scarf */}
            <path d="M24 28 Q30 31 36 28 L36 31 Q30 34 24 31 Z" fill="#C94F3D" />
            <rect x="33" y="30" width="3" height="7" rx="1" fill="#A83A2C" />
            {/* twig arms */}
            <path d="M23 33 L15 28 M15 28 L13 25 M15 28 L12 29" stroke="#6B4423" strokeWidth="1.4" strokeLinecap="round" fill="none" />
            <path d="M37 33 L45 28 M45 28 L47 25 M45 28 L48 29" stroke="#6B4423" strokeWidth="1.4" strokeLinecap="round" fill="none" />
            {/* little hat */}
            <rect x="25" y="15" width="10" height="5" rx="1" fill="#37474F" />
            <rect x="23" y="19.5" width="14" height="2" rx="1" fill="#37474F" />
            <rect x="25" y="18" width="10" height="1.6" fill="#C94F3D" />
          </g>
        )}
        {item.kind === "reindeer" && (
          <g>
            {/* a small reindeer grazing at the back of the scene —
                muted browns, no outfit, half-hidden behind a pine
                sprig, so it reads as background, never as a
                findable figure */}
            {/* antlers */}
            <path d="M24 30 L22 22 M22 22 L19 19 M22 22 L25 19 M24 30 L27 22 M27 22 L26 18 M27 22 L30 19" stroke="#6B4A2E" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            {/* head, lowered to graze */}
            <ellipse cx="23" cy="32" rx="3.4" ry="2.6" fill="#8A6A4A" transform="rotate(-18 23 32)" />
            <circle cx="22" cy="31" r="0.6" fill="#1B242B" />
            {/* body + legs, muted brown */}
            <ellipse cx="32" cy="40" rx="8" ry="5.5" fill="#8A6A4A" />
            <ellipse cx="32" cy="38.5" rx="5" ry="3" fill="#9A7A58" opacity="0.8" />
            <path d="M27 44 L26 52 M31 45 L31 52 M35 45 L36 52 M38 44 L39 52" stroke="#6B4A2E" strokeWidth="1.6" strokeLinecap="round" />
            {/* tail */}
            <path d="M40 39 L43 37" stroke="#8A6A4A" strokeWidth="1.6" strokeLinecap="round" />
            {/* pine sprig in front of the legs — half-hidden */}
            <path d="M30 56 L30 44" stroke="#5C3D1E" strokeWidth="1.4" />
            <path d="M30 44 L24 52 L36 52 Z" fill={leafDark} />
            <path d="M30 40 L25 47 L35 47 Z" fill={leaf} />
            {/* snow flecks on its back */}
            <circle cx="29" cy="35.5" r="0.8" fill="#FFFFFF" opacity="0.8" />
            <circle cx="34" cy="36" r="0.7" fill="#FFFFFF" opacity="0.8" />
          </g>
        )}
        {item.kind === "nyhavnhouse" && (
          <g>
            {/* tall narrow harbour house — warm yellow facade, white
                window frames, steep red roof (the Nyhavn look) */}
            <rect x="14" y="20" width="32" height="35" fill="#E8B93C" />
            {/* lit left wall edge + shaded right side */}
            <rect x="14" y="20" width="3" height="35" fill="#F7DC7A" opacity="0.8" />
            <rect x="43" y="20" width="3" height="35" fill="#B98F1F" opacity="0.7" />
            {/* steep gabled roof */}
            <path d="M12 20 L30 6 L48 20 Z" fill={roof} />
            <path d="M12 20 L30 6" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.3" strokeLinecap="round" />
            <polygon points="30,6 48,20 50,17 32,4" fill={roofSide} opacity="0.8" />
            {/* chimney */}
            <rect x="38" y="8" width="4" height="8" fill="#7A7568" />
            {/* three floors of white-framed windows */}
            <g fill="#FFF7E0" stroke="#FFFFFF" strokeWidth="1">
              <rect x="18" y="24" width="6" height="7" rx="1" />
              <rect x="27" y="24" width="6" height="7" rx="1" />
              <rect x="36" y="24" width="6" height="7" rx="1" />
              <rect x="18" y="34" width="6" height="7" rx="1" />
              <rect x="27" y="34" width="6" height="7" rx="1" />
              <rect x="36" y="34" width="6" height="7" rx="1" />
            </g>
            <path d="M21 24 L21 31 M18 27.5 L24 27.5 M30 24 L30 31 M27 27.5 L33 27.5 M39 24 L39 31 M36 27.5 L42 27.5 M21 34 L21 41 M18 37.5 L24 37.5 M30 34 L30 41 M27 37.5 L33 37.5 M39 34 L39 41 M36 37.5 L42 37.5" stroke="#8B6B1F" strokeWidth="0.7" />
            {/* warm light in two windows */}
            <rect x="27.5" y="24.5" width="5" height="6" fill="#FFE082" opacity="0.85" />
            <rect x="36.5" y="34.5" width="5" height="6" fill="#FFE082" opacity="0.85" />
            {/* green door + step */}
            <rect x="26" y="44" width="8" height="11" rx="2" fill="#2F6B4A" />
            <circle cx="32.5" cy="49.5" r="0.9" fill="#E8B93C" />
            <rect x="24" y="55" width="12" height="2" rx="1" fill="#9AA5AD" />
            {/* flower box under a window */}
            <rect x="17" y="41.5" width="8" height="2.5" rx="1" fill="#8B5A2B" />
            <circle cx="19" cy="41" r="1.2" fill="#E86A92" />
            <circle cx="21.5" cy="40.5" r="1.2" fill="#D64541" />
            <circle cx="24" cy="41" r="1.2" fill="#E86A92" />
          </g>
        )}
        {item.kind === "nyhavnship" && (
          <g>
            {/* old wooden ship moored at the quay — dark hull, two
                masts, furled sails, gently bobbing */}
            <g className="otto-amb-bob" style={bobStyle}>
              {/* hull with a curved bow + stern */}
              <path d="M6 40 L54 40 L48 52 L12 52 Z" fill="#5C3D1E" />
              <path d="M6 40 L12 52 L18 52 L12 40 Z" fill="#7A4E24" />
              <path d="M48 52 L54 40 L50 40 L46 52 Z" fill="#3E2A12" opacity="0.8" />
              {/* hull strakes + gold trim */}
              <path d="M8 44 L52 44 M10 48 L50 48" stroke="#3E2A12" strokeWidth="1" opacity="0.6" />
              <path d="M6 40 L54 40" stroke="#E8B93C" strokeWidth="1.4" opacity="0.8" />
              {/* portholes */}
              <circle cx="18" cy="46" r="1.6" fill="#FFE082" stroke="#3E2A12" strokeWidth="0.7" />
              <circle cx="30" cy="46" r="1.6" fill="#FFE082" stroke="#3E2A12" strokeWidth="0.7" />
              <circle cx="42" cy="46" r="1.6" fill="#FFE082" stroke="#3E2A12" strokeWidth="0.7" />
              {/* two masts + rigging */}
              <line x1="22" y1="40" x2="22" y2="12" stroke="#7A4E24" strokeWidth="2" strokeLinecap="round" />
              <line x1="38" y1="40" x2="38" y2="16" stroke="#7A4E24" strokeWidth="2" strokeLinecap="round" />
              <path d="M22 12 L38 16 M22 12 L8 40 M38 16 L52 40 M22 20 L38 24" stroke="#3E2A12" strokeWidth="0.8" opacity="0.6" />
              {/* furled sails (bundled canvas on the yards) */}
              <rect x="14" y="20" width="16" height="3" rx="1.5" fill="#EDE0C2" />
              <rect x="31" y="24" width="14" height="3" rx="1.5" fill="#EDE0C2" />
              {/* flag on the mainmast, waving */}
              <g className="otto-amb-flag">
                <path d="M22 12 L31 14.5 L22 17 Z" fill="#D64541" />
              </g>
            </g>
            {/* waterline ripples under the hull */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M8 55 q8 -2 16 0 t16 0 t12 0" fill="none" stroke={water} strokeWidth="1.4" opacity="0.7" strokeLinecap="round" />
            </g>
          </g>
        )}
        {item.kind === "lakesidechurch" && (
          <g>
            {/* lakeside church — white walls, tall dark spire, arched windows */}
            {/* stone base by the water */}
            <rect x="10" y="52" width="40" height="4" rx="1" fill="#9AA5AD" />
            {/* nave */}
            <rect x="14" y="30" width="26" height="23" fill="#F7F3E8" />
            <rect x="14" y="30" width="3" height="23" fill="#FFFFFF" opacity="0.6" />
            <rect x="37" y="30" width="3" height="23" fill="#D9CDB2" opacity="0.7" />
            {/* nave roof */}
            <path d="M12 30 L27 20 L42 30 Z" fill={roof} />
            <path d="M12 30 L27 20" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" strokeLinecap="round" />
            {/* tower + tall spire */}
            <rect x="40" y="18" width="10" height="35" fill="#F7F3E8" />
            <rect x="47" y="18" width="3" height="35" fill="#D9CDB2" opacity="0.7" />
            <path d="M39 18 L45 2 L51 18 Z" fill="#37474F" />
            <path d="M39 18 L45 2" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" strokeLinecap="round" />
            <circle cx="45" cy="2" r="1.2" fill="#E8B93C" />
            {/* clock on the tower */}
            <circle cx="45" cy="24" r="3.2" fill="#FFFFFF" stroke="#37474F" strokeWidth="0.8" />
            <path d="M45 24 L45 21.5 M45 24 L46.8 25" stroke="#37474F" strokeWidth="0.8" strokeLinecap="round" />
            {/* arched windows + door */}
            <path d="M18 38 L18 46 L23 46 L23 38 Q20.5 35.5 18 38 Z" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M29 38 L29 46 L34 46 L34 38 Q31.5 35.5 29 38 Z" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M42.5 44 L42.5 53 L47.5 53 L47.5 44 Q45 41.5 42.5 44 Z" fill="#8B5A2B" />
            {/* flower boxes under the nave windows */}
            <rect x="17" y="46.5" width="7" height="2" rx="1" fill="#8B5A2B" />
            <circle cx="19" cy="46" r="1" fill="#D64541" />
            <circle cx="21.5" cy="45.5" r="1" fill="#E86A92" />
            <rect x="28" y="46.5" width="7" height="2" rx="1" fill="#8B5A2B" />
            <circle cx="30" cy="46" r="1" fill="#D64541" />
            <circle cx="32.5" cy="45.5" r="1" fill="#E86A92" />
          </g>
        )}
        {item.kind === "hallstatthouse" && (
          <g>
            {/* lakeside house — cream walls, steep roof, wooden
                balcony with red geraniums over the water */}
            <rect x="12" y="26" width="36" height="27" fill={`url(#otto-wall-${uid})`} />
            <rect x="12" y="26" width="3" height="27" fill="#FFFFFF" opacity="0.4" />
            <polygon points="45,26 48,23 48,53 45,53" fill={wallSide} />
            {/* steep roof with overhang */}
            <path d="M8 26 L30 10 L52 26 Z" fill={roof} />
            <polygon points="30,10 52,26 55,22 33,7" fill={roofSide} opacity="0.85" />
            <path d="M8 26 L30 10" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" strokeLinecap="round" />
            {/* wooden balcony with geraniums */}
            <rect x="16" y="38" width="28" height="2.5" rx="1" fill="#8B5A2B" />
            <path d="M18 38 L18 33 M23 38 L23 33 M28 38 L28 33 M33 38 L33 33 M38 38 L38 33 M43 38 L43 33" stroke="#7A4E24" strokeWidth="1.2" />
            <rect x="16" y="32.5" width="28" height="1.6" rx="0.8" fill="#8B5A2B" />
            <circle cx="19" cy="31.5" r="1.4" fill="#D64541" />
            <circle cx="24" cy="31" r="1.4" fill="#E86A92" />
            <circle cx="30" cy="31.5" r="1.4" fill="#D64541" />
            <circle cx="35" cy="31" r="1.4" fill="#E86A92" />
            <circle cx="41" cy="31.5" r="1.4" fill="#D64541" />
            {/* windows + door */}
            <rect x="18" y="29" width="6" height="7" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <rect x="36" y="29" width="6" height="7" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <rect x="26" y="42" width="8" height="11" rx="2" fill="#8B5A2B" />
            <circle cx="32.5" cy="47.5" r="0.9" fill="#E8B93C" />
            {/* stone foundation + waterline ripple */}
            <rect x="12" y="51" width="36" height="3" fill="#B9C2C8" opacity="0.85" />
            <path d="M8 56 q8 -2 16 0 t16 0 t12 0" fill="none" stroke={water} strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "swan" && (
          <g>
            {/* a small swan gliding on the lake — background only,
                bobbing gently on a patch of water */}
            <ellipse cx="30" cy="44" rx="16" ry="6" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="44" rx="16" ry="6" fill="none" stroke={waterDark} strokeWidth="0.8" opacity="0.6" />
            <ellipse cx="24" cy="42" rx="7" ry="2.5" fill="#FFFFFF" opacity="0.2" />
            <g className="otto-amb-bob" style={bobStyle}>
              {/* body + wing */}
              <ellipse cx="30" cy="38" rx="9" ry="5" fill="#FFFFFF" />
              <path d="M24 36 Q30 32 37 37 Q33 40 28 39 Z" fill="#E8EEF2" />
              <path d="M26 38 Q30 36 35 38" fill="none" stroke="#C9D6DE" strokeWidth="0.8" />
              {/* S-curved neck + head */}
              <path d="M37 36 Q42 30 40 25 Q39 22 36.5 22.5" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
              <circle cx="36" cy="22" r="2.6" fill="#FFFFFF" />
              <circle cx="35.2" cy="21.5" r="0.55" fill="#1B242B" />
              <path d="M38.2 22.5 L41.5 23.5 L38.2 24.5 Z" fill="#E8722A" />
              {/* tail feathers */}
              <path d="M22 37 L18 34.5 M22 39 L18.5 38" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            {/* ripples around the swan */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M18 47 q6 -1.5 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" strokeLinecap="round" />
            </g>
          </g>
        )}
        {item.kind === "house" && (
          <g>
            {/* wider cast shadow for the house (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* chimney smoke: soft puffs rising + fading, staggered
                so the chimney keeps smoking; with motion off they
                sit as soft static puffs, as before */}
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${smokeDelay.toFixed(2)}s` }}>
              <circle cx="45" cy="9" r="3" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s` }}>
              <circle cx="46.5" cy="8" r="2.4" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.45" style={{ animationDelay: `${(smokeDelay - 2.8).toFixed(2)}s` }}>
              <circle cx="44" cy="9.5" r="2" fill="#FFFFFF" />
            </g>
            <rect x="42" y="10" width="5" height="10" fill="#9AA5AD" />
            {/* roof with tiles — widened so it overhangs the walls */}
            <path d="M4 28 L30 9 L56 28 Z" fill={roof} />
            {/* roof side plane (shaded — light from top-left) + eave line */}
            <polygon points="30,9 56,28 60,24 34,5" fill={roofSide} />
            {/* underside of the roof overhang on the right side */}
            <polygon points="50,28 56,28 60,24 56,24" fill={roofSide} opacity="0.8" />
            <line x1="4" y1="28" x2="56" y2="28" stroke={roofSide} strokeWidth="1.5" opacity="0.5" />
            <path d="M14 22 L30 11 L46 22" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" />
            <path d="M20 26 L22 24 M30 19 L30 16 M40 26 L38 24" stroke="#7A2E22" strokeWidth="1" opacity="0.5" />
            {/* roof-tile lines */}
            <path d="M22 18 L38 18 M18 22 L42 22 M14 26 L46 26" stroke="#7A2E22" strokeWidth="1" opacity="0.35" strokeLinecap="round" />
            {/* side wall (shaded right face) + front walls */}
            <polygon points="50,28 56,24 56,50 50,54" fill={wallSide} />
            <rect x="10" y="28" width="40" height="26" fill={`url(#otto-wall-${uid})`} />
            <rect x="10" y="28" width="40" height="26" fill="none" stroke="#C9B48A" strokeWidth="1" opacity="0.6" />
            {/* door */}
            <rect x="26" y="38" width="8" height="16" rx="3" fill="#8B5A2B" />
            <circle cx="32.5" cy="46" r="0.9" fill="#E8B93C" />
            {/* windows with warm light */}
            <rect x="14" y="33" width="8" height="8" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="1" />
            <path d="M18 33 L18 41 M14 37 L22 37" stroke="#8B5A2B" strokeWidth="0.8" />
            <rect x="38" y="33" width="8" height="8" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="1" />
            <path d="M42 33 L42 41 M38 37 L46 37" stroke="#8B5A2B" strokeWidth="0.8" />
            {/* shutters + door panels + stone foundation + step */}
            <rect x="11.5" y="33" width="2.5" height="8" rx="0.8" fill={roof} opacity="0.85" />
            <rect x="22" y="33" width="2.5" height="8" rx="0.8" fill={roof} opacity="0.85" />
            <rect x="35.5" y="33" width="2.5" height="8" rx="0.8" fill={roof} opacity="0.85" />
            <rect x="46" y="33" width="2.5" height="8" rx="0.8" fill={roof} opacity="0.85" />
            <rect x="27.5" y="40" width="5" height="5" rx="1" fill="none" stroke="#6B4423" strokeWidth="0.8" opacity="0.7" />
            <rect x="27.5" y="47" width="5" height="5" rx="1" fill="none" stroke="#6B4423" strokeWidth="0.8" opacity="0.7" />
            <rect x="10" y="51" width="40" height="3" fill="#B9C2C8" opacity="0.8" />
            <path d="M16 51 L16 54 M24 51 L24 54 M32 51 L32 54 M40 51 L40 54" stroke="#8A949B" strokeWidth="0.8" opacity="0.6" />
            <rect x="24" y="54" width="12" height="2" rx="1" fill="#9AA5AD" />
          </g>
        )}
        {item.kind === "lisbontram" && (
          <g>
            {/* tram tracks under the wheels */}
            <rect x="2" y="51" width="56" height="1.6" rx="0.8" fill="#8A949B" />
            <rect x="2" y="54" width="56" height="1.6" rx="0.8" fill="#8A949B" />
            <path d="M6 51 L6 55.6 M14 51 L14 55.6 M22 51 L22 55.6 M30 51 L30 55.6 M38 51 L38 55.6 M46 51 L46 55.6 M54 51 L54 55.6" stroke="#6B4423" strokeWidth="1.4" opacity="0.7" />
            {/* body: classic yellow tram, rounded ends */}
            <rect x="6" y="20" width="48" height="28" rx="6" fill="#E8A83C" />
            {/* shaded lower skirt + lit top edge */}
            <path d="M8 42 Q30 46 52 42 L52 44 Q30 48 8 44 Z" fill="#B98F1F" opacity="0.7" />
            <path d="M10 22 Q30 18 50 22" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.35" />
            {/* cream window band */}
            <rect x="9" y="24" width="42" height="12" rx="3" fill="#FBEFC4" />
            {/* windows: four, with sky reflections */}
            <rect x="11" y="26" width="7" height="8" rx="1" fill="#BFE3F2" stroke="#8A6A1F" strokeWidth="0.8" />
            <rect x="20" y="26" width="7" height="8" rx="1" fill="#BFE3F2" stroke="#8A6A1F" strokeWidth="0.8" />
            <rect x="33" y="26" width="7" height="8" rx="1" fill="#BFE3F2" stroke="#8A6A1F" strokeWidth="0.8" />
            <rect x="42" y="26" width="7" height="8" rx="1" fill="#BFE3F2" stroke="#8A6A1F" strokeWidth="0.8" />
            <path d="M12 27 L15 33 M21 27 L24 33 M34 27 L37 33 M43 27 L46 33" stroke="#FFFFFF" strokeWidth="1" opacity="0.7" />
            {/* centre doors */}
            <rect x="28" y="25" width="4" height="21" rx="1" fill="#D9A83C" stroke="#8A6A1F" strokeWidth="0.8" />
            <path d="M30 25 L30 46" stroke="#8A6A1F" strokeWidth="0.8" />
            {/* red skirt stripe + bumpers */}
            <rect x="6" y="44" width="48" height="2.4" rx="1" fill="#C94F3D" opacity="0.85" />
            <rect x="4" y="40" width="3" height="4" rx="1" fill="#37474F" />
            <rect x="53" y="40" width="3" height="4" rx="1" fill="#37474F" />
            {/* wheels */}
            <circle cx="16" cy="49" r="3.4" fill="#37474F" />
            <circle cx="16" cy="49" r="1.3" fill="#9AA5AD" />
            <circle cx="44" cy="49" r="3.4" fill="#37474F" />
            <circle cx="44" cy="49" r="1.3" fill="#9AA5AD" />
            {/* trolley pole up to the wire */}
            <line x1="38" y1="20" x2="50" y2="8" stroke="#37474F" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="50" cy="8" r="1.4" fill="#37474F" />
            <path d="M46 6 Q52 8 56 5" fill="none" stroke="#37474F" strokeWidth="1" opacity="0.6" />
            {/* headlight, softly glowing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <circle cx="54.5" cy="31" r="3.4" fill="#FFE082" opacity="0.35" />
              <circle cx="54.5" cy="31" r="1.8" fill="#FFE082" stroke="#8A6A1F" strokeWidth="0.7" />
            </g>
            {/* route board */}
            <rect x="46" y="21.5" width="6" height="3" rx="0.8" fill="#FFF8E1" stroke="#8A6A1F" strokeWidth="0.6" />
          </g>
        )}
        {item.kind === "lisboncastle" && (
          <g>
            {/* hill the castle stands on */}
            <ellipse cx="30" cy="57" rx="30" ry="7" fill={leafDark} />
            <ellipse cx="24" cy="55" rx="18" ry="4.5" fill={leaf} opacity="0.8" />
            {/* curtain wall with battlements */}
            <rect x="8" y="34" width="44" height="16" fill={`url(#otto-stone-${uid})`} />
            <rect x="50" y="34" width="2" height="16" fill="#7E8890" opacity="0.6" />
            <rect x="8" y="34" width="2" height="16" fill="#FFFFFF" opacity="0.18" />
            <g fill="#B9C2C8">
              <rect x="9" y="30" width="4" height="5" />
              <rect x="17" y="30" width="4" height="5" />
              <rect x="25" y="30" width="4" height="5" />
              <rect x="33" y="30" width="4" height="5" />
              <rect x="41" y="30" width="4" height="5" />
              <rect x="49" y="30" width="3" height="5" />
            </g>
            {/* left tower with a conical roof */}
            <rect x="10" y="22" width="10" height="28" fill={`url(#otto-stone-${uid})`} />
            <rect x="18.5" y="22" width="1.5" height="28" fill="#7E8890" opacity="0.6" />
            <path d="M9 22 L15 12 L21 22 Z" fill={roof} />
            <path d="M15 12 L21 22 L18 22 L15 14 Z" fill={roofSide} opacity="0.7" />
            {/* right tower */}
            <rect x="40" y="24" width="10" height="26" fill={`url(#otto-stone-${uid})`} />
            <rect x="48.5" y="24" width="1.5" height="26" fill="#7E8890" opacity="0.6" />
            <path d="M39 24 L45 15 L51 24 Z" fill={roof} />
            <path d="M45 15 L51 24 L48 24 L45 17 Z" fill={roofSide} opacity="0.7" />
            {/* central keep, taller, with battlements + flag */}
            <rect x="24" y="16" width="12" height="34" fill={`url(#otto-stone-${uid})`} />
            <rect x="34.5" y="16" width="1.5" height="34" fill="#7E8890" opacity="0.6" />
            <g fill="#B9C2C8">
              <rect x="24" y="12.5" width="3.4" height="4" />
              <rect x="28.3" y="12.5" width="3.4" height="4" />
              <rect x="32.6" y="12.5" width="3.4" height="4" />
            </g>
            <line x1="30" y1="12.5" x2="30" y2="5" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 5 L39 7.5 L30 10 Z" fill="#C94F3D" />
            </g>
            {/* arched windows + gate */}
            <path d="M13 30 L13 36 L17 36 L17 30 Q15 27.5 13 30 Z" fill="#37474F" opacity="0.8" />
            <path d="M43 32 L43 38 L47 38 L47 32 Q45 29.5 43 32 Z" fill="#37474F" opacity="0.8" />
            <rect x="27" y="24" width="6" height="7" rx="2.5" fill="#FFE082" stroke="#7E8890" strokeWidth="0.8" />
            <path d="M27 40 L27 50 L33 50 L33 40 Q30 37 27 40 Z" fill="#5C4A33" />
            {/* stone courses */}
            <path d="M8 40 L52 40 M8 45 L52 45" stroke="#8A949B" strokeWidth="0.8" opacity="0.5" />
          </g>
        )}
        {item.kind === "lisbonbridge" && (
          <g>
            {/* river below the deck */}
            <ellipse cx="30" cy="53" rx="29" ry="4.5" fill={`url(#otto-water-${uid})`} />
            <path d="M6 52 q5 -2 10 0 t10 0 t10 0 t10 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            {/* towers */}
            <rect x="11" y="8" width="6" height="36" fill="#B84A3A" />
            <rect x="15.5" y="8" width="1.5" height="36" fill="#8A3527" opacity="0.7" />
            <rect x="11" y="8" width="1.4" height="36" fill="#FFFFFF" opacity="0.15" />
            <rect x="43" y="8" width="6" height="36" fill="#B84A3A" />
            <rect x="47.5" y="8" width="1.5" height="36" fill="#8A3527" opacity="0.7" />
            <rect x="43" y="8" width="1.4" height="36" fill="#FFFFFF" opacity="0.15" />
            {/* tower cross-bracing + caps */}
            <path d="M11 18 L17 18 M11 28 L17 28 M43 18 L49 18 M43 28 L49 28" stroke="#8A3527" strokeWidth="1.4" />
            <rect x="10" y="6" width="8" height="3" rx="1" fill="#8A3527" />
            <rect x="42" y="6" width="8" height="3" rx="1" fill="#8A3527" />
            {/* main cable, sagging between the towers */}
            <path d="M2 15 L14 8 Q30 28 46 8 L58 15" fill="none" stroke="#7A2E22" strokeWidth="1.8" />
            {/* suspenders dropping from the cable to the deck */}
            <path d="M18 12 L18 40 M23 16 L23 40 M28 18 L28 40 M32 18 L32 40 M37 16 L37 40 M42 12 L42 40" stroke="#7A2E22" strokeWidth="1" opacity="0.8" />
            {/* deck + road */}
            <rect x="2" y="40" width="56" height="4.5" rx="1" fill="#B84A3A" />
            <rect x="2" y="40" width="56" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.2" />
            <path d="M6 42.2 L12 42.2 M18 42.2 L24 42.2 M30 42.2 L36 42.2 M42 42.2 L48 42.2 M52 42.2 L56 42.2" stroke="#FFE082" strokeWidth="0.9" />
            {/* tiny cars on the deck */}
            <rect x="20" y="36.5" width="5" height="3.5" rx="1" fill="#FFFFFF" />
            <rect x="36" y="36.5" width="5" height="3.5" rx="1" fill="#E8B93C" />
            {/* tower footings in the water */}
            <rect x="9" y="44" width="10" height="6" rx="1" fill="#9AA5AD" />
            <rect x="41" y="44" width="10" height="6" rx="1" fill="#9AA5AD" />
          </g>
        )}
        {item.kind === "lisbontile" && (
          <g>
            {/* low wall with a blue-and-white tiled face */}
            <rect x="8" y="30" width="44" height="22" fill="#EDE0C2" />
            <rect x="50" y="30" width="2" height="22" fill="#C9B48A" opacity="0.7" />
            {/* stone cap, lit on top */}
            <rect x="6" y="27" width="48" height="4" rx="1.5" fill="#B9C2C8" />
            <rect x="7" y="27.4" width="46" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.4" />
            {/* azulejo tiles: blue panel with a white chequer + motif dots */}
            <rect x="11" y="34" width="36" height="12" fill="#2E6FA8" />
            <g fill="#FFFFFF">
              <rect x="17" y="34" width="6" height="6" />
              <rect x="29" y="34" width="6" height="6" />
              <rect x="41" y="34" width="6" height="6" />
              <rect x="11" y="40" width="6" height="6" />
              <rect x="23" y="40" width="6" height="6" />
              <rect x="35" y="40" width="6" height="6" />
            </g>
            <path d="M11 34 L47 34 M11 40 L47 40 M11 46 L47 46 M17 34 L17 46 M23 34 L23 46 M29 34 L29 46 M35 34 L35 46 M41 34 L41 46" stroke="#1F4E75" strokeWidth="0.6" opacity="0.6" />
            <g fill="#FFFFFF" opacity="0.85">
              <circle cx="14" cy="37" r="1.1" />
              <circle cx="26" cy="37" r="1.1" />
              <circle cx="38" cy="37" r="1.1" />
              <circle cx="20" cy="43" r="1.1" />
              <circle cx="32" cy="43" r="1.1" />
              <circle cx="44" cy="43" r="1.1" />
            </g>
            {/* stone plinth at the foot */}
            <rect x="8" y="48" width="44" height="4" fill="#9AA5AD" opacity="0.8" />
          </g>
        )}
        {item.kind === "mohertower" && (
          <g>
            {/* the cliff: layered rock falling to the sea */}
            <polygon points="26,56 58,56 58,28 48,32 40,40 32,44" fill="#6E6258" />
            <polygon points="48,32 58,28 58,56 52,56 50,40" fill="#55483E" opacity="0.7" />
            <path d="M34 46 L56 38 M30 51 L58 44" stroke="#8A7D70" strokeWidth="1" opacity="0.6" />
            <path d="M40 40 L56 33 M32 44 L48 36" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.15" />
            {/* grassy cliff top */}
            <path d="M32 44 L40 40 L48 32 L58 28 L58 31 L48 35 L40 43 L32 47 Z" fill={leaf} opacity="0.9" />
            {/* sea at the foot of the cliff */}
            <ellipse cx="48" cy="54" rx="12" ry="3" fill={water} opacity="0.85" />
            <path d="M38 54 q5 -2 10 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />
            {/* the tower: square stone, crenellated, on the cliff edge */}
            <rect x="10" y="14" width="20" height="38" fill={`url(#otto-stone-${uid})`} />
            <rect x="28.5" y="14" width="1.5" height="38" fill="#7E8890" opacity="0.6" />
            <rect x="10" y="14" width="1.6" height="38" fill="#FFFFFF" opacity="0.18" />
            <g fill="#B9C2C8">
              <rect x="10" y="10.5" width="4" height="4.5" />
              <rect x="16" y="10.5" width="4" height="4.5" />
              <rect x="22" y="10.5" width="4" height="4.5" />
              <rect x="26" y="10.5" width="4" height="4.5" />
            </g>
            <line x1="20" y1="10.5" x2="20" y2="4" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M20 4 L28 6.5 L20 9 Z" fill="#3E7FB4" />
            </g>
            {/* windows: small, arched, one warm-lit */}
            <path d="M15 20 L15 27 L19 27 L19 20 Q17 17.5 15 20 Z" fill="#37474F" opacity="0.85" />
            <path d="M21 20 L21 27 L25 27 L25 20 Q23 17.5 21 20 Z" fill="#FFE082" stroke="#7E8890" strokeWidth="0.7" />
            <path d="M15 32 L15 39 L19 39 L19 32 Q17 29.5 15 32 Z" fill="#37474F" opacity="0.85" />
            <path d="M21 32 L21 39 L25 39 L25 32 Q23 29.5 21 32 Z" fill="#37474F" opacity="0.85" />
            {/* door at the base */}
            <path d="M16 52 L16 43 Q20 40 24 43 L24 52 Z" fill="#5C4A33" />
            {/* stone courses */}
            <path d="M10 30 L30 30 M10 42 L30 42" stroke="#8A949B" strokeWidth="0.8" opacity="0.5" />
            {/* grass tufts where the tower meets the cliff */}
            <path d="M8 52 l-1.5 -3 M10 52 l0 -3.5 M12 52 l1.5 -3" stroke={leafDark} strokeWidth="1.2" strokeLinecap="round" fill="none" />
          </g>
        )}
        {item.kind === "moherstack" && (
          <g>
            {/* sea around the stack's foot */}
            <ellipse cx="30" cy="53" rx="28" ry="5" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="53" rx="28" ry="5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.4" />
            <path d="M8 52 q5 -2 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            {/* foam ring at the base, softly pulsing */}
            <ellipse cx="30" cy="52" rx="14" ry="3.4" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.7" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* the stack: layered rock pillar */}
            <polygon points="20,52 40,52 38,16 33,9 27,9 22,16" fill="#7A6F63" />
            <polygon points="33,9 38,16 40,52 35,52 34,16" fill="#5C5148" opacity="0.7" />
            <polygon points="20,52 22,16 27,9 25,16 24,52" fill="#FFFFFF" opacity="0.1" />
            {/* strata bands */}
            <path d="M21 44 L39 44 M22 36 L38 36 M23 28 L37 28 M24 20 L36 20" stroke="#5C5148" strokeWidth="1" opacity="0.6" />
            <path d="M21 40 L39 40 M22 32 L38 32 M23 24 L37 24" stroke="#9A8D7E" strokeWidth="0.8" opacity="0.6" />
            {/* grassy cap */}
            <ellipse cx="30" cy="10.5" rx="7.5" ry="3" fill={leaf} />
            <ellipse cx="28" cy="9.5" rx="4" ry="1.8" fill={leafDark} opacity="0.7" />
            <path d="M26 9 l-1 -2.5 M30 8.5 l0 -3 M34 9 l1 -2.5" stroke={leafDark} strokeWidth="1" strokeLinecap="round" fill="none" />
            {/* seabirds resting on the ledges */}
            <ellipse cx="25" cy="34" rx="1.8" ry="1.2" fill="#FFFFFF" />
            <ellipse cx="35" cy="26" rx="1.8" ry="1.2" fill="#FFFFFF" />
            <ellipse cx="28" cy="42" rx="1.8" ry="1.2" fill="#F2F5F7" />
            {/* one gull circling above */}
            <path d="M44 6 Q47 3 50 6 Q53 3 56 6" fill="none" stroke="#37474F" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "moherwall" && (
          <g>
            {/* dry-stone field wall: stacked irregular stones */}
            <rect x="6" y="36" width="48" height="16" rx="1" fill="#9A938A" />
            <rect x="52" y="36" width="2" height="16" fill="#7A7268" opacity="0.7" />
            {/* stone courses, staggered */}
            <g stroke="#6E675C" strokeWidth="0.9" opacity="0.7">
              <path d="M6 41 L54 41 M6 46 L54 46" />
              <path d="M14 36 L14 41 M26 36 L26 41 M38 36 L38 41 M48 36 L48 41" />
              <path d="M10 41 L10 46 M20 41 L20 46 M32 41 L32 46 M44 41 L44 46" />
              <path d="M16 46 L16 52 M28 46 L28 52 M40 46 L40 52" />
            </g>
            <g fill="#FFFFFF" opacity="0.12">
              <rect x="8" y="37" width="5" height="3" rx="1" />
              <rect x="28" y="37" width="6" height="3" rx="1" />
              <rect x="22" y="42" width="5" height="3" rx="1" />
            </g>
            {/* mossy top + grass tufts */}
            <path d="M6 36 q4 -2.5 8 0 q4 -2.5 8 0 q4 -2.5 8 0 q4 -2.5 8 0 q4 -2.5 8 0 q4 -2.5 8 0" fill="none" stroke={leaf} strokeWidth="2" strokeLinecap="round" />
            <path d="M12 35 l-1 -3 M13.5 35 l0.5 -3.5 M30 35 l-1 -3 M31.5 35 l0.5 -3.5 M46 35 l-1 -3 M47.5 35 l0.5 -3.5" stroke={leafDark} strokeWidth="1.1" strokeLinecap="round" fill="none" />
            {/* lichen dots */}
            <circle cx="18" cy="44" r="1.2" fill="#C9B458" opacity="0.7" />
            <circle cx="36" cy="49" r="1.2" fill="#C9B458" opacity="0.7" />
            <circle cx="47" cy="39" r="1" fill="#E8E0C8" opacity="0.7" />
          </g>
        )}
        {item.kind === "edinburghcastle" && (
          <g>
            {/* the crag: dark volcanic rock the castle sits on */}
            <polygon points="4,56 56,56 54,42 47,34 40,38 33,30 26,36 18,32 11,40 6,46" fill="#5A5348" />
            <polygon points="40,38 47,34 54,42 56,56 48,56 46,44" fill="#463E34" opacity="0.75" />
            <path d="M10 48 L18 40 M26 50 L33 38 M40 50 L47 40" stroke="#3E372E" strokeWidth="1" opacity="0.7" />
            <path d="M8 44 L14 38 M20 44 L26 36" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.14" />
            {/* grass on the rock's shoulders */}
            <path d="M11 40 L18 32 L26 36 L33 30 L40 38 L47 34" fill="none" stroke={leaf} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
            {/* curtain wall along the top of the rock */}
            <rect x="12" y="24" width="36" height="10" fill={`url(#otto-stone-${uid})`} />
            <g fill="#B9C2C8">
              <rect x="13" y="21" width="3.6" height="4" />
              <rect x="19" y="21" width="3.6" height="4" />
              <rect x="25" y="21" width="3.6" height="4" />
              <rect x="31" y="21" width="3.6" height="4" />
              <rect x="37" y="21" width="3.6" height="4" />
              <rect x="43" y="21" width="3.6" height="4" />
            </g>
            {/* two drum towers with conical roofs */}
            <rect x="13" y="12" width="9" height="22" fill={`url(#otto-stone-${uid})`} />
            <rect x="20.5" y="12" width="1.5" height="22" fill="#7E8890" opacity="0.6" />
            <path d="M12 12 L17.5 3 L23 12 Z" fill={roof} />
            <path d="M17.5 3 L23 12 L20 12 L17.5 5 Z" fill={roofSide} opacity="0.7" />
            <rect x="38" y="12" width="9" height="22" fill={`url(#otto-stone-${uid})`} />
            <rect x="45.5" y="12" width="1.5" height="22" fill="#7E8890" opacity="0.6" />
            <path d="M37 12 L42.5 3 L48 12 Z" fill={roof} />
            <path d="M42.5 3 L48 12 L45 12 L42.5 5 Z" fill={roofSide} opacity="0.7" />
            {/* great hall between the towers */}
            <rect x="22" y="16" width="16" height="18" fill={`url(#otto-wall-${uid})`} />
            <rect x="36.5" y="16" width="1.5" height="18" fill={wallSide} opacity="0.7" />
            <path d="M22 16 L30 9 L38 16 Z" fill={roof} />
            <path d="M30 9 L38 16 L34 16 L30 11 Z" fill={roofSide} opacity="0.7" />
            {/* flag over the hall */}
            <line x1="30" y1="9" x2="30" y2="2" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 2 L38 4.5 L30 7 Z" fill="#3E7FB4" />
            </g>
            {/* tower windows + hall window + gate */}
            <path d="M16 18 L16 23 L19 23 L19 18 Q17.5 16 16 18 Z" fill="#37474F" opacity="0.85" />
            <path d="M41 18 L41 23 L44 23 L44 18 Q42.5 16 41 18 Z" fill="#37474F" opacity="0.85" />
            <rect x="26" y="19" width="8" height="5" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M30 19 L30 24 M26 21.5 L34 21.5" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M27 34 L27 29 Q30 26.5 33 29 L33 34 Z" fill="#5C4A33" />
          </g>
        )}
        {item.kind === "edinburghspire" && (
          <g>
            {/* stepped stone base */}
            <rect x="12" y="50" width="36" height="5" rx="1" fill="#9AA5AD" />
            <rect x="44" y="50" width="4" height="5" rx="1" fill="#7E8890" opacity="0.7" />
            <rect x="16" y="45" width="28" height="5" rx="1" fill="#B9C2C8" />
            <rect x="40" y="45" width="4" height="5" rx="1" fill="#8A949B" opacity="0.7" />
            {/* arched opening at the foot */}
            <path d="M25 50 L25 42 Q30 38 35 42 L35 50 Z" fill="#37474F" opacity="0.85" />
            {/* the spire: tall, tapering, Gothic */}
            <polygon points="20,45 40,45 35,12 30,3 25,12" fill={`url(#otto-stone-${uid})`} />
            <polygon points="30,3 35,12 40,45 36,45 33,12" fill="#7E8890" opacity="0.55" />
            <polygon points="20,45 25,12 30,3 28,12 24,45" fill="#FFFFFF" opacity="0.12" />
            {/* vertical ribs + niches */}
            <path d="M26 44 L28.5 14 M34 44 L31.5 14 M30 44 L30 12" stroke="#8A949B" strokeWidth="0.9" opacity="0.6" fill="none" />
            <path d="M28 38 L28 33 Q30 30.5 32 33 L32 38 Z" fill="#37474F" opacity="0.7" />
            <path d="M28.5 26 L28.5 22 Q30 20 31.5 22 L31.5 26 Z" fill="#37474F" opacity="0.7" />
            {/* corner pinnacles */}
            <g fill="#B9C2C8">
              <path d="M17 45 L17 30 L20 24 L23 30 L23 45 Z" />
              <path d="M37 45 L37 30 L40 24 L43 30 L43 45 Z" />
            </g>
            <path d="M20 24 L20 20 M40 24 L40 20" stroke="#37474F" strokeWidth="1" />
            <circle cx="20" cy="19" r="1" fill="#37474F" />
            <circle cx="40" cy="19" r="1" fill="#37474F" />
            {/* cross finial */}
            <path d="M30 3 L30 0 M28 1.5 L32 1.5" stroke="#37474F" strokeWidth="1" />
            {/* tiny statue in the arch */}
            <circle cx="30" cy="44" r="1.6" fill="#D8DEE2" />
            <path d="M28.5 50 L28.5 46 Q30 44.5 31.5 46 L31.5 50 Z" fill="#D8DEE2" />
          </g>
        )}
        {item.kind === "edinburghbagpiper" && (
          <g>
            {/* low stone wall the piper stands beside */}
            <rect x="4" y="42" width="52" height="11" rx="1" fill="#8A938F" />
            <rect x="52" y="42" width="4" height="11" rx="1" fill="#6E7673" opacity="0.7" />
            <rect x="4" y="42" width="52" height="2" rx="1" fill="#FFFFFF" opacity="0.18" />
            <path d="M4 47 L56 47 M14 42 L14 47 M28 42 L28 47 M42 42 L42 47 M20 47 L20 53 M36 47 L36 53" stroke="#6E7673" strokeWidth="0.8" opacity="0.6" />
            {/* the piper: small, muted, clearly a background person —
                no animal outfit, no bright colours, no face detail */}
            <g className="otto-amb-sway" style={swayStyle}>
              {/* legs + dark kilt */}
              <rect x="26" y="44" width="2.6" height="8" fill="#3A4550" />
              <rect x="31.4" y="44" width="2.6" height="8" fill="#3A4550" />
              <path d="M25 38 L35 38 L36 45 L24 45 Z" fill="#4A5560" />
              <path d="M25 38 L35 38 L35.5 41 L24.5 41 Z" fill="#5A3B3B" opacity="0.6" />
              {/* jacket */}
              <rect x="24.5" y="27" width="11" height="12" rx="3" fill="#37474F" />
              <rect x="33.5" y="27" width="2" height="12" rx="1" fill="#263238" opacity="0.7" />
              <path d="M30 27 L30 39" stroke="#263238" strokeWidth="0.8" opacity="0.6" />
              {/* head + dark cap */}
              <circle cx="30" cy="22.5" r="3.6" fill="#C9A184" />
              <path d="M26.4 21.5 Q30 17.5 33.6 21.5 L33.6 20 Q30 17 26.4 20 Z" fill="#263238" />
              <rect x="26.2" y="20" width="7.6" height="1.8" rx="0.9" fill="#263238" />
              {/* the bag under the arm + drones over the shoulder */}
              <ellipse cx="36.5" cy="33" rx="3.4" ry="4.2" fill="#5C4A33" />
              <path d="M33 28 L38 18 M35.5 29 L40 20 M37 30 L42 22" stroke="#37474F" strokeWidth="1.3" strokeLinecap="round" />
              <circle cx="38" cy="17.5" r="1" fill="#37474F" />
              <circle cx="40" cy="19.5" r="1" fill="#37474F" />
              <circle cx="42" cy="21.5" r="1" fill="#37474F" />
              {/* chanter held down in front */}
              <path d="M32 33 L31 40" stroke="#37474F" strokeWidth="1.4" strokeLinecap="round" />
              {/* a few coins in a flat cap on the ground */}
              <ellipse cx="42" cy="52.5" rx="3.4" ry="1.4" fill="#263238" />
              <circle cx="41" cy="52" r="0.8" fill="#E8B93C" />
              <circle cx="43" cy="52.2" r="0.8" fill="#E8B93C" />
            </g>
          </g>
        )}
        {item.kind === "praguebridge" && (
          <g>
            {/* the Vltava below the bridge */}
            <ellipse cx="30" cy="54" rx="29" ry="4" fill={`url(#otto-water-${uid})`} />
            <path d="M6 53 q5 -2 10 0 t10 0 t10 0 t10 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            {/* bridge body with three arches */}
            <rect x="2" y="36" width="56" height="14" fill={`url(#otto-stone-${uid})`} />
            <rect x="2" y="36" width="56" height="2" fill="#FFFFFF" opacity="0.18" />
            <path d="M8 50 L8 42 Q12 38 16 42 L16 50 Z" fill={waterDark} />
            <path d="M26 50 L26 42 Q30 38 34 42 L34 50 Z" fill={waterDark} />
            <path d="M44 50 L44 42 Q48 38 52 42 L52 50 Z" fill={waterDark} />
            {/* parapet + balusters */}
            <rect x="2" y="33" width="56" height="3.5" rx="1" fill="#B9C2C8" />
            <path d="M6 33 L6 36.5 M12 33 L12 36.5 M20 33 L20 36.5 M40 33 L40 36.5 M48 33 L48 36.5 M54 33 L54 36.5" stroke="#8A949B" strokeWidth="1" />
            {/* statues on pedestals along the deck */}
            <rect x="13" y="27" width="7" height="6" rx="1" fill="#9AA5AD" />
            <rect x="18.5" y="27" width="1.5" height="6" fill="#7E8890" opacity="0.7" />
            <path d="M14.5 27 L14.5 20 Q16.5 17.5 18.5 20 L18.5 27 Z" fill="#B9C2C8" />
            <circle cx="16.5" cy="16.5" r="1.8" fill="#B9C2C8" />
            <rect x="40" y="27" width="7" height="6" rx="1" fill="#9AA5AD" />
            <rect x="45.5" y="27" width="1.5" height="6" fill="#7E8890" opacity="0.7" />
            <path d="M41.5 27 L41.5 20 Q43.5 17.5 45.5 20 L45.5 27 Z" fill="#B9C2C8" />
            <circle cx="43.5" cy="16.5" r="1.8" fill="#B9C2C8" />
            {/* Old Town tower at the near end */}
            <rect x="2" y="16" width="8" height="20" fill={`url(#otto-stone-${uid})`} />
            <rect x="8.5" y="16" width="1.5" height="20" fill="#7E8890" opacity="0.6" />
            <path d="M1 16 L6 7 L11 16 Z" fill={roof} />
            <path d="M6 7 L11 16 L8.5 16 L6 9 Z" fill={roofSide} opacity="0.7" />
            <path d="M4 22 L4 27 L8 27 L8 22 Q6 20 4 22 Z" fill="#37474F" opacity="0.85" />
            {/* lamps with a warm glow */}
            <line x1="24" y1="33" x2="24" y2="25" stroke="#37474F" strokeWidth="1.2" />
            <line x1="36" y1="33" x2="36" y2="25" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-pulse-soft" style={pulseStyle} fill="#FFE082">
              <circle cx="24" cy="24" r="2.6" opacity="0.3" />
              <circle cx="24" cy="24" r="1.5" />
              <circle cx="36" cy="24" r="2.6" opacity="0.3" />
              <circle cx="36" cy="24" r="1.5" />
            </g>
          </g>
        )}
        {item.kind === "pragueclock" && (
          <g>
            {/* tower */}
            <rect x="18" y="10" width="24" height="46" fill={`url(#otto-stone-${uid})`} />
            <rect x="40.5" y="10" width="1.5" height="46" fill="#7E8890" opacity="0.6" />
            <rect x="18" y="10" width="1.6" height="46" fill="#FFFFFF" opacity="0.18" />
            {/* pointed roof + finial */}
            <path d="M17 10 L30 1 L43 10 Z" fill={roof} />
            <path d="M30 1 L43 10 L38 10 L30 3 Z" fill={roofSide} opacity="0.7" />
            <circle cx="30" cy="1.5" r="1.2" fill="#E8B93C" />
            {/* the astronomical dial: coloured rings, same time as the
                town clock (shared seeded hands) */}
            <circle cx="30" cy="31" r="11.5" fill="#F7F3EA" stroke="#8A6A1F" strokeWidth="1.4" />
            <circle cx="30" cy="31" r="9" fill="none" stroke="#3E7FB4" strokeWidth="1.6" />
            <circle cx="30" cy="31" r="6.5" fill="none" stroke="#C94F3D" strokeWidth="1.2" />
            <circle cx="30" cy="31" r="4" fill="#FFE082" opacity="0.7" />
            <g fill="#37474F">
              <circle cx="30" cy="21.5" r="0.9" />
              <circle cx="30" cy="40.5" r="0.9" />
              <circle cx="20.5" cy="31" r="0.9" />
              <circle cx="39.5" cy="31" r="0.9" />
            </g>
            <line x1="30" y1="31" x2={clockHands.hx} y2={clockHands.hy} stroke="#37474F" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="31" x2={clockHands.mx} y2={clockHands.my} stroke="#37474F" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="30" cy="31" r="1.4" fill="#37474F" />
            {/* calendar dial below */}
            <circle cx="30" cy="47" r="4.5" fill="#3E7FB4" stroke="#8A6A1F" strokeWidth="1" />
            <circle cx="30" cy="47" r="2.4" fill="#FFE082" />
            <path d="M30 44.5 L30 49.5 M27.5 47 L32.5 47" stroke="#8A6A1F" strokeWidth="0.7" />
            {/* small windows above the dial */}
            <path d="M22 14 L22 19 L25.5 19 L25.5 14 Q23.75 12 22 14 Z" fill="#37474F" opacity="0.85" />
            <path d="M34.5 14 L34.5 19 L38 19 L38 14 Q36.25 12 34.5 14 Z" fill="#37474F" opacity="0.85" />
            {/* door + small window at the base */}
            <path d="M19 56 L19 50 Q21.5 47.5 24 50 L24 56 Z" fill="#5C4A33" />
            <rect x="36" y="50" width="4" height="5" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.7" />
            {/* stone courses beside the dial */}
            <path d="M18 44 L24 44 M36 44 L42 44" stroke="#8A949B" strokeWidth="0.8" opacity="0.5" />
          </g>
        )}
        {item.kind === "praguecastle" && (
          <g>
            {/* the castle hill */}
            <ellipse cx="30" cy="58" rx="30" ry="7" fill={leafDark} />
            <ellipse cx="24" cy="56" rx="18" ry="4" fill={leaf} opacity="0.8" />
            {/* palace wing with red roofs */}
            <rect x="6" y="36" width="48" height="14" fill={`url(#otto-wall-${uid})`} />
            <rect x="52" y="36" width="2" height="14" fill={wallSide} opacity="0.7" />
            <rect x="5" y="33" width="50" height="4" rx="1" fill={roof} />
            <rect x="5" y="33" width="50" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.2" />
            {/* windows along the wing */}
            <g fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.7">
              <rect x="9" y="39" width="4" height="6" rx="1" />
              <rect x="15" y="39" width="4" height="6" rx="1" />
              <rect x="41" y="39" width="4" height="6" rx="1" />
              <rect x="47" y="39" width="4" height="6" rx="1" />
            </g>
            {/* St Vitus: twin Gothic spires over the nave */}
            <rect x="21" y="24" width="18" height="12" fill={`url(#otto-stone-${uid})`} />
            <path d="M21 24 L25.5 8 L30 24 Z" fill="#8A949B" />
            <path d="M30 24 L34.5 8 L39 24 Z" fill="#8A949B" />
            <path d="M25.5 8 L30 24 L28 24 L25.5 12 Z" fill="#6E767D" opacity="0.7" />
            <path d="M34.5 8 L39 24 L37 24 L34.5 12 Z" fill="#6E767D" opacity="0.7" />
            <path d="M25.5 8 L25.5 4 M23.5 6 L27.5 6 M34.5 8 L34.5 4 M32.5 6 L36.5 6" stroke="#37474F" strokeWidth="1" />
            {/* rose window + portal */}
            <circle cx="30" cy="29" r="2.6" fill="#FFE082" stroke="#7E8890" strokeWidth="0.8" />
            <circle cx="30" cy="29" r="1" fill="#C94F3D" />
            <path d="M27 36 L27 32 Q30 29.5 33 32 L33 36 Z" fill="#37474F" opacity="0.85" />
            {/* small domed tower on the right + flag */}
            <rect x="46" y="26" width="7" height="10" fill={`url(#otto-stone-${uid})`} />
            <path d="M46 26 A3.5 3.5 0 0 1 53 26 Z" fill="#5E7A68" />
            <circle cx="49.5" cy="22" r="0.9" fill="#E8B93C" />
            <line x1="49.5" y1="22" x2="49.5" y2="17" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M49.5 17 L56 19 L49.5 21 Z" fill="#C94F3D" />
            </g>
          </g>
        )}
        {item.kind === "budapestparliament" && (
          <g>
            {/* riverside steps */}
            <rect x="2" y="52" width="56" height="3" rx="1" fill="#9AA5AD" />
            <rect x="4" y="49" width="52" height="3" rx="1" fill="#B9C2C8" />
            {/* the long facade */}
            <rect x="4" y="30" width="52" height="19" fill={`url(#otto-wall-${uid})`} />
            <rect x="54" y="30" width="2" height="19" fill={wallSide} opacity="0.7" />
            <rect x="4" y="30" width="52" height="1.6" fill="#FFFFFF" opacity="0.2" />
            {/* arched windows along the facade */}
            <g fill="#37474F" opacity="0.8">
              <path d="M8 40 L8 35 Q10 33 12 35 L12 40 Z" />
              <path d="M14 40 L14 35 Q16 33 18 35 L18 40 Z" />
              <path d="M20 40 L20 35 Q22 33 24 35 L24 40 Z" />
              <path d="M36 40 L36 35 Q38 33 40 35 L40 40 Z" />
              <path d="M42 40 L42 35 Q44 33 46 35 L46 40 Z" />
              <path d="M48 40 L48 35 Q50 33 52 35 L52 40 Z" />
            </g>
            <rect x="27" y="35" width="6" height="5" rx="1" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.7" />
            {/* roofline spires along the wings */}
            <g fill="#5E7A68">
              <path d="M7 30 L9.5 20 L12 30 Z" />
              <path d="M16 30 L18.5 22 L21 30 Z" />
              <path d="M39 30 L41.5 22 L44 30 Z" />
              <path d="M48 30 L50.5 20 L53 30 Z" />
            </g>
            {/* central block + dome */}
            <rect x="22" y="22" width="16" height="10" fill={`url(#otto-wall-${uid})`} />
            <path d="M22 22 A8 8 0 0 1 38 22 Z" fill="#5E7A68" />
            <path d="M26 15.5 Q30 13 34 15.5" stroke="#42663E" strokeWidth="0.9" opacity="0.6" fill="none" />
            <path d="M30 14 L30 22" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.25" />
            {/* tall spire on the dome + flag */}
            <path d="M28.5 14 L30 4 L31.5 14 Z" fill="#5E7A68" />
            <line x1="30" y1="4" x2="30" y2="1" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 1 L37 3 L30 5 Z" fill="#C94F3D" />
            </g>
            {/* entrance portal */}
            <path d="M26 49 L26 43 Q30 40 34 43 L34 49 Z" fill="#5C4A33" />
            {/* column lines on the facade */}
            <path d="M13 30 L13 49 M25 30 L25 42 M35 30 L35 42 M47 30 L47 49" stroke="#C9B48A" strokeWidth="0.8" opacity="0.6" fill="none" />
          </g>
        )}
        {item.kind === "budapestbridge" && (
          <g>
            {/* the Danube below */}
            <ellipse cx="30" cy="54" rx="29" ry="4" fill={`url(#otto-water-${uid})`} />
            <path d="M6 53 q5 -2 10 0 t10 0 t10 0 t10 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            {/* stone pylons with arched openings */}
            <rect x="12" y="14" width="9" height="30" fill={`url(#otto-stone-${uid})`} />
            <rect x="19.5" y="14" width="1.5" height="30" fill="#7E8890" opacity="0.6" />
            <rect x="12" y="14" width="1.4" height="30" fill="#FFFFFF" opacity="0.18" />
            <rect x="10.5" y="11" width="12" height="4" rx="1" fill="#9AA5AD" />
            <path d="M14.5 30 L14.5 24 Q16.5 21.5 18.5 24 L18.5 30 Z" fill="#37474F" opacity="0.85" />
            <rect x="39" y="14" width="9" height="30" fill={`url(#otto-stone-${uid})`} />
            <rect x="46.5" y="14" width="1.5" height="30" fill="#7E8890" opacity="0.6" />
            <rect x="39" y="14" width="1.4" height="30" fill="#FFFFFF" opacity="0.18" />
            <rect x="37.5" y="11" width="12" height="4" rx="1" fill="#9AA5AD" />
            <path d="M41.5 30 L41.5 24 Q43.5 21.5 45.5 24 L45.5 30 Z" fill="#37474F" opacity="0.85" />
            {/* the chains, sagging between the pylons */}
            <path d="M2 18 L16.5 11 Q30 26 43.5 11 L58 18" fill="none" stroke="#37474F" strokeWidth="1.8" />
            <path d="M20 14 L20 40 M25 17 L25 40 M30 18.5 L30 40 M35 17 L35 40 M40 14 L40 40" stroke="#37474F" strokeWidth="1" opacity="0.8" />
            {/* deck */}
            <rect x="2" y="40" width="56" height="4.5" rx="1" fill="#8A949B" />
            <rect x="2" y="40" width="56" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.25" />
            <path d="M6 42.2 L12 42.2 M18 42.2 L24 42.2 M30 42.2 L36 42.2 M42 42.2 L48 42.2 M52 42.2 L56 42.2" stroke="#FFE082" strokeWidth="0.9" />
            {/* lamps on the deck */}
            <line x1="8" y1="40" x2="8" y2="34" stroke="#37474F" strokeWidth="1.1" />
            <line x1="52" y1="40" x2="52" y2="34" stroke="#37474F" strokeWidth="1.1" />
            <g className="otto-amb-pulse-soft" style={pulseStyle} fill="#FFE082">
              <circle cx="8" cy="33" r="2.4" opacity="0.3" />
              <circle cx="8" cy="33" r="1.4" />
              <circle cx="52" cy="33" r="2.4" opacity="0.3" />
              <circle cx="52" cy="33" r="1.4" />
            </g>
            {/* pylon footings in the water */}
            <rect x="10" y="44" width="13" height="6" rx="1" fill="#9AA5AD" />
            <rect x="37" y="44" width="13" height="6" rx="1" fill="#9AA5AD" />
          </g>
        )}
        {item.kind === "budapestbastion" && (
          <g>
            {/* terrace wall with an arched colonnade */}
            <rect x="6" y="40" width="48" height="13" fill={`url(#otto-wall-${uid})`} />
            <rect x="52" y="40" width="2" height="13" fill={wallSide} opacity="0.7" />
            <rect x="6" y="40" width="48" height="1.6" fill="#FFFFFF" opacity="0.25" />
            <g fill="#37474F" opacity="0.8">
              <path d="M10 53 L10 46 Q13 43 16 46 L16 53 Z" />
              <path d="M20 53 L20 46 Q23 43 26 46 L26 53 Z" />
              <path d="M34 53 L34 46 Q37 43 40 46 L40 53 Z" />
              <path d="M44 53 L44 46 Q47 43 50 46 L50 53 Z" />
            </g>
            {/* steps up the centre */}
            <rect x="27" y="53" width="6" height="2" rx="1" fill="#9AA5AD" />
            {/* three cone-topped turrets */}
            <rect x="10" y="24" width="8" height="17" fill={`url(#otto-wall-${uid})`} />
            <rect x="16.5" y="24" width="1.5" height="17" fill={wallSide} opacity="0.7" />
            <path d="M9 24 L14 12 L19 24 Z" fill="#8A949B" />
            <path d="M14 12 L19 24 L16.5 24 L14 15 Z" fill="#6E767D" opacity="0.7" />
            <rect x="26" y="18" width="8" height="23" fill={`url(#otto-wall-${uid})`} />
            <rect x="32.5" y="18" width="1.5" height="23" fill={wallSide} opacity="0.7" />
            <path d="M25 18 L30 4 L35 18 Z" fill="#8A949B" />
            <path d="M30 4 L35 18 L32.5 18 L30 8 Z" fill="#6E767D" opacity="0.7" />
            <rect x="42" y="24" width="8" height="17" fill={`url(#otto-wall-${uid})`} />
            <rect x="48.5" y="24" width="1.5" height="17" fill={wallSide} opacity="0.7" />
            <path d="M41 24 L46 12 L51 24 Z" fill="#8A949B" />
            <path d="M46 12 L51 24 L48.5 24 L46 15 Z" fill="#6E767D" opacity="0.7" />
            {/* turret windows */}
            <path d="M12.5 30 L12.5 35 L15.5 35 L15.5 30 Q14 28 12.5 30 Z" fill="#37474F" opacity="0.85" />
            <path d="M28.5 24 L28.5 29 L31.5 29 L31.5 24 Q30 22 28.5 24 Z" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.7" />
            <path d="M44.5 30 L44.5 35 L47.5 35 L47.5 30 Q46 28 44.5 30 Z" fill="#37474F" opacity="0.85" />
            {/* flag on the tallest turret */}
            <line x1="30" y1="4" x2="30" y2="0.5" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 0.5 L37 2.5 L30 4.5 Z" fill="#C94F3D" />
            </g>
            {/* balustrade along the terrace top, between the turrets */}
            <g stroke="#B9C2C8" strokeWidth="1.4">
              <path d="M8 40 L8 37 M22 40 L22 37 M38 40 L38 37 M52 40 L52 37" />
            </g>
            <g fill="#B9C2C8">
              <rect x="6" y="36" width="4" height="1.8" rx="0.9" />
              <rect x="18" y="36" width="8" height="1.8" rx="0.9" />
              <rect x="34" y="36" width="8" height="1.8" rx="0.9" />
              <rect x="50" y="36" width="4" height="1.8" rx="0.9" />
            </g>
          </g>
        )}
        {item.kind === "barrel" && (
          <g>
            <path d="M18 22 Q14 38 18 54 L42 54 Q46 38 42 22 Z" fill={`url(#otto-wood-${uid})`} />
            {/* shaded right side of the barrel (light from top-left) */}
            <path d="M38 22 Q40 38 38 54 L42 54 Q46 38 42 22 Z" fill="#5C3D1E" opacity="0.45" />
            <path d="M22 22 Q20 38 22 54 M30 22 L30 54 M38 22 Q40 38 38 54" stroke="#6B4423" strokeWidth="1" opacity="0.55" fill="none" />
            <ellipse cx="30" cy="22" rx="12" ry="3.5" fill="#B08D5F" />
            <ellipse cx="30" cy="22" rx="12" ry="3.5" fill="none" stroke="#6B4423" strokeWidth="1" opacity="0.6" />
            <path d="M16.5 30 Q30 34 43.5 30 M16.5 46 Q30 50 43.5 46" fill="none" stroke="#37474F" strokeWidth="2.5" />
            <path d="M20 26 Q18 38 20 50" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.2" fill="none" />
          </g>
        )}
        {item.kind === "umbrella" && (
          <g>
            <line x1="30" y1="56" x2="30" y2="24" stroke="#7A5C3E" strokeWidth="3" strokeLinecap="round" />
            {/* shaded right side of the pole */}
            <line x1="31.2" y1="26" x2="31.2" y2="54" stroke="#5C3D1E" strokeWidth="1" opacity="0.5" />
            <circle cx="30" cy="10" r="2" fill="#8B5A2B" />
            {/* canopy panels */}
            <path d="M6 26 Q30 4 54 26 Q42 21 30 26 Q18 21 6 26 Z" fill="#D64541" />
            {/* shaded underside below the canopy's scalloped edge */}
            <path d="M6 26 Q18 21 30 26 Q42 21 54 26 L54 28.5 Q42 23.5 30 28.5 Q18 23.5 6 28.5 Z" fill="#A92E2A" opacity="0.5" />
            <path d="M18 13 L30 7 L30 26 L22 25 Z" fill="#FFFFFF" opacity="0.85" />
            <path d="M42 13 L30 7 L30 26 L38 25 Z" fill="#FFFFFF" opacity="0.85" />
            <path d="M30 7 L30 26 M18 13 L22 25 M42 13 L38 25" stroke="#A92E2A" strokeWidth="1" opacity="0.6" />
            <path d="M6 26 Q30 4 54 26" fill="none" stroke="#A92E2A" strokeWidth="1" />
          </g>
        )}
        {item.kind === "pond" && (
          <g>
            {/* grassy bank rim + water (no ground shadow: a hollow, not an object) */}
            <ellipse cx="30" cy="40" rx="27" ry="16" fill={leafDark} opacity="0.55" />
            <ellipse cx="30" cy="39" rx="25" ry="14.5" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="39" rx="25" ry="14.5" fill="none" stroke={waterDark} strokeWidth="1" opacity="0.6" />
            {/* sunlit top-left wash + deep centre */}
            <ellipse cx="22" cy="33" rx="12" ry="5" fill="#FFFFFF" opacity="0.18" />
            <ellipse cx="32" cy="42" rx="10" ry="4.5" fill={waterDark} opacity="0.35" />
            {/* ripples, softly pulsing */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M12 38 q6 -2 12 0 t12 0 M20 45 q6 -2 12 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
              <ellipse cx="44" cy="34" rx="4" ry="1.4" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.5" />
            </g>
            {/* lily pads (notched) + a bloom */}
            <circle cx="18" cy="42" r="4.5" fill={leaf} />
            <path d="M18 42 L22.5 38.5 L22.5 42 Z" fill={water} opacity="0.9" />
            <circle cx="43" cy="45" r="3.5" fill={leafDark} />
            <path d="M43 45 L46.5 42.5 L46.5 45 Z" fill={water} opacity="0.9" />
            <circle cx="18" cy="42" r="1.6" fill="#F2A0BC" />
            <circle cx="18" cy="42" r="0.7" fill="#E8B93C" />
            {/* reeds at the far bank, swaying */}
            <g className="otto-amb-sway" style={swayStyle}>
              <path d="M12 28 L11 18 M16 27 L16 17 M47 28 L48 19 M51 29 L52 21" stroke={leaf} strokeWidth="1.6" strokeLinecap="round" />
              <ellipse cx="11" cy="16.5" rx="1.3" ry="2.6" fill="#8B5A2B" />
              <ellipse cx="16" cy="15.5" rx="1.3" ry="2.6" fill="#8B5A2B" />
              <ellipse cx="48" cy="17.5" rx="1.3" ry="2.6" fill="#8B5A2B" />
            </g>
            {/* ducks, bobbing gently on the water */}
            <g className="otto-amb-bob" style={pulseStyle}>
              <ellipse cx="26" cy="37" rx="4.5" ry="3" fill="#FFFFFF" />
              <circle cx="29.5" cy="33.5" r="2.4" fill="#FFFFFF" />
              <circle cx="30.3" cy="33" r="0.5" fill="#1B242B" />
              <path d="M31.5 34 L34 34.8 L31.5 35.6 Z" fill="#E8722A" />
              <path d="M23 37.5 Q26 39.5 29 37.5" stroke="#C9D6DF" strokeWidth="0.8" fill="none" />
            </g>
            <g className="otto-amb-bob" style={swayStyle}>
              <ellipse cx="42" cy="41" rx="3.6" ry="2.4" fill="#F2E3C6" />
              <circle cx="44.8" cy="38.2" r="1.9" fill="#F2E3C6" />
              <circle cx="45.5" cy="37.8" r="0.45" fill="#1B242B" />
              <path d="M46.4 38.8 L48.4 39.4 L46.4 40 Z" fill="#E8722A" />
            </g>
          </g>
        )}
        {item.kind === "playground" && (
          <g>
            {/* swing frame: two A-frames + top bar */}
            <path d="M5 56 L9 14 M13 56 L9 14 M26 56 L30 14 M34 56 L30 14" stroke="#8B5A2B" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="7" y="12" width="25" height="3.4" rx="1.7" fill="#7A4E24" />
            <rect x="8" y="12.4" width="23" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
            {/* one swing, gently swinging (hinged at the top bar) */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M13 15.4 L11 38 M21 15.4 L23 38" stroke="#37474F" strokeWidth="1.4" strokeLinecap="round" />
              <rect x="9.5" y="38" width="15" height="3.4" rx="1.7" fill="#B08D5F" />
              <rect x="9.5" y="38" width="15" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.25" />
            </g>
            {/* second swing, still */}
            <path d="M25 15.4 L24 42 M31 15.4 L32 42" stroke="#37474F" strokeWidth="1.4" strokeLinecap="round" />
            <rect x="22.5" y="42" width="11" height="3.4" rx="1.7" fill="#8B5A2B" />
            {/* slide: ladder + platform + sloped chute with side rail */}
            <path d="M43 56 L43 20 M49 56 L49 20" stroke="#8B5A2B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M43 28 L49 28 M43 36 L49 36 M43 44 L49 44 M43 52 L49 52" stroke="#7A4E24" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="41" y="18" width="10" height="3" rx="1" fill="#7A4E24" />
            <polygon points="46,21 52,21 59,52 53,52" fill="#D64541" />
            <polygon points="52,21 59,52 57,52 51,24" fill="#A92E2A" opacity="0.6" />
            <line x1="48" y1="22" x2="55.5" y2="51" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" />
            <path d="M52 21 L59 52" stroke="#7A2E22" strokeWidth="1.2" opacity="0.7" />
          </g>
        )}
        {item.kind === "flowerbed" && (
          <g>
            {/* low stone border + soil */}
            <ellipse cx="30" cy="44" rx="26" ry="11" fill="#B9C2C8" />
            <ellipse cx="30" cy="43" rx="23" ry="9" fill="#6B4423" />
            <ellipse cx="30" cy="42" rx="23" ry="9" fill="#7A4E24" opacity="0.6" />
            {/* border stones: lit far side, shaded near side */}
            <g fill="#D8DEE2">
              <circle cx="10" cy="38" r="2.2" />
              <circle cx="18" cy="35.5" r="2.2" />
              <circle cx="27" cy="34.5" r="2.2" />
              <circle cx="36" cy="35" r="2.2" />
              <circle cx="44" cy="37" r="2.2" />
              <circle cx="51" cy="41" r="2.2" />
            </g>
            <g fill="#9AA5AD">
              <circle cx="14" cy="50" r="2.2" />
              <circle cx="24" cy="52" r="2.2" />
              <circle cx="34" cy="52.5" r="2.2" />
              <circle cx="44" cy="51" r="2.2" />
              <circle cx="52" cy="47" r="2.2" />
              <circle cx="8" cy="45" r="2.2" />
            </g>
            {/* many small flowers, swaying */}
            <g className="otto-amb-sway" style={swayStyle}>
              <g stroke={leaf} strokeWidth="1.4" strokeLinecap="round">
                <line x1="16" y1="44" x2="15" y2="34" />
                <line x1="22" y1="45" x2="22" y2="30" />
                <line x1="28" y1="45" x2="27" y2="32" />
                <line x1="34" y1="45" x2="35" y2="30" />
                <line x1="40" y1="44" x2="41" y2="33" />
                <line x1="46" y1="42" x2="47" y2="34" />
                <line x1="30" y1="45" x2="30" y2="28" />
              </g>
              <path d="M22 40 Q18 38 17 34 Q21 35 22 38 Z" fill={leaf} />
              <path d="M35 40 Q39 38 40 34 Q36 35 35 38 Z" fill={leafDark} />
              <circle cx="15" cy="32" r="2.6" fill="#E87AA0" />
              <circle cx="15" cy="32" r="1" fill="#E8B93C" />
              <circle cx="22" cy="28" r="2.6" fill="#E8B93C" />
              <circle cx="22" cy="28" r="1" fill="#B98F1F" />
              <circle cx="27" cy="30" r="2.6" fill="#FFFFFF" />
              <circle cx="27" cy="30" r="1" fill="#E8B93C" />
              <circle cx="35" cy="28" r="2.6" fill="#8B6BAE" />
              <circle cx="35" cy="28" r="1" fill="#E8B93C" />
              <circle cx="41" cy="31" r="2.6" fill="#D64541" />
              <circle cx="41" cy="31" r="1" fill="#FFE082" />
              <circle cx="47" cy="32" r="2.6" fill="#E8722A" />
              <circle cx="47" cy="32" r="1" fill="#FFF3C4" />
              <circle cx="30" cy="26" r="2.6" fill="#F2A0BC" />
              <circle cx="30" cy="26" r="1" fill="#E8B93C" />
            </g>
            {/* grass tufts at the bed's edge */}
            <path d="M12 52 L11 47 M48 51 L49 46" stroke={leaf} strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "clocktower" && (
          <g>
            {/* wider cast shadow for the tall tower (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* flag on top, waving */}
            <line x1="30" y1="1" x2="30" y2="5" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 1.5 L37 3.5 L30 5.5 Z" fill={theme?.accent ?? "#D65F4F"} />
            </g>
            {/* pyramid roof cap, shaded right slope + finial ball */}
            <path d="M18 10 L30 2 L42 10 Z" fill={roof} />
            <path d="M30 2 L42 10 L37 10 L30 5 Z" fill={roofSide} opacity="0.7" />
            <path d="M22 8 L30 3.5 L38 8" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" />
            <circle cx="30" cy="2" r="1.2" fill="#E8B93C" />
            {/* tower body: front + shaded right side */}
            <rect x="18" y="10" width="24" height="44" fill={`url(#otto-wall-${uid})`} />
            <polygon points="42,10 46,13 46,54 42,54" fill={wallSide} />
            <rect x="18" y="10" width="24" height="44" fill="none" stroke="#C9B48A" strokeWidth="1" opacity="0.6" />
            {/* lit left edge of the tower (light from top-left) */}
            <rect x="18.4" y="11" width="1.4" height="42" fill="#FFFFFF" opacity="0.22" />
            {/* stone quoins (corner blocks) down both edges */}
            <g fill="#C9B48A" opacity="0.75">
              <rect x="18" y="12" width="3" height="2.4" />
              <rect x="18" y="21" width="3" height="2.4" />
              <rect x="18" y="30" width="3" height="2.4" />
              <rect x="18" y="39" width="3" height="2.4" />
              <rect x="18" y="48" width="3" height="2.4" />
              <rect x="39" y="12" width="3" height="2.4" />
              <rect x="39" y="21" width="3" height="2.4" />
              <rect x="39" y="30" width="3" height="2.4" />
              <rect x="39" y="39" width="3" height="2.4" />
              <rect x="39" y="48" width="3" height="2.4" />
            </g>
            {/* bell chamber: arched opening with a brass bell inside */}
            <path d="M24.5 19 L24.5 14 Q24.5 11 30 11 Q35.5 11 35.5 14 L35.5 19 Z" fill="#37474F" />
            <path d="M24.5 19 L24.5 14 Q24.5 11 30 11 Q35.5 11 35.5 14 L35.5 19" fill="none" stroke="#C9B48A" strokeWidth="1" opacity="0.8" />
            <path d="M27 18.5 Q27 13 30 13 Q33 13 33 18.5 L34 19.5 L26 19.5 Z" fill="#D9A85F" />
            <path d="M28 17 Q28 14 30 14" fill="none" stroke="#F2D492" strokeWidth="1" strokeLinecap="round" />
            <circle cx="30" cy="20" r="0.9" fill="#8B5A2B" />
            {/* stone string course below the bell chamber */}
            <rect x="18" y="20" width="24" height="2" fill="#C9B48A" opacity="0.8" />
            <rect x="18" y="20" width="24" height="0.8" fill="#FFFFFF" opacity="0.3" />
            {/* BIGGER clock face: stone rim, cream dial, twelve ticks,
                hands showing the seeded time, glass highlight */}
            <circle cx="30" cy="31" r="11" fill="#FFF8E1" stroke="#37474F" strokeWidth="1.8" />
            <circle cx="30" cy="31" r="11" fill="none" stroke="#C9B48A" strokeWidth="3.4" opacity="0.55" />
            <g stroke="#37474F" strokeWidth="1.1" strokeLinecap="round">
              <line x1="30" y1="21" x2="30" y2="22.8" />
              <line x1="30" y1="39.2" x2="30" y2="41" />
              <line x1="20" y1="31" x2="21.8" y2="31" />
              <line x1="38.2" y1="31" x2="40" y2="31" />
            </g>
            <g stroke="#37474F" strokeWidth="0.8" strokeLinecap="round" opacity="0.8">
              <line x1="35" y1="22.3" x2="34.5" y2="23.2" />
              <line x1="38.7" y1="26" x2="37.8" y2="26.5" />
              <line x1="38.7" y1="36" x2="37.8" y2="35.5" />
              <line x1="35" y1="39.7" x2="34.5" y2="38.8" />
              <line x1="25" y1="39.7" x2="25.5" y2="38.8" />
              <line x1="21.3" y1="36" x2="22.2" y2="35.5" />
              <line x1="21.3" y1="26" x2="22.2" y2="26.5" />
              <line x1="25" y1="22.3" x2="25.5" y2="23.2" />
            </g>
            <line x1="30" y1="31" x2={clockHands.hx} y2={clockHands.hy} stroke="#37474F" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="31" x2={clockHands.mx} y2={clockHands.my} stroke="#37474F" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="30" cy="31" r="1.3" fill="#D64541" />
            <path d="M22.5 25.5 Q25 22.5 29 21.5" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.55" strokeLinecap="round" />
            {/* stone courses + staggered joints on the lower tower */}
            <path d="M18 44.5 L42 44.5 M18 49 L42 49" stroke="#C9B48A" strokeWidth="0.9" opacity="0.7" />
            <path d="M26 42.5 L26 44.5 M34 42.5 L34 44.5 M22 44.5 L22 49 M30 44.5 L30 49 M38 44.5 L38 49" stroke="#C9B48A" strokeWidth="0.8" opacity="0.5" />
            {/* narrow arched windows flanking the door */}
            <path d="M20.5 50 L20.5 46 Q20.5 44 22.5 44 Q24.5 44 24.5 46 L24.5 50 Z" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M35.5 50 L35.5 46 Q35.5 44 37.5 44 Q39.5 44 39.5 46 L39.5 50 Z" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M22.5 44 L22.5 50 M37.5 44 L37.5 50" stroke="#8B5A2B" strokeWidth="0.7" />
            {/* arched door + stone base plinth (two steps) */}
            <path d="M26 54 L26 46 Q26 43.5 30 43.5 Q34 43.5 34 46 L34 54 Z" fill="#8B5A2B" />
            <path d="M28 46 Q28 45 30 45 Q32 45 32 46 L32 54 L28 54 Z" fill="#6B4423" opacity="0.6" />
            <circle cx="32.5" cy="50" r="0.8" fill="#E8B93C" />
            <rect x="17" y="54" width="29" height="2.2" rx="1" fill="#9AA5AD" />
            <rect x="15.5" y="56" width="32" height="1.8" rx="0.9" fill="#7E8890" />
          </g>
        )}
        {item.kind === "lighthouse" && (
          <g>
            {/* light beam, softly pulsing */}
            <polygon points="30,12 58,4 58,20" fill="#FFE082" opacity="0.35" className="otto-amb-pulse-soft" style={pulseStyle} />
            <polygon points="30,12 58,8 58,16" fill="#FFF8E1" opacity="0.4" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* rock base */}
            <ellipse cx="30" cy="54" rx="20" ry="4" fill="#7E8890" />
            <ellipse cx="22" cy="52" rx="7" ry="3.4" fill="#9AA5AD" />
            <ellipse cx="38" cy="52.5" rx="8" ry="3.6" fill="#8A949B" />
            {/* tapered tower, red/white stripes */}
            <path d="M24 52 L26.5 18 L33.5 18 L36 52 Z" fill="#FFFFFF" />
            <path d="M25 42 L35 42 L35.4 47 L24.6 47 Z" fill="#D64541" />
            <path d="M25.7 30 L34.3 30 L34.6 35 L25.4 35 Z" fill="#D64541" />
            <path d="M26.2 21 L33.8 21 L34 25 L26 25 Z" fill="#D64541" />
            {/* shaded right side of the tower (light from top-left) */}
            <path d="M32 18 L33.5 18 L36 52 L33 52 Z" fill="#1B242B" opacity="0.12" />
            <path d="M24 52 L26.5 18 M36 52 L33.5 18" stroke="#C9D6DF" strokeWidth="0.8" opacity="0.7" />
            {/* gallery rail + lamp room + dome */}
            <rect x="24.5" y="15.5" width="11" height="2.6" rx="1" fill="#37474F" />
            <path d="M26 15.5 L26 13 M30 15.5 L30 13 M34 15.5 L34 13" stroke="#37474F" strokeWidth="1" />
            <rect x="26" y="8" width="8" height="7" rx="1" fill="#37474F" />
            <circle cx="30" cy="11.5" r="2.4" fill="#FFE082" />
            <circle cx="29.2" cy="10.7" r="0.8" fill="#FFF8E1" />
            <path d="M25 8 L30 3 L35 8 Z" fill="#D64541" />
            <circle cx="30" cy="2.6" r="0.9" fill="#37474F" />
            {/* door + windows */}
            <rect x="28" y="44" width="4.5" height="8" rx="2" fill="#37474F" />
            <rect x="28.8" y="27" width="2.6" height="3.4" rx="0.6" fill="#FFE082" stroke="#37474F" strokeWidth="0.6" />
            <rect x="28.6" y="37" width="2.8" height="3.4" rx="0.6" fill="#FFE082" stroke="#37474F" strokeWidth="0.6" />
          </g>
        )}
        {item.kind === "incaruin" && (
          <g>
            {/* wide cast shadow for the stone walls */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* tall left wall with a trapezoidal Inca doorway */}
            <path d="M8 55 L8 20 L26 20 L26 55 Z" fill="#B8A88F" />
            {/* lit left edge + shaded right side (sun is top-left) */}
            <rect x="8" y="20" width="2.4" height="35" fill="#FFFFFF" opacity="0.22" />
            <rect x="23.6" y="20" width="2.4" height="35" fill="#5C4A35" opacity="0.25" />
            {/* irregular stone-block joints */}
            <path d="M8 28 L26 28 M8 37 L26 37 M8 46 L26 46" stroke="#8A7A64" strokeWidth="0.9" opacity="0.7" />
            <path d="M15 20 L15 28 M19 28 L19 37 M12 37 L12 46 M21 46 L21 55" stroke="#8A7A64" strokeWidth="0.9" opacity="0.7" />
            {/* trapezoidal doorway, dark inside */}
            <path d="M13 55 L15 36 L21 36 L23 55 Z" fill="#4A3B2C" />
            <path d="M15 36 L21 36" stroke="#D9C9A8" strokeWidth="1.2" />
            {/* lower right wall, stepped down */}
            <path d="M26 55 L26 32 L52 32 L52 55 Z" fill="#A8987E" />
            <rect x="26" y="32" width="2.4" height="23" fill="#FFFFFF" opacity="0.18" />
            <rect x="49.6" y="32" width="2.4" height="23" fill="#5C4A35" opacity="0.28" />
            <path d="M26 41 L52 41 M26 49 L52 49" stroke="#8A7A64" strokeWidth="0.9" opacity="0.7" />
            <path d="M34 32 L34 41 M44 41 L44 49 M38 49 L38 55" stroke="#8A7A64" strokeWidth="0.9" opacity="0.7" />
            {/* a small window opening in the low wall */}
            <path d="M38 44 L39.5 36 L43.5 36 L45 44 Z" fill="#4A3B2C" />
            {/* grass + moss growing on the old stones */}
            <g stroke={leaf} strokeWidth="1" strokeLinecap="round">
              <path d="M11 20 L10 16 M13 20 L13 15.5 M15 20 L16 16.5" fill="none" />
              <path d="M30 32 L29 28 M33 32 L33 27.5 M36 32 L37 28.5" fill="none" />
              <path d="M46 32 L45 28 M48 32 L48 27.5" fill="none" />
            </g>
            <ellipse cx="10" cy="24" rx="2.5" ry="1.6" fill={leafDark} opacity="0.55" />
            <ellipse cx="48" cy="38" rx="2.5" ry="1.6" fill={leafDark} opacity="0.55" />
            {/* fallen stones at the foot of the walls */}
            <ellipse cx="20" cy="54" rx="4" ry="2" fill="#9A8871" />
            <ellipse cx="42" cy="54.5" rx="3.4" ry="1.8" fill="#8A7A64" />
          </g>
        )}
        {item.kind === "christstatue" && (
          <g>
            {/* wide cast shadow for the mountain */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* Corcovado: steep green peak the statue stands on */}
            <path d="M4 55 L30 30 L56 55 Z" fill="#5E7A5A" />
            {/* shaded right slope + sunlit left slope */}
            <path d="M30 30 L56 55 L38 55 Z" fill="#3E5E3C" opacity="0.6" />
            <path d="M30 30 L4 55 L20 55 Z" fill="#7FA07A" opacity="0.55" />
            {/* rock outcrops on the slopes */}
            <path d="M14 47 L18 41 L22 47 Z" fill="#8A9A8A" opacity="0.7" />
            <path d="M40 49 L44 43 L48 49 Z" fill="#6B7E6B" opacity="0.8" />
            {/* mist drifting around the mountain's foot */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="14" cy="52" rx="10" ry="2.6" fill="#FFFFFF" opacity="0.3" />
              <ellipse cx="46" cy="53" rx="9" ry="2.4" fill="#FFFFFF" opacity="0.28" />
            </g>
            {/* stone pedestal on the summit */}
            <rect x="24" y="26" width="12" height="6" rx="1" fill="#9AA5AD" />
            <rect x="33" y="26" width="3" height="6" rx="1" fill="#7E8890" opacity="0.7" />
            <rect x="25" y="26.4" width="10" height="1" rx="0.5" fill="#FFFFFF" opacity="0.25" />
            {/* the figure: robe, head, arms outstretched wide */}
            <path d="M26 17 Q30 14 34 17 L35.5 29 L24.5 29 Z" fill={`url(#otto-stone-${uid})`} />
            {/* shaded right side of the robe + lit left edge */}
            <path d="M33 15.5 L34 17 L35.5 29 L33 29 Z" fill="#7E8890" opacity="0.45" />
            <path d="M26.5 18 Q25.8 23 26.5 28" fill="none" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.35" />
            <path d="M28.5 19 L28.5 28 M31.5 19 L31.5 28" stroke="#8A949B" strokeWidth="0.8" opacity="0.5" />
            <circle cx="30" cy="11.5" r="3.2" fill={`url(#otto-stone-${uid})`} />
            <ellipse cx="28.8" cy="10.4" rx="1.1" ry="0.8" fill="#FFFFFF" opacity="0.3" />
            {/* outstretched arms, slightly upswept */}
            <path d="M26.5 18.5 L13 14" stroke="#B9C2C8" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M33.5 18.5 L47 14" stroke="#B9C2C8" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="12.2" cy="13.7" r="1.5" fill="#B9C2C8" />
            <circle cx="47.8" cy="13.7" r="1.5" fill="#B9C2C8" />
          </g>
        )}
        {item.kind === "riopalm" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* wider cast shadow for the broad crown */}
            <ellipse cx="34" cy="55.5" rx="23" ry="3.2" fill={`url(#otto-dshadow-${uid})`} />
            {/* curved trunk, leaning gently */}
            <path d="M28 55 Q30 40 33 24 L37 24 Q34 40 33 55 Z" fill={`url(#otto-wood-${uid})`} />
            {/* trunk rings + lit left edge */}
            <path d="M29 48 Q31 49 32.8 48 M29.8 41 Q32 42 33.6 41 M31 34 Q33 35 34.8 34" stroke="#6B4423" strokeWidth="0.9" opacity="0.6" fill="none" />
            <path d="M29.4 50 Q30.5 38 32.8 26" stroke="#C89B6A" strokeWidth="1.2" opacity="0.55" fill="none" />
            {/* fronds radiating from the crown */}
            <g stroke={leaf} strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M35 24 Q46 12 54 17" />
              <path d="M35 24 Q25 10 16 15" />
              <path d="M35 24 Q48 21 55 28" />
              <path d="M35 24 Q23 21 15 29" />
              <path d="M35 24 Q39 10 44 6" />
              <path d="M35 24 Q30 11 25 7" />
              <path d="M35 24 Q41 27 43 33" />
              <path d="M35 24 Q29 27 27 33" />
            </g>
            {/* sunlit frond tips on the sun side (top-left) */}
            <g stroke="#8FD98F" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.8">
              <path d="M28 12 Q25 10 16 15" />
              <path d="M27 25 Q23 22 15 29" />
              <path d="M31 13 Q30 11 25 7" />
            </g>
            {/* coconuts tucked under the crown */}
            <circle cx="33" cy="26" r="2" fill="#6B4423" />
            <circle cx="37" cy="27" r="1.8" fill="#7A4E24" />
            <circle cx="32.4" cy="25.4" r="0.6" fill="#C89B6A" opacity="0.8" />
          </g>
        )}
        {item.kind === "steppyramid" && (
          <g>
            {/* wide cast shadow for the pyramid */}
            <ellipse cx="34" cy="55.5" rx="27" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* four stepped tiers, warm limestone */}
            <rect x="6" y="46" width="48" height="9" fill="#C9B48A" />
            <rect x="12" y="38" width="36" height="8" fill="#C2AC82" />
            <rect x="18" y="30" width="24" height="8" fill="#BBA67C" />
            <rect x="24" y="22" width="12" height="8" fill="#B39E75" />
            {/* shaded right side of every tier (sun is top-left) */}
            <rect x="48" y="46" width="6" height="9" fill="#8A6B3F" opacity="0.4" />
            <rect x="42" y="38" width="6" height="8" fill="#8A6B3F" opacity="0.4" />
            <rect x="36" y="30" width="6" height="8" fill="#8A6B3F" opacity="0.4" />
            <rect x="31" y="22" width="5" height="8" fill="#8A6B3F" opacity="0.4" />
            {/* sunlit top edge of every tier */}
            <rect x="6" y="46" width="48" height="1.4" fill="#FFFFFF" opacity="0.28" />
            <rect x="12" y="38" width="36" height="1.4" fill="#FFFFFF" opacity="0.28" />
            <rect x="18" y="30" width="24" height="1.4" fill="#FFFFFF" opacity="0.28" />
            <rect x="24" y="22" width="12" height="1.4" fill="#FFFFFF" opacity="0.28" />
            {/* stone-block joints on the tiers */}
            <path d="M18 46 L18 55 M30 46 L30 55 M42 46 L42 55" stroke="#8A7A64" strokeWidth="0.8" opacity="0.5" />
            <path d="M22 38 L22 46 M38 38 L38 46" stroke="#8A7A64" strokeWidth="0.8" opacity="0.5" />
            {/* central staircase, widening toward the base */}
            <path d="M27 22 L33 22 L38 55 L22 55 Z" fill="#D9C49A" />
            <path d="M30 22 L30 55 L38 55 L33 22 Z" fill="#B8A078" opacity="0.55" />
            <path d="M26 30 L34 30 M25 38 L35 38 M24 46 L36 46 M23 52 L37 52" stroke="#8A7A64" strokeWidth="0.9" opacity="0.6" />
            {/* temple on top, with a dark doorway */}
            <rect x="25" y="13" width="10" height="9" fill="#C9B48A" />
            <rect x="24" y="12" width="12" height="2.4" rx="0.8" fill="#8A6B3F" />
            <rect x="32" y="13" width="3" height="9" fill="#8A6B3F" opacity="0.4" />
            <rect x="28" y="16.5" width="4" height="5.5" rx="0.6" fill="#4A3B2C" />
            {/* grass tufts reclaiming the base */}
            <g stroke={leaf} strokeWidth="1" strokeLinecap="round">
              <path d="M8 55 L7 51 M10 55 L10 50.5 M12 55 L13 51.5" fill="none" />
              <path d="M48 55 L47 51 M50 55 L50 50.5 M52 55 L53 51.5" fill="none" />
            </g>
          </g>
        )}
        {item.kind === "burjkhalifa" && (
          <g>
            {/* wide cast shadow for the tower */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* podium base */}
            <rect x="14" y="50" width="32" height="5" rx="1" fill="#6B7E8C" />
            <rect x="42" y="50" width="4" height="5" rx="1" fill="#4E5E6A" opacity="0.7" />
            <rect x="15" y="50.4" width="30" height="1" rx="0.5" fill="#FFFFFF" opacity="0.2" />
            {/* tower in three setbacks, tapering to the spire */}
            <rect x="20" y="34" width="20" height="16" fill="#7FA8C9" />
            <rect x="23" y="20" width="14" height="14" fill="#8FB4D2" />
            <rect x="26" y="8" width="8" height="12" fill="#9DBFDB" />
            {/* shaded right side of every setback (sun is top-left) */}
            <rect x="36" y="34" width="4" height="16" fill="#3E6B8A" opacity="0.45" />
            <rect x="33" y="20" width="4" height="14" fill="#3E6B8A" opacity="0.45" />
            <rect x="31" y="8" width="3" height="12" fill="#3E6B8A" opacity="0.45" />
            {/* lit left edge of every setback */}
            <rect x="20" y="34" width="2" height="16" fill="#FFFFFF" opacity="0.3" />
            <rect x="23" y="20" width="2" height="14" fill="#FFFFFF" opacity="0.3" />
            <rect x="26" y="8" width="1.6" height="12" fill="#FFFFFF" opacity="0.3" />
            {/* glass windows: tiny lit + shaded panes */}
            <g fill="#DCE9F2" opacity="0.7">
              <rect x="23" y="37" width="2" height="3" />
              <rect x="28" y="37" width="2" height="3" />
              <rect x="33" y="37" width="2" height="3" />
              <rect x="23" y="43" width="2" height="3" />
              <rect x="28" y="43" width="2" height="3" />
              <rect x="33" y="43" width="2" height="3" />
              <rect x="26" y="23" width="2" height="3" />
              <rect x="31" y="23" width="2" height="3" />
              <rect x="26" y="29" width="2" height="3" />
              <rect x="31" y="29" width="2" height="3" />
            </g>
            <g fill="#FFE082">
              <rect x="28" y="40" width="2" height="3" />
              <rect x="28" y="26" width="2" height="3" />
            </g>
            {/* needle spire */}
            <path d="M28.5 8 L30 1 L31.5 8 Z" fill="#5F748C" />
            <circle cx="30" cy="1.6" r="0.9" fill="#FFE082" />
          </g>
        )}
        {item.kind === "alpschalet" && (
          <g>
            {/* wide cast shadow for the chalet */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* snow drift at the foot of the walls */}
            <ellipse cx="30" cy="55" rx="24" ry="3.4" fill="#FFFFFF" opacity="0.85" />
            {/* log walls */}
            <rect x="12" y="32" width="36" height="23" fill={`url(#otto-wood-${uid})`} />
            <path d="M12 38 L48 38 M12 44 L48 44 M12 50 L48 50" stroke="#5C3D1E" strokeWidth="0.9" opacity="0.55" />
            {/* shaded right wall + lit left edge (sun is top-left) */}
            <rect x="44" y="32" width="4" height="23" fill="#5C3D1E" opacity="0.4" />
            <rect x="12" y="32" width="2" height="23" fill="#C89B6A" opacity="0.5" />
            {/* deep pitched roof, snow-covered, with a wide overhang */}
            <path d="M6 33 L30 13 L54 33 Z" fill="#F2F5F7" />
            <path d="M30 13 L54 33 L46 33 L30 19 Z" fill="#C9D6DF" opacity="0.8" />
            <path d="M6 33 L30 13" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
            {/* icicles hanging from the eaves */}
            <path d="M12 33 L13.4 37.5 L14.8 33 Z M22 33 L23.4 36.5 L24.8 33 Z M38 33 L39.4 37 L40.8 33 Z M48 33 L49.4 36.5 L50.8 33 Z" fill="#DCE9F2" />
            {/* chimney + rising smoke */}
            <rect x="40" y="17" width="6" height="12" fill="#8A949B" />
            <rect x="44" y="17" width="2" height="12" fill="#6B767E" opacity="0.7" />
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${smokeDelay.toFixed(2)}s`, "--otto-amb-rise": "-18px" } as React.CSSProperties}>
              <circle cx="43" cy="14" r="2.6" fill="#FFFFFF" />
            </g>
            {/* balcony with a railing, over the door */}
            <rect x="19" y="41" width="22" height="5" rx="1" fill="#7A4E24" />
            <path d="M21 41 L21 37 M26 41 L26 37 M31 41 L31 37 M36 41 L36 37 M39 41 L39 37" stroke="#7A4E24" strokeWidth="1.4" strokeLinecap="round" />
            <rect x="19" y="35.5" width="22" height="1.8" rx="0.9" fill="#8B5A2B" />
            {/* warm windows with red shutters */}
            <rect x="15" y="36" width="6" height="6" rx="0.8" fill="#FFE082" stroke="#37474F" strokeWidth="0.6" />
            <rect x="39" y="36" width="6" height="6" rx="0.8" fill="#FFE082" stroke="#37474F" strokeWidth="0.6" />
            <rect x="13" y="35.5" width="2" height="7" rx="0.5" fill="#A84A3A" />
            <rect x="45" y="35.5" width="2" height="7" rx="0.5" fill="#A84A3A" />
            {/* door with a wreath */}
            <rect x="26.5" y="46" width="7" height="9" rx="1" fill="#5C3D1E" />
            <circle cx="30" cy="49" r="1.8" fill="none" stroke={leaf} strokeWidth="1.2" />
            <circle cx="30" cy="49" r="0.6" fill="#C94F3D" />
          </g>
        )}
        {item.kind === "fishingnet" && (
          <g>
            <defs>
              <clipPath id={`otto-net-${uid}`}>
                <path d="M10 14 Q30 24 50 14 L50 46 Q30 54 10 46 Z" />
              </clipPath>
            </defs>
            {/* posts + top rope */}
            <rect x="8" y="10" width="3.4" height="46" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <rect x="48.6" y="10" width="3.4" height="46" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <path d="M10 14 Q30 24 50 14" fill="none" stroke="#8B5A2B" strokeWidth="1.6" />
            {/* draped net: mesh clipped to the sagging shape */}
            <path d="M10 14 Q30 24 50 14 L50 46 Q30 54 10 46 Z" fill="#D8DEE2" opacity="0.35" />
            <g clipPath={`url(#otto-net-${uid})`} stroke="#7E8890" strokeWidth="0.8" opacity="0.75">
              <path d="M6 14 L16 52 M14 10 L26 52 M22 10 L34 52 M30 12 L42 52 M38 10 L50 50 M46 12 L56 48" />
              <path d="M54 14 L44 52 M46 10 L34 52 M38 10 L26 52 M30 12 L18 52 M22 10 L10 50 M14 12 L4 48" />
            </g>
            <path d="M10 14 Q30 24 50 14 L50 46 Q30 54 10 46 Z" fill="none" stroke="#8B5A2B" strokeWidth="1" opacity="0.6" />
            {/* floats on the top rope + a caught fish */}
            <g fill="#E8722A">
              <circle cx="16" cy="18" r="1.6" />
              <circle cx="30" cy="21" r="1.6" />
              <circle cx="44" cy="18" r="1.6" />
            </g>
            <g transform="translate(30 38)">
              <ellipse cx="0" cy="0" rx="4.5" ry="2.4" fill="#7EC8E3" />
              <path d="M4 0 L7.5 -2.4 L7.5 2.4 Z" fill="#5FA0B8" />
              <circle cx="-2.5" cy="-0.5" r="0.6" fill="#1B242B" />
            </g>
            {/* a small barrel the net leans on */}
            <path d="M50 44 Q49 50 50 56 L57 56 Q58 50 57 44 Z" fill={`url(#otto-wood-${uid})`} />
            <path d="M49.8 49 Q53.5 50.5 57.2 49" fill="none" stroke="#37474F" strokeWidth="1.2" />
          </g>
        )}
        {item.kind === "pier" && (
          <g>
            {/* water the pier stands in */}
            <rect x="4" y="44" width="52" height="12" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M8 49 q6 -2 12 0 t12 0 t12 0 M14 53 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" strokeLinecap="round" />
            </g>
            {/* posts down into the water */}
            <rect x="10" y="34" width="3.4" height="20" rx="1" fill="#7A4E24" />
            <rect x="28" y="34" width="3.4" height="20" rx="1" fill="#7A4E24" />
            <rect x="46" y="34" width="3.4" height="20" rx="1" fill="#7A4E24" />
            {/* plank deck with gaps + grain */}
            <rect x="4" y="26" width="52" height="12" rx="2" fill="#A9743F" />
            <path d="M4 30 L56 30 M4 34 L56 34" stroke="#6B4423" strokeWidth="1" opacity="0.7" />
            <path d="M10 27.5 Q20 29 30 27.5 M34 31.5 Q44 33 54 31.5 M8 35.5 Q18 37 28 35.5" stroke="#6B4423" strokeWidth="0.8" opacity="0.4" fill="none" />
            <rect x="4" y="26" width="52" height="2" rx="1" fill="#FFFFFF" opacity="0.18" />
            {/* shaded underside of the deck */}
            <rect x="4" y="36" width="52" height="2.4" rx="1" fill="#5C3D1E" opacity="0.55" />
            {/* far railing */}
            <path d="M8 26 L8 18 M20 26 L20 18 M32 26 L32 18 M44 26 L44 18 M52 26 L52 18" stroke="#7A4E24" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="6" y="15.5" width="48" height="2.6" rx="1.3" fill="#8B5A2B" />
            <rect x="6" y="15.5" width="48" height="1" rx="0.5" fill="#FFFFFF" opacity="0.2" />
            {/* lantern on the end post, glowing */}
            <circle cx="52" cy="11" r="5" fill={`url(#otto-glow-${uid})`} />
            <rect x="50.5" y="9" width="3" height="6.5" rx="1" fill="#37474F" />
            <circle cx="52" cy="12" r="1.6" fill="#FFE082" />
          </g>
        )}
        {item.kind === "seagull" && (
          <g className="otto-amb-bob" style={pulseStyle}>
            {/* three gulls at different distances, gliding (no ground shadow: flying) */}
            <g stroke="#5A6B75" strokeWidth="1.8" fill="none" strokeLinecap="round">
              <path d="M12 26 Q18 20 24 26 Q30 20 36 26" />
            </g>
            <g stroke="#7E8890" strokeWidth="1.4" fill="none" strokeLinecap="round">
              <path d="M34 14 Q39 10 44 14 Q49 10 54 14" />
            </g>
            <g stroke="#7E8890" strokeWidth="1.2" fill="none" strokeLinecap="round">
              <path d="M6 42 Q10 38.5 14 42 Q18 38.5 22 42" />
            </g>
            <circle cx="24" cy="26" r="1.2" fill="#5A6B75" />
            <circle cx="44" cy="14" r="1" fill="#7E8890" />
            <circle cx="14" cy="42" r="0.9" fill="#7E8890" />
          </g>
        )}
        {item.kind === "bunting" && (
          <g>
            {/* posts with finials */}
            <rect x="6" y="16" width="3.4" height="40" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <rect x="50.6" y="16" width="3.4" height="40" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <circle cx="7.7" cy="15" r="1.8" fill="#8B5A2B" />
            <circle cx="52.3" cy="15" r="1.8" fill="#8B5A2B" />
            {/* sagging string + triangle flags, waving */}
            <path d="M7.7 17 Q30 30 52.3 17" fill="none" stroke="#8B5A2B" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M11.3 18.9 L20.2 22.2 L15.7 28.5 Z" fill="#D64541" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M22 22.7 L29.1 23.5 L25.5 30 Z" fill="#E8B93C" />
            </g>
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30.9 23.5 L38 22.7 L34.5 30 Z" fill="#3E9B4F" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M39.8 22.2 L48.7 18.9 L44.3 28.5 Z" fill="#3E7FB4" />
            </g>
            {/* a second, lower string */}
            <path d="M7.7 26 Q30 38 52.3 26" fill="none" stroke="#8B5A2B" strokeWidth="1" opacity="0.8" />
            <path d="M15.5 29 L22 31 L18.8 37 Z M35 32.5 L41.5 31 L38.3 37.5 Z M44 30 L50.5 27.5 L47.3 34 Z" fill="#E87AA0" opacity="0.9" />
            <path d="M25 31.8 L31.5 32.5 L28.3 38.5 Z" fill="#8B6BAE" opacity="0.9" />
          </g>
        )}
        {item.kind === "sign" && (
          <g>
            {/* post + hanging arm */}
            <rect x="28" y="14" width="4" height="42" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <rect x="31" y="15" width="1.4" height="40" rx="0.7" fill="#5C3D1E" opacity="0.5" />
            <rect x="14" y="13" width="32" height="3.2" rx="1.6" fill="#7A4E24" />
            <circle cx="30" cy="12" r="1.8" fill="#8B5A2B" />
            {/* hanging board (sways gently, hinged at the top) */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M17 16.2 L17 24 M43 16.2 L43 24" stroke="#37474F" strokeWidth="1.2" />
              <rect x="12" y="24" width="36" height="18" rx="3" fill="#B08D5F" />
              <rect x="12" y="24" width="36" height="18" rx="3" fill="none" stroke="#8B5A2B" strokeWidth="1.4" />
              <rect x="12" y="24" width="36" height="3" rx="1.5" fill="#FFFFFF" opacity="0.18" />
              <rect x="44" y="24" width="4" height="18" rx="1.5" fill="#6B4423" opacity="0.45" />
              {/* painted star + lettering squiggles */}
              <path d="M19 29.5 l1.5 3 3.3.5 -2.4 2.3 .6 3.3 -3 -1.6 -3 1.6 .6 -3.3 -2.4 -2.3 3.3 -.5 Z" fill="#E8B93C" stroke="#8B5A2B" strokeWidth="0.6" />
              <path d="M28 30.5 Q31 29 34 30.5 M28 34.5 Q32 33 36 34.5 M28 38.5 Q31 37 34 38.5" stroke="#5C3D1E" strokeWidth="1.1" fill="none" strokeLinecap="round" />
            </g>
            {/* arrow board nailed to the post below */}
            <path d="M20 46 L40 46 L44 49.5 L40 53 L20 53 Z" fill="#D9A85F" stroke="#8B5A2B" strokeWidth="1" />
            <path d="M24 49.5 L40 49.5 M37 47.5 L41 49.5 L37 51.5" stroke="#5C3D1E" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {item.kind === "cart" && (
          <g>
            {/* big spoked wheels */}
            <g>
              <circle cx="17" cy="44" r="10" fill="none" stroke="#7A4E24" strokeWidth="2.6" />
              <circle cx="17" cy="44" r="2.4" fill="#8B5A2B" />
              <path d="M17 35 L17 53 M8 44 L26 44 M10.6 37.6 L23.4 50.4 M23.4 37.6 L10.6 50.4" stroke="#8B5A2B" strokeWidth="1.4" />
              <circle cx="17" cy="44" r="10" fill="none" stroke="#5C3D1E" strokeWidth="0.8" opacity="0.5" />
            </g>
            <g>
              <circle cx="43" cy="44" r="10" fill="none" stroke="#7A4E24" strokeWidth="2.6" />
              <circle cx="43" cy="44" r="2.4" fill="#8B5A2B" />
              <path d="M43 35 L43 53 M34 44 L52 44 M36.6 37.6 L49.4 50.4 M49.4 37.6 L36.6 50.4" stroke="#8B5A2B" strokeWidth="1.4" />
              <circle cx="43" cy="44" r="10" fill="none" stroke="#5C3D1E" strokeWidth="0.8" opacity="0.5" />
            </g>
            {/* cart body: planked box + shaded side */}
            <rect x="6" y="26" width="48" height="14" rx="2" fill="#B08D5F" />
            <rect x="6" y="26" width="48" height="3" rx="1.5" fill="#8B5A2B" />
            <rect x="50" y="26" width="4" height="14" rx="1.5" fill="#6B4423" opacity="0.5" />
            <path d="M6 32 L54 32 M6 36.5 L54 36.5" stroke="#8B5A2B" strokeWidth="1" opacity="0.6" />
            <path d="M14 28 Q20 30 26 28 M34 33 Q40 35 46 33" stroke="#6B4423" strokeWidth="0.8" opacity="0.4" fill="none" />
            <rect x="8" y="26.6" width="44" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.2" />
            {/* handles */}
            <path d="M6 34 L1 30 M6 38 L1 40" stroke="#7A4E24" strokeWidth="2.2" strokeLinecap="round" />
            {/* goods: tied sacks + fruit pile */}
            <path d="M14 26 Q13 20 17 19 Q21 18 21 22 Q21 26 17 26 Z" fill="#D9C49A" stroke="#B09A6B" strokeWidth="0.8" />
            <path d="M17 19 Q17.5 16.5 19 16 M19 19 Q20 17 21.5 17" stroke="#8B5A2B" strokeWidth="1" fill="none" strokeLinecap="round" />
            <path d="M24 26 Q23 19 28 18 Q33 18 33 23 Q33 26 28 26 Z" fill="#C9B48A" stroke="#A89368" strokeWidth="0.8" />
            <circle cx="40" cy="23" r="3" fill="#E8722A" />
            <circle cx="46" cy="22" r="3" fill="#D64541" />
            <circle cx="43" cy="18.5" r="2.8" fill="#3E9B4F" />
            <circle cx="39.2" cy="22.2" r="0.8" fill="#FFFFFF" opacity="0.7" />
            <circle cx="45.2" cy="21.2" r="0.8" fill="#FFFFFF" opacity="0.7" />
          </g>
        )}
        {/* ---------- v46 fairground landmarks + life details ----------
            All original art drawn in code. Large features are exactly
            once per scene (landmark block in otto.ts); small details
            ride the seeded random pool. */}
        {item.kind === "carousel" && (
          <g>
            {/* wide cast shadow for the round platform */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* round platform: thick wooden disc with plank seams */}
            <ellipse cx="30" cy="52" rx="26" ry="5" fill="#7A4E24" />
            <ellipse cx="30" cy="50" rx="26" ry="4.5" fill="#B08D5F" />
            <path d="M8 50 Q30 54 52 50 M12 48.5 Q30 51.5 48 48.5" fill="none" stroke="#8B5A2B" strokeWidth="0.9" opacity="0.6" />
            <ellipse cx="22" cy="48.5" rx="8" ry="1.6" fill="#FFFFFF" opacity="0.18" />
            {/* centre pole, gold with a shaded right edge */}
            <rect x="28.8" y="18" width="2.4" height="32" fill="#D9A85F" />
            <rect x="30.6" y="18" width="0.6" height="32" fill="#8B5A2B" opacity="0.6" />
            {/* horse poles (static — the horses bob along them) */}
            <line x1="13" y1="20" x2="13" y2="50" stroke="#C9B48A" strokeWidth="1.2" />
            <line x1="47" y1="20" x2="47" y2="50" stroke="#C9B48A" strokeWidth="1.2" />
            {/* three horses, each bobbing on its own beat — the
                classic carousel motion (front view, so the horses
                rise and fall on their poles instead of orbiting) */}
            <g transform="translate(13 37) scale(0.7)">
              <g className="otto-amb-bob" style={pulseStyle}>
                <path d="M-7 -1 Q-11 1 -9 5" fill="none" stroke="#7A4E24" strokeWidth="1.8" strokeLinecap="round" />
                <ellipse cx="0" cy="0" rx="6.5" ry="3.6" fill="#A85F33" />
                <ellipse cx="0.5" cy="1.6" rx="5" ry="1.8" fill="#7A4E24" opacity="0.25" />
                <ellipse cx="6.5" cy="-4.5" rx="2.3" ry="4.2" fill="#A85F33" transform="rotate(28 6.5 -4.5)" />
                <ellipse cx="9.5" cy="-8" rx="2.8" ry="2.1" fill="#A85F33" transform="rotate(25 9.5 -8)" />
                <ellipse cx="11.3" cy="-7" rx="1.3" ry="1.1" fill="#E8935A" />
                <path d="M8 -10 L9 -12.5 L10 -10 Z" fill="#A85F33" />
                <path d="M4.5 -7 Q5.5 -10.5 8 -11 Q7.5 -8.5 6.5 -6.5 Z" fill="#7A4E24" />
                <path d="M4 2.5 L7.5 6 M2.5 3 L4.5 7 M-4 2.5 L-7 6 M-5.5 2 L-8.5 4.5" stroke="#A85F33" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <rect x="-3.5" y="-4.2" width="7.5" height="3" rx="1" fill="#D64541" />
                <rect x="-1.5" y="-5.8" width="4" height="2.2" rx="1" fill="#6B4423" />
                <circle cx="10" cy="-8.6" r="0.55" fill="#1B242B" />
                <ellipse cx="-1" cy="-1.6" rx="3" ry="1.1" fill="#FFFFFF" opacity="0.18" />
              </g>
            </g>
            <g transform="translate(30 35) scale(-0.7 0.7)">
              <g className="otto-amb-bob" style={swayStyle}>
                <path d="M-7 -1 Q-11 1 -9 5" fill="none" stroke="#C9C4B8" strokeWidth="1.8" strokeLinecap="round" />
                <ellipse cx="0" cy="0" rx="6.5" ry="3.6" fill="#F2F0EB" />
                <ellipse cx="0.5" cy="1.6" rx="5" ry="1.8" fill="#C9C4B8" opacity="0.4" />
                <ellipse cx="6.5" cy="-4.5" rx="2.3" ry="4.2" fill="#F2F0EB" transform="rotate(28 6.5 -4.5)" />
                <ellipse cx="9.5" cy="-8" rx="2.8" ry="2.1" fill="#F2F0EB" transform="rotate(25 9.5 -8)" />
                <ellipse cx="11.3" cy="-7" rx="1.3" ry="1.1" fill="#FFFFFF" />
                <path d="M8 -10 L9 -12.5 L10 -10 Z" fill="#F2F0EB" />
                <path d="M4.5 -7 Q5.5 -10.5 8 -11 Q7.5 -8.5 6.5 -6.5 Z" fill="#C9C4B8" />
                <path d="M4 2.5 L7.5 6 M2.5 3 L4.5 7 M-4 2.5 L-7 6 M-5.5 2 L-8.5 4.5" stroke="#F2F0EB" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <rect x="-3.5" y="-4.2" width="7.5" height="3" rx="1" fill="#3E7FB4" />
                <rect x="-1.5" y="-5.8" width="4" height="2.2" rx="1" fill="#6B4423" />
                <circle cx="10" cy="-8.6" r="0.55" fill="#1B242B" />
                <ellipse cx="-1" cy="-1.6" rx="3" ry="1.1" fill="#FFFFFF" opacity="0.35" />
              </g>
            </g>
            <g transform="translate(47 37) scale(0.7)">
              <g className="otto-amb-bob" style={bobStyle}>
                <path d="M-7 -1 Q-11 1 -9 5" fill="none" stroke="#2E2E2E" strokeWidth="1.8" strokeLinecap="round" />
                <ellipse cx="0" cy="0" rx="6.5" ry="3.6" fill="#4A4A4A" />
                <ellipse cx="0.5" cy="1.6" rx="5" ry="1.8" fill="#2E2E2E" opacity="0.35" />
                <ellipse cx="6.5" cy="-4.5" rx="2.3" ry="4.2" fill="#4A4A4A" transform="rotate(28 6.5 -4.5)" />
                <ellipse cx="9.5" cy="-8" rx="2.8" ry="2.1" fill="#4A4A4A" transform="rotate(25 9.5 -8)" />
                <ellipse cx="11.3" cy="-7" rx="1.3" ry="1.1" fill="#6B6B6B" />
                <path d="M8 -10 L9 -12.5 L10 -10 Z" fill="#4A4A4A" />
                <path d="M4.5 -7 Q5.5 -10.5 8 -11 Q7.5 -8.5 6.5 -6.5 Z" fill="#2E2E2E" />
                <path d="M4 2.5 L7.5 6 M2.5 3 L4.5 7 M-4 2.5 L-7 6 M-5.5 2 L-8.5 4.5" stroke="#4A4A4A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <rect x="-3.5" y="-4.2" width="7.5" height="3" rx="1" fill="#4B9660" />
                <rect x="-1.5" y="-5.8" width="4" height="2.2" rx="1" fill="#6B4423" />
                <circle cx="10" cy="-8.6" r="0.55" fill="#1B242B" />
                <ellipse cx="-1" cy="-1.6" rx="3" ry="1.1" fill="#FFFFFF" opacity="0.14" />
              </g>
            </g>
            {/* striped cone roof + scalloped valance + lights */}
            <path d="M4 18 L30 4 L56 18 Z" fill="#D64541" />
            <path d="M30 4 L12 18 L20 18 Z M30 4 L26 18 L34 18 Z M30 4 L40 18 L48 18 Z" fill="#FFF8E1" opacity="0.92" />
            <path d="M30 4 L56 18 L52 18 L30 6 Z" fill="#A92E2A" opacity="0.45" />
            <path d="M4 18 L56 18 L56 19.5 L4 19.5 Z" fill="#A92E2A" opacity="0.85" />
            <path d="M4 19.5 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0 q3.25 3.5 6.5 0" fill="none" stroke="#A92E2A" strokeWidth="1" opacity="0.7" />
            <g className="otto-amb-pulse-soft" style={pulseStyle} fill="#FFE082">
              <circle cx="9" cy="17" r="1.1" />
              <circle cx="18" cy="17" r="1.1" />
              <circle cx="27" cy="17" r="1.1" />
              <circle cx="36" cy="17" r="1.1" />
              <circle cx="45" cy="17" r="1.1" />
              <circle cx="52" cy="17" r="1.1" />
            </g>
            {/* pennants on the roof + a slowly spinning star finial */}
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M10 14 L16 15.5 L10 17 Z" fill="#E8B93C" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M50 14 L44 15.5 L50 17 Z" fill="#3E7FB4" />
            </g>
            <g className="otto-amb-spin-slow" style={spinStyle}>
              <path d="M30 -2.8 l0.9 1.8 2 0.3 -1.45 1.4 0.35 2 -1.8 -0.95 -1.8 0.95 0.35 -2 -1.45 -1.4 2 -0.3 Z" fill="#E8B93C" stroke="#B98F1F" strokeWidth="0.5" />
            </g>
          </g>
        )}
        {/* ---------- famous-place landmarks + decor ----------
            All original art drawn in code. Landmarks are exactly
            once per scene (landmark block in otto.ts); balipalm and
            jungleruin ride the seeded random pool. */}
        {item.kind === "tajmahal" && (
          <g>
            {/* wide cast shadow for the marble platform */}
            <ellipse cx="34" cy="55.5" rx="27" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* marble platform */}
            <rect x="5" y="48" width="50" height="7" rx="1" fill="#E8E0CC" />
            <rect x="5" y="48" width="50" height="2" fill="#FFFDF4" opacity="0.7" />
            {/* minarets, one at each corner of the platform */}
            <rect x="7.5" y="18" width="3" height="30" fill="#F7F3E8" />
            <rect x="49.5" y="18" width="3" height="30" fill="#EFE9D8" />
            <rect x="7.5" y="18" width="1" height="30" fill="#FFFFFF" opacity="0.6" />
            <circle cx="9" cy="16.5" r="2.6" fill="#F7F3E8" />
            <circle cx="51" cy="16.5" r="2.6" fill="#EFE9D8" />
            <line x1="9" y1="14" x2="9" y2="11.5" stroke="#C9A227" strokeWidth="0.9" />
            <line x1="51" y1="14" x2="51" y2="11.5" stroke="#C9A227" strokeWidth="0.9" />
            <circle cx="9" cy="11" r="0.9" fill="#C9A227" />
            <circle cx="51" cy="11" r="0.9" fill="#C9A227" />
            {/* main hall */}
            <rect x="16" y="30" width="28" height="18" fill="#F7F3E8" />
            {/* lit left edge + shaded right side (sun is top-left) */}
            <rect x="16" y="30" width="2" height="18" fill="#FFFFFF" opacity="0.55" />
            <rect x="40" y="30" width="4" height="18" fill="#D9D2C0" opacity="0.8" />
            {/* great arched doorway (iwan) + side arches */}
            <path d="M26 48 L26 38 Q30 32 34 38 L34 48 Z" fill="#6B5E4A" />
            <path d="M28 48 L28 39 Q30 35.5 32 39 L32 48 Z" fill="#8A7A5E" />
            <path d="M18.5 48 L18.5 41 Q20.5 38 22.5 41 L22.5 48 Z" fill="#8A7A5E" />
            <path d="M37.5 48 L37.5 41 Q39.5 38 41.5 41 L41.5 48 Z" fill="#8A7A5E" />
            {/* drum + onion dome */}
            <rect x="24" y="26" width="12" height="4" fill="#EFE9D8" />
            <path d="M24 26 Q22 16 30 8 Q38 16 36 26 Z" fill="#FBF8EF" />
            {/* shaded right half of the dome */}
            <path d="M30 8 Q38 16 36 26 L30 26 Z" fill="#DDD5BE" opacity="0.75" />
            <ellipse cx="26.5" cy="16" rx="2.2" ry="4" fill="#FFFFFF" opacity="0.5" transform="rotate(-12 26.5 16)" />
            {/* gold finial */}
            <line x1="30" y1="8" x2="30" y2="3.5" stroke="#C9A227" strokeWidth="1" />
            <circle cx="30" cy="3" r="1.1" fill="#C9A227" />
            {/* small chhatri domes on the roofline */}
            <path d="M18 30 Q20 25 22 30 Z" fill="#EFE9D8" />
            <path d="M38 30 Q40 25 42 30 Z" fill="#EFE9D8" />
          </g>
        )}
        {item.kind === "watchtower" && (
          <g>
            {/* wall segment the tower stands on */}
            <rect x="4" y="44" width="52" height="11" fill="#A89A80" />
            <rect x="4" y="44" width="52" height="2" fill="#C4B49A" opacity="0.7" />
            {/* crenellations along the wall top */}
            <rect x="6" y="40.5" width="4" height="3.5" fill="#A89A80" />
            <rect x="14" y="40.5" width="4" height="3.5" fill="#A89A80" />
            <rect x="42" y="40.5" width="4" height="3.5" fill="#A89A80" />
            <rect x="50" y="40.5" width="4" height="3.5" fill="#A89A80" />
            {/* stone courses on the wall */}
            <path d="M4 48.5 L56 48.5 M4 52 L56 52" stroke="#8A7A62" strokeWidth="0.8" opacity="0.5" />
            {/* the tower */}
            <rect x="20" y="18" width="20" height="26" fill="#B8A888" />
            <rect x="20" y="18" width="2" height="26" fill="#D9CDB2" opacity="0.7" />
            <rect x="36" y="18" width="4" height="26" fill="#8A7A62" opacity="0.7" />
            {/* crenellated tower top */}
            <rect x="18" y="14" width="24" height="4" fill="#8A7A62" />
            <rect x="19" y="11" width="4" height="3" fill="#8A7A62" />
            <rect x="26" y="11" width="4" height="3" fill="#8A7A62" />
            <rect x="33" y="11" width="4" height="3" fill="#8A7A62" />
            <rect x="38" y="11" width="4" height="3" fill="#8A7A62" />
            {/* arched doorway + slit windows */}
            <path d="M27 44 L27 36 Q30 33 33 36 L33 44 Z" fill="#5E5240" />
            <rect x="23" y="24" width="2.5" height="5" fill="#5E5240" />
            <rect x="34.5" y="24" width="2.5" height="5" fill="#5E5240" />
            <path d="M20 30 L40 30 M20 36 L40 36" stroke="#8A7A62" strokeWidth="0.7" opacity="0.45" />
            {/* red flag on the tower, waving gently */}
            <line x1="30" y1="11" x2="30" y2="3" stroke="#6B5E4A" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 3.5 L38 5.5 L30 7.5 Z" fill="#C94F3D" />
            </g>
          </g>
        )}
        {item.kind === "kyotopagoda" && (
          <g>
            {/* stone base */}
            <rect x="16" y="50" width="28" height="5" rx="1" fill="#9A8A72" />
            <rect x="16" y="50" width="28" height="1.6" fill="#C4B49A" opacity="0.6" />
            {/* five receding tiers: white wall + dark roof with
                upturned eaves (corners curl up, ridge peaks centre) */}
            {[
              { w: 44, roofY: 44 },
              { w: 38, roofY: 36 },
              { w: 32, roofY: 28 },
              { w: 26, roofY: 20 },
              { w: 20, roofY: 12 },
            ].map((tier, i) => {
              const x0 = 30 - tier.w / 2;
              const x1 = 30 + tier.w / 2;
              const y = tier.roofY;
              return (
                <g key={i}>
                  <rect x={x0 + 5} y={y + 4} width={tier.w - 10} height={5} fill="#F0E2C0" />
                  <rect x={x0 + 5} y={y + 4} width={1.6} height={5} fill="#FFFFFF" opacity="0.5" />
                  <path d={`M${x0} ${y} Q${x0 + 4} ${y + 4} ${x0 + 8} ${y + 4} L${x1 - 8} ${y + 4} Q${x1 - 4} ${y + 4} ${x1} ${y} L${x1 - 6} ${y - 3} Q30 ${y - 6} ${x0 + 6} ${y - 3} Z`} fill="#7A4A3A" />
                  <path d={`M${x0 + 6} ${y - 3} Q30 ${y - 6} ${x1 - 6} ${y - 3}`} fill="none" stroke="#FFE9B0" strokeWidth="0.8" opacity="0.35" />
                </g>
              );
            })}
            {/* golden spire (sorin) */}
            <line x1="30" y1="7" x2="30" y2="1.5" stroke="#C9A227" strokeWidth="1" />
            <circle cx="30" cy="5" r="1.6" fill="#C9A227" />
            <circle cx="30" cy="2.5" r="1" fill="#C9A227" />
          </g>
        )}
        {item.kind === "kyototorii" && (
          <g>
            {/* vermilion pillars, tapering toward the top */}
            <path d="M12 55 L13.5 15 L17 15 L16 55 Z" fill="#C94F3D" />
            <path d="M48 55 L46.5 15 L43 15 L44 55 Z" fill="#B03A2A" />
            {/* lit left edge of the left pillar */}
            <path d="M12.6 55 L13.9 15 L14.9 15 L14.2 55 Z" fill="#E87A66" opacity="0.8" />
            {/* top lintel (kasagi), gently curved */}
            <path d="M6 13 Q30 8 54 13 L54 17 Q30 12 6 17 Z" fill="#A92E2A" />
            <path d="M6 13 Q30 8 54 13" fill="none" stroke="#E87A66" strokeWidth="0.9" opacity="0.5" />
            {/* second lintel (shimaki) + centre plaque */}
            <rect x="10" y="19" width="40" height="3" fill="#A92E2A" />
            <rect x="27" y="18" width="6" height="6" rx="0.5" fill="#2E2E2E" />
            <rect x="28" y="19" width="4" height="4" rx="0.5" fill="#E8D9B8" opacity="0.85" />
            {/* tie beam (nuki) */}
            <rect x="14" y="30" width="32" height="2.5" fill="#A92E2A" />
            {/* stone feet */}
            <ellipse cx="14" cy="55" rx="4.5" ry="1.6" fill="#9A8A72" />
            <ellipse cx="46" cy="55" rx="4.5" ry="1.6" fill="#8A7A62" />
          </g>
        )}
        {item.kind === "templegate" && (
          <g>
            {/* stone platform */}
            <rect x="5" y="52" width="50" height="3.5" rx="1" fill="#7A6A55" />
            {/* left half: stepped tower (inner edge stays at x=22) */}
            <g fill="#9A8A72">
              <rect x="8" y="40" width="14" height="12" />
              <rect x="10" y="32" width="12" height="8" />
              <rect x="12" y="25" width="10" height="7" />
              <rect x="14" y="19" width="8" height="6" />
            </g>
            <path d="M14 19 L18 10 L22 19 Z" fill="#9A8A72" />
            {/* right half, mirrored (inner edge stays at x=38) */}
            <g fill="#8A7A62">
              <rect x="38" y="40" width="14" height="12" />
              <rect x="38" y="32" width="12" height="8" />
              <rect x="38" y="25" width="10" height="7" />
              <rect x="38" y="19" width="8" height="6" />
            </g>
            <path d="M38 19 L42 10 L46 19 Z" fill="#8A7A62" />
            {/* lit left edges (sun is top-left) + carved step lines */}
            <path d="M8 40 L8 52 M10 32 L10 40 M12 25 L12 32 M14 19 L14 25" stroke="#D9CDB2" strokeWidth="1" opacity="0.6" />
            <path d="M8 44 L22 44 M10 36 L22 36 M12 29 L22 29 M38 44 L52 44 M38 36 L50 36 M38 29 L48 29" stroke="#6B5E4A" strokeWidth="0.8" opacity="0.55" />
            {/* moss + vines softening the stone */}
            <ellipse cx="11" cy="46" rx="2.5" ry="1.6" fill={leafDark} opacity="0.6" />
            <ellipse cx="49" cy="46" rx="2.5" ry="1.6" fill={leafDark} opacity="0.6" />
            <path d="M20 40 Q22 46 20 52 M40 40 Q38 46 40 52" stroke={leaf} strokeWidth="1" fill="none" opacity="0.7" />
            {/* offering baskets at the feet */}
            <rect x="11" y="50" width="4" height="2" rx="0.5" fill="#C9A227" />
            <rect x="45" y="50" width="4" height="2" rx="0.5" fill="#C9A227" />
            <circle cx="13" cy="49.4" r="0.9" fill="#E87AA0" />
            <circle cx="47" cy="49.4" r="0.9" fill="#E87AA0" />
          </g>
        )}
        {item.kind === "balipalm" && (
          <g className="otto-amb-sway" style={swayStyle}>
            {/* leaning trunk with ring marks */}
            <path d="M30 55 Q28 40 32 22" fill="none" stroke="#8A6B4A" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M29 50 Q28.6 48 29 46 M29.4 42 Q29.2 40 29.6 38 M30.4 34 Q30.4 32 30.8 30" stroke="#6B4E2E" strokeWidth="0.9" opacity="0.6" fill="none" />
            <path d="M28.6 52 Q28 40 31 24" fill="none" stroke="#C9A878" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            {/* fronds drooping from the crown */}
            <g fill="none" stroke={leaf} strokeWidth="2.4" strokeLinecap="round">
              <path d="M32 22 Q20 12 9 17" />
              <path d="M32 22 Q44 10 55 16" />
              <path d="M32 22 Q30 8 25 3" />
              <path d="M32 22 Q37 8 43 5" />
              <path d="M32 22 Q24 20 14 26" />
              <path d="M32 22 Q40 20 50 26" />
            </g>
            <g fill="none" stroke={leafDark} strokeWidth="1.4" strokeLinecap="round" opacity="0.7">
              <path d="M32 22 Q22 16 13 20" />
              <path d="M32 22 Q42 15 51 20" />
            </g>
            {/* coconuts at the crown */}
            <circle cx="29.5" cy="23.5" r="2" fill="#6B4E2E" />
            <circle cx="34" cy="24" r="1.8" fill="#7A5A34" />
            <circle cx="28.8" cy="22.8" r="0.6" fill="#C9A878" opacity="0.8" />
          </g>
        )}
        {item.kind === "angkortower" && (
          <g>
            {/* stepped base */}
            <rect x="10" y="48" width="40" height="7" fill="#A89880" />
            <rect x="14" y="42" width="32" height="6" fill="#B8A888" />
            <rect x="18" y="36" width="24" height="6" fill="#C4B49A" />
            {/* lit left edges of the steps */}
            <rect x="10" y="48" width="2" height="7" fill="#D9CDB2" opacity="0.7" />
            <rect x="14" y="42" width="2" height="6" fill="#E8DCC2" opacity="0.7" />
            <rect x="18" y="36" width="2" height="6" fill="#F0E6CE" opacity="0.7" />
            {/* tower body */}
            <rect x="21" y="20" width="18" height="16" fill="#B8A888" />
            <rect x="21" y="20" width="2" height="16" fill="#D9CDB2" opacity="0.7" />
            <rect x="35" y="20" width="4" height="16" fill="#8A7A62" opacity="0.7" />
            {/* dark doorway + carved bands */}
            <path d="M27 36 L27 28 Q30 25 33 28 L33 36 Z" fill="#5E5240" />
            <path d="M21 24 L39 24 M21 31 L39 31" stroke="#8A7A62" strokeWidth="0.8" opacity="0.5" />
            {/* lotus-bud top: layered petals */}
            <path d="M21 20 Q30 4 39 20 Z" fill="#C4B49A" />
            <path d="M24 20 Q30 8 36 20 Z" fill="#D9CDB2" />
            <path d="M30 4 Q39 12 39 20 L30 20 Z" fill="#A89880" opacity="0.6" />
            <ellipse cx="30" cy="9" rx="3" ry="5" fill="#E8DCC2" />
            <circle cx="30" cy="3.5" r="1.2" fill="#C9A227" />
            {/* small lotus buds on the base corners */}
            <path d="M11 48 Q13 42 15 48 Z" fill="#B8A888" />
            <path d="M45 48 Q47 42 49 48 Z" fill="#A89880" />
            {/* jungle vines creeping up the stone */}
            <path d="M22 36 Q20 28 23 22 M38 36 Q40 28 37 22" stroke={leaf} strokeWidth="1.1" fill="none" opacity="0.8" />
            <circle cx="22.5" cy="27" r="1.3" fill={leaf} opacity="0.8" />
            <circle cx="38" cy="29" r="1.3" fill={leaf} opacity="0.8" />
          </g>
        )}
        {item.kind === "jungleruin" && (
          <g>
            {/* tumbled stone blocks */}
            <rect x="12" y="42" width="20" height="12" rx="1" fill="#A89880" />
            <rect x="30" y="46" width="16" height="8" rx="1" fill="#96876E" />
            <g transform="rotate(-10 22 40)">
              <rect x="15" y="33" width="15" height="8" rx="1" fill="#B8A888" />
            </g>
            <g transform="rotate(8 40 42)">
              <rect x="34" y="38" width="11" height="6" rx="1" fill="#A89880" />
            </g>
            {/* lit top edges (sun is top-left) */}
            <rect x="12" y="42" width="20" height="1.8" fill="#D9CDB2" opacity="0.7" />
            <rect x="30" y="46" width="16" height="1.6" fill="#C4B49A" opacity="0.6" />
            {/* carved lines on the big block */}
            <path d="M12 47 L32 47 M12 51 L32 51" stroke="#8A7A62" strokeWidth="0.8" opacity="0.5" />
            {/* moss + vines reclaiming the stone */}
            <ellipse cx="17" cy="44" rx="3" ry="1.8" fill={leafDark} opacity="0.65" />
            <ellipse cx="36" cy="48" rx="2.6" ry="1.5" fill={leafDark} opacity="0.65" />
            <path d="M24 42 Q26 48 24 54 M40 46 Q42 50 41 54" stroke={leaf} strokeWidth="1.1" fill="none" opacity="0.8" />
            <circle cx="25" cy="47" r="1.2" fill={leaf} opacity="0.85" />
            <circle cx="41" cy="50" r="1.2" fill={leaf} opacity="0.85" />
            {/* fern tufts at the base */}
            <g stroke={leaf} strokeWidth="1.2" strokeLinecap="round" fill="none">
              <path d="M10 54 Q8 49 6 47 M10 54 Q10 48 10 45 M10 54 Q12 49 14 47" />
              <path d="M48 54 Q46 49 44 47 M48 54 Q48 48 48 45 M48 54 Q50 49 52 47" />
            </g>
          </g>
        )}
        {item.kind === "duckpond" && (
          <g>
            {/* grassy bank rim + water (no ground shadow: a hollow) */}
            <ellipse cx="30" cy="40" rx="27" ry="16" fill={leafDark} opacity="0.55" />
            <ellipse cx="30" cy="39" rx="25" ry="14.5" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="39" rx="25" ry="14.5" fill="none" stroke={waterDark} strokeWidth="1" opacity="0.6" />
            <ellipse cx="22" cy="33" rx="12" ry="5" fill="#FFFFFF" opacity="0.18" />
            <ellipse cx="32" cy="42" rx="10" ry="4.5" fill={waterDark} opacity="0.35" />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M12 38 q6 -2 12 0 t12 0 M20 45 q6 -2 12 0 t10 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
              <ellipse cx="44" cy="44" rx="4" ry="1.4" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.5" />
            </g>
            {/* lily pads + a bloom */}
            <circle cx="18" cy="46" r="4.5" fill={leaf} />
            <path d="M18 46 L22.5 42.5 L22.5 46 Z" fill={water} opacity="0.9" />
            <circle cx="43" cy="48" r="3.5" fill={leafDark} />
            <path d="M43 48 L46.5 45.5 L46.5 48 Z" fill={water} opacity="0.9" />
            <circle cx="18" cy="46" r="1.6" fill="#F2A0BC" />
            <circle cx="18" cy="46" r="0.7" fill="#E8B93C" />
            {/* wooden footbridge arching over the pond */}
            <path d="M6 32 Q30 13 54 32 L54 35 Q30 17 6 35 Z" fill={`url(#otto-wood-${uid})`} />
            <path d="M6 32 Q30 13 54 32" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" />
            <path d="M6 35 Q30 17 54 35" fill="none" stroke="#5C3D1E" strokeWidth="1.2" opacity="0.6" />
            {/* plank seams across the arched deck */}
            <path d="M14 27.5 L14 30.5 M22 23 L22 26 M30 21.5 L30 24.5 M38 23 L38 26 M46 27.5 L46 30.5" stroke="#6B4423" strokeWidth="1" opacity="0.6" />
            {/* rail posts + handrail following the arch */}
            <rect x="11" y="22.8" width="1.8" height="5.4" rx="0.6" fill="#7A4E24" />
            <rect x="21" y="18.5" width="1.8" height="5.4" rx="0.6" fill="#7A4E24" />
            <rect x="29.1" y="17.5" width="1.8" height="5.4" rx="0.6" fill="#7A4E24" />
            <rect x="37.2" y="18.5" width="1.8" height="5.4" rx="0.6" fill="#7A4E24" />
            <rect x="47.2" y="22.8" width="1.8" height="5.4" rx="0.6" fill="#7A4E24" />
            <path d="M6 27 Q30 8 54 27" fill="none" stroke="#8B5A2B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M6 30 Q30 11 54 30" fill="none" stroke="#8B5A2B" strokeWidth="1.2" opacity="0.7" />
            {/* bridge feet in the water */}
            <rect x="7" y="33" width="3" height="7" rx="1" fill="#6B4423" />
            <rect x="50" y="33" width="3" height="7" rx="1" fill="#6B4423" />
            {/* ducks, bobbing gently on the water */}
            <g className="otto-amb-bob" style={pulseStyle}>
              <ellipse cx="26" cy="42" rx="4.5" ry="3" fill="#FFFFFF" />
              <circle cx="29.5" cy="38.5" r="2.4" fill="#FFFFFF" />
              <circle cx="30.3" cy="38" r="0.5" fill="#1B242B" />
              <path d="M31.5 39 L34 39.8 L31.5 40.6 Z" fill="#E8722A" />
              <path d="M23 42.5 Q26 44.5 29 42.5" stroke="#C9D6DF" strokeWidth="0.8" fill="none" />
            </g>
            <g className="otto-amb-bob" style={swayStyle}>
              <ellipse cx="40" cy="38" rx="3.6" ry="2.4" fill="#F2E3C6" />
              <circle cx="42.8" cy="35.2" r="1.9" fill="#F2E3C6" />
              <circle cx="43.5" cy="34.8" r="0.45" fill="#1B242B" />
              <path d="M44.4 35.8 L46.4 36.4 L44.4 37 Z" fill="#E8722A" />
            </g>
            {/* reeds at the near bank, swaying */}
            <g className="otto-amb-sway" style={swayStyle}>
              <path d="M9 50 L8 42 M13 51 L13 43 M50 50 L51 43" stroke={leaf} strokeWidth="1.6" strokeLinecap="round" />
              <ellipse cx="8" cy="40.5" rx="1.3" ry="2.6" fill="#8B5A2B" />
              <ellipse cx="51" cy="41.5" rx="1.3" ry="2.6" fill="#8B5A2B" />
            </g>
          </g>
        )}
        {item.kind === "picnic" && (
          <g>
            <defs>
              <clipPath id={`otto-picnic-${uid}`}>
                <polygon points="8,42 52,42 57,57 3,57" />
              </clipPath>
            </defs>
            {/* checkered blanket, lying flat in perspective */}
            <polygon points="8,42 52,42 57,57 3,57" fill="#FFF8E1" />
            <g clipPath={`url(#otto-picnic-${uid})`}>
              <g fill="#D64541">
                <rect x="3" y="42" width="9" height="7.5" />
                <rect x="21" y="42" width="9" height="7.5" />
                <rect x="39" y="42" width="9" height="7.5" />
                <rect x="12" y="49.5" width="9" height="7.5" />
                <rect x="30" y="49.5" width="9" height="7.5" />
                <rect x="48" y="49.5" width="9" height="7.5" />
              </g>
              <g fill="#D64541" opacity="0.25">
                <rect x="12" y="42" width="9" height="7.5" />
                <rect x="30" y="42" width="9" height="7.5" />
                <rect x="48" y="42" width="9" height="7.5" />
                <rect x="3" y="49.5" width="9" height="7.5" />
                <rect x="21" y="49.5" width="9" height="7.5" />
                <rect x="39" y="49.5" width="9" height="7.5" />
              </g>
            </g>
            <polygon points="8,42 52,42 57,57 3,57" fill="none" stroke="#A92E2A" strokeWidth="1" opacity="0.6" />
            {/* soft crease folds across the blanket */}
            <path d="M18 42 Q20 50 18 57 M40 42 Q38 50 40 57" stroke="#A92E2A" strokeWidth="0.8" opacity="0.25" fill="none" />
            {/* wicker basket with a handle */}
            <path d="M24 40 Q30 29 36 40" fill="none" stroke="#8B5A2B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M22 40 L38 40 L36 50 L24 50 Z" fill="#B08D5F" />
            <path d="M38 40 L36 50 L34 50 L36 40 Z" fill="#6B4423" opacity="0.45" />
            <path d="M22.5 43 L37.5 43 M23 46.5 L37 46.5" stroke="#8B5A2B" strokeWidth="0.9" opacity="0.7" />
            <path d="M22 40 L38 40 L37.4 41.6 L22.6 41.6 Z" fill="#FFFFFF" opacity="0.2" />
            {/* baguette, apples, cheese, bottle, plates */}
            <g transform="rotate(-18 14 47)">
              <rect x="9" y="45" width="11" height="3.6" rx="1.8" fill="#D9A85F" />
              <path d="M11 45.4 L13 48.2 M15 45.4 L17 48.2" stroke="#8B5A2B" strokeWidth="0.8" />
            </g>
            <circle cx="46" cy="47" r="3" fill="#D64541" />
            <circle cx="45.2" cy="46.2" r="0.8" fill="#FFFFFF" opacity="0.8" />
            <path d="M46 44 Q47 42.5 48.5 42.5" stroke={leafDark} strokeWidth="1" fill="none" strokeLinecap="round" />
            <circle cx="51" cy="51" r="2.6" fill="#3E9B4F" />
            <circle cx="50.3" cy="50.3" r="0.7" fill="#FFFFFF" opacity="0.8" />
            <path d="M12 52 L20 52 L16 47 Z" fill="#E8B93C" stroke="#B98F1F" strokeWidth="0.7" />
            <circle cx="14.5" cy="51" r="0.7" fill="#B98F1F" opacity="0.7" />
            <circle cx="17.5" cy="50.5" r="0.6" fill="#B98F1F" opacity="0.7" />
            <rect x="43" y="42" width="4" height="9" rx="1.5" fill="#4B9660" />
            <rect x="44.2" y="39.5" width="1.6" height="3" fill="#376F48" />
            <rect x="43.4" y="43" width="1" height="7" rx="0.5" fill="#FFFFFF" opacity="0.3" />
            <ellipse cx="30" cy="53.5" rx="4" ry="1.6" fill="#FFFFFF" stroke="#C9D6DF" strokeWidth="0.7" />
            <circle cx="29" cy="53" r="1" fill="#E8722A" />
            <circle cx="31.5" cy="53.2" r="1" fill="#D64541" />
            {/* grass tufts at the blanket's corners */}
            <path d="M4 56 L3 51 M56 56 L57 51" stroke={leaf} strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "bandstand" && (
          <g>
            {/* wide cast shadow for the pavilion */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* steps + round wooden floor */}
            <rect x="12" y="51" width="36" height="4" rx="1" fill="#9AA5AD" />
            <rect x="16" y="47" width="28" height="4" rx="1" fill="#B9C2C8" />
            <ellipse cx="30" cy="47" rx="22" ry="4" fill="#B08D5F" />
            <ellipse cx="30" cy="46" rx="22" ry="3.6" fill="#C4A06B" />
            <path d="M12 46 Q30 49 48 46" fill="none" stroke="#8B5A2B" strokeWidth="0.8" opacity="0.5" />
            {/* posts with shaded right edges */}
            <g fill="#F2E3C6">
              <rect x="11" y="22" width="2.6" height="25" rx="1" />
              <rect x="23.5" y="22" width="2.6" height="25" rx="1" />
              <rect x="33.9" y="22" width="2.6" height="25" rx="1" />
              <rect x="46.4" y="22" width="2.6" height="25" rx="1" />
            </g>
            <g fill="#C9B48A" opacity="0.7">
              <rect x="12.8" y="22" width="0.8" height="25" />
              <rect x="25.3" y="22" width="0.8" height="25" />
              <rect x="35.7" y="22" width="0.8" height="25" />
              <rect x="48.2" y="22" width="0.8" height="25" />
            </g>
            {/* railings between the posts + balusters */}
            <path d="M13.6 38 L23.5 38 M26.1 38 L33.9 38 M36.5 38 L46.4 38 M13.6 42.5 L23.5 42.5 M26.1 42.5 L33.9 42.5 M36.5 42.5 L46.4 42.5" stroke="#8B5A2B" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M16 38 L16 42.5 M20 38 L20 42.5 M30 38 L30 42.5 M40 38 L40 42.5 M44 38 L44 42.5" stroke="#8B5A2B" strokeWidth="0.9" opacity="0.7" />
            {/* music stand + drum inside */}
            <line x1="30" y1="34" x2="30" y2="45" stroke="#37474F" strokeWidth="1.4" />
            <path d="M26 30 L34 30 L32.5 35 L27.5 35 Z" fill="#37474F" />
            <path d="M27.5 31.5 L32.5 31.5 M27.8 33 L32.2 33" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.7" />
            <ellipse cx="20" cy="41.5" rx="4" ry="2.4" fill="#D64541" />
            <rect x="16" y="41.5" width="8" height="4.5" rx="1" fill="#B03A34" />
            <ellipse cx="20" cy="41.5" rx="4" ry="2.4" fill="none" stroke="#7A2E22" strokeWidth="0.7" />
            <path d="M17 43.5 L23 43.5" stroke="#E8B93C" strokeWidth="0.8" opacity="0.8" />
            {/* striped cone roof + finial flag, waving */}
            <path d="M6 22 L30 6 L54 22 Z" fill={roof} />
            <path d="M30 6 L14 22 L22 22 Z M30 6 L30 22 L38 22 Z M30 6 L46 22 L52 22 Z" fill="#FFF8E1" opacity="0.85" />
            <path d="M30 6 L54 22 L49 22 L30 8 Z" fill={roofSide} opacity="0.5" />
            <path d="M6 22 L54 22 L54 23.5 L6 23.5 Z" fill={roofSide} opacity="0.7" />
            <line x1="30" y1="6" x2="30" y2="1.5" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 2 L37 4 L30 6 Z" fill={theme?.accent ?? "#D65F4F"} />
            </g>
            {/* bunting strung under the roof edge */}
            <path d="M8 24 Q30 30 52 24" fill="none" stroke="#8B5A2B" strokeWidth="0.9" opacity="0.8" />
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M14 25.5 L19 26.5 L16.5 31 Z" fill="#D64541" />
            </g>
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M27.5 27 L32.5 27 L30 31.5 Z" fill="#E8B93C" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M41 26.5 L46 25.5 L43.5 31 Z" fill="#3E7FB4" />
            </g>
          </g>
        )}
        {item.kind === "kite" && (
          <g className="otto-amb-bob" style={flutterStyle}>
            <g className="otto-amb-sway" style={swayStyle}>
              {/* diamond kite: coloured top, pale belly, cross spars */}
              <path d="M30 6 L42 22 L30 26 L18 22 Z" fill={kiteCol.main} />
              <path d="M18 22 L42 22 L30 42 Z" fill="#FFF8E1" stroke={kiteCol.dark} strokeWidth="0.8" />
              <path d="M30 6 L42 22 L30 26 L18 22 Z" fill="none" stroke={kiteCol.dark} strokeWidth="0.8" />
              <path d="M30 6 L30 42 M18 22 L42 22" stroke={kiteCol.dark} strokeWidth="0.9" opacity="0.7" />
              <ellipse cx="26" cy="15" rx="4" ry="2.5" fill="#FFFFFF" opacity="0.3" transform="rotate(-18 26 15)" />
              <circle cx="30" cy="22" r="1.6" fill={kiteCol.dark} />
              {/* tail: wavy string with little bows */}
              <path d="M30 42 Q26 47 30 52 Q34 57 30 60" fill="none" stroke={kiteCol.dark} strokeWidth="1" />
              <path d="M28.5 46.5 L31.5 46.5 L30 49.5 Z" fill={kiteCol.main} />
              <path d="M28.5 52.5 L31.5 52.5 L30 55.5 Z" fill={kiteCol.main} />
              <path d="M28.5 58 L31.5 58 L30 61 Z" fill={kiteCol.main} />
            </g>
          </g>
        )}
        {item.kind === "statue" && (
          <g>
            {/* wide cast shadow for the pedestal */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* two-tier stone pedestal, shaded right sides */}
            <rect x="15" y="49" width="30" height="6" rx="1" fill="#9AA5AD" />
            <rect x="41" y="49" width="4" height="6" rx="1" fill="#7E8890" opacity="0.7" />
            <rect x="16" y="49.4" width="28" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.25" />
            <rect x="19" y="43" width="22" height="6" rx="1" fill="#B9C2C8" />
            <rect x="37" y="43" width="4" height="6" rx="1" fill="#8A949B" opacity="0.7" />
            <path d="M19 46 L41 46" stroke="#8A949B" strokeWidth="0.8" opacity="0.6" />
            {/* carved plaque on the pedestal */}
            <rect x="25" y="44.5" width="10" height="3.4" rx="0.8" fill="#D8DEE2" stroke="#8A949B" strokeWidth="0.6" />
            <path d="M27 46.2 L33 46.2 M27 47.4 L31.5 47.4" stroke="#8A949B" strokeWidth="0.6" />
            {/* the statue: robed figure, one arm raised holding a laurel ring */}
            <path d="M24 24 Q30 19 36 24 L38.5 43 L21.5 43 Z" fill={`url(#otto-stone-${uid})`} />
            <path d="M34 21.5 L36 24 L38.5 43 L35 43 Z" fill="#7E8890" opacity="0.45" />
            {/* robe folds + lit left edge */}
            <path d="M26 26 Q25.5 34 26.5 42 M30 26 L30 42 M34 26 Q34.5 34 33.5 42" fill="none" stroke="#8A949B" strokeWidth="0.9" opacity="0.6" />
            <path d="M24.5 25 Q23.8 34 24.8 42" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.3" />
            <circle cx="30" cy="17" r="4.2" fill={`url(#otto-stone-${uid})`} />
            <path d="M26.2 15.5 Q30 12 33.8 15.5 Q33 13 30 13 Q27 13 26.2 15.5 Z" fill="#8A949B" opacity="0.7" />
            <ellipse cx="28.4" cy="15.6" rx="1.4" ry="1" fill="#FFFFFF" opacity="0.3" />
            {/* raised arm + laurel ring */}
            <path d="M35 25 L42 16" stroke="#B9C2C8" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="42.5" cy="15" r="1.6" fill="#B9C2C8" />
            <circle cx="45" cy="11" r="3" fill="none" stroke="#4B9660" strokeWidth="1.4" />
            <g fill="#4B9660">
              <circle cx="42.4" cy="9" r="0.9" />
              <circle cx="47.6" cy="9" r="0.9" />
              <circle cx="42.4" cy="13" r="0.9" />
              <circle cx="47.6" cy="13" r="0.9" />
            </g>
            {/* other arm, bent across the body */}
            <path d="M25 25 Q28 30 31 31" fill="none" stroke="#B9C2C8" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="31.5" cy="31.5" r="1.4" fill="#B9C2C8" />
            {/* a little bird perched on the statue's shoulder */}
            <ellipse cx="23.5" cy="22.5" rx="2.4" ry="1.8" fill="#5A6B75" />
            <circle cx="24.8" cy="20.8" r="1.3" fill="#5A6B75" />
            <path d="M26 20.8 L27.6 21.2 L26 21.7 Z" fill="#E8722A" />
            <circle cx="25.1" cy="20.5" r="0.35" fill="#1B242B" />
            {/* flowers at the pedestal's foot */}
            <circle cx="17" cy="52" r="1.6" fill="#E87AA0" />
            <circle cx="17" cy="52" r="0.7" fill="#E8B93C" />
            <circle cx="43" cy="52" r="1.6" fill="#FFFFFF" />
            <circle cx="43" cy="52" r="0.7" fill="#E8B93C" />
          </g>
        )}
        {item.kind === "flowerstall" && (
          <g>
            {/* striped green awning, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="#4B9660" />
              <path d="M8 26 L52 26 L50 29 L10 29 Z" fill="#376F48" opacity="0.45" />
              <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
              <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke="#376F48" strokeWidth="1" />
              <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke="#376F48" strokeWidth="1" opacity="0.6" />
            </g>
            {/* hanging flower bunches under the awning */}
            <g className="otto-amb-sway" style={pulseStyle}>
              <line x1="14" y1="27" x2="14" y2="31" stroke="#376F48" strokeWidth="1" />
              <circle cx="14" cy="33" r="2.4" fill="#E87AA0" />
              <circle cx="14" cy="33" r="0.9" fill="#E8B93C" />
              <line x1="46" y1="27" x2="46" y2="31" stroke="#376F48" strokeWidth="1" />
              <circle cx="46" cy="33" r="2.4" fill="#8B6BAE" />
              <circle cx="46" cy="33" r="0.9" fill="#E8B93C" />
            </g>
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with shaded side + lit top edge */}
            <rect x="10" y="38" width="40" height="15" rx="2" fill="#B08D5F" />
            <rect x="10" y="38" width="40" height="3" rx="1.5" fill="#8B5A2B" />
            <rect x="47" y="38" width="3" height="15" rx="1" fill="#6B4423" opacity="0.55" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            {/* three buckets of flowers on the counter */}
            <path d="M14 38 L26 38 L24.5 33 L15.5 33 Z" fill="#7E8890" />
            <path d="M24 38 L36 38 L34.5 33 L25.5 33 Z" fill="#8A949B" />
            <path d="M34 38 L46 38 L44.5 33 L35.5 33 Z" fill="#7E8890" />
            <g stroke={leafDark} strokeWidth="1.1" strokeLinecap="round">
              <line x1="18" y1="33" x2="17" y2="27" />
              <line x1="21" y1="33" x2="22" y2="26" />
              <line x1="28" y1="33" x2="27" y2="26" />
              <line x1="31" y1="33" x2="32" y2="27" />
              <line x1="38" y1="33" x2="37" y2="26" />
              <line x1="41" y1="33" x2="42" y2="27" />
            </g>
            <circle cx="17" cy="25" r="2.5" fill="#E87AA0" />
            <circle cx="17" cy="25" r="1" fill="#E8B93C" />
            <circle cx="22" cy="24" r="2.5" fill="#FFFFFF" />
            <circle cx="22" cy="24" r="1" fill="#E8B93C" />
            <circle cx="27" cy="24" r="2.5" fill="#D64541" />
            <circle cx="27" cy="24" r="1" fill="#FFE082" />
            <circle cx="32" cy="25" r="2.5" fill="#E8B93C" />
            <circle cx="32" cy="25" r="1" fill="#B98F1F" />
            <circle cx="37" cy="24" r="2.5" fill="#8B6BAE" />
            <circle cx="37" cy="24" r="1" fill="#E8B93C" />
            <circle cx="42" cy="25" r="2.5" fill="#E8722A" />
            <circle cx="42" cy="25" r="1" fill="#FFF3C4" />
            {/* watering can on the counter end */}
            <rect x="47" y="32" width="5" height="6" rx="1" fill="#3E7FB4" />
            <path d="M47 34 L43.5 32.5" stroke="#3E7FB4" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M49.5 32 Q52 30 52 32.5" fill="none" stroke="#2C5F87" strokeWidth="1.2" />
            {/* chalkboard leaning on the counter */}
            <rect x="12" y="45" width="9" height="7" rx="1" fill="#37474F" transform="rotate(-4 16 48)" />
            <path d="M14.5 47.5 L18.5 47 M14.5 49.8 L17.5 49.4" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.8" />
          </g>
        )}
        {item.kind === "toystall" && (
          <g>
            {/* striped purple awning, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="#8B6BAE" />
              <path d="M8 26 L52 26 L50 29 L10 29 Z" fill="#684E8A" opacity="0.45" />
              <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
              <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke="#684E8A" strokeWidth="1" />
              <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke="#684E8A" strokeWidth="1" opacity="0.6" />
            </g>
            {/* sign board with a little star */}
            <rect x="22" y="8" width="16" height="7" rx="1.5" fill="#F2E3C6" stroke="#8B5A2B" strokeWidth="0.8" />
            <path d="M30 9.8 l0.9 1.8 2 0.3 -1.45 1.4 0.35 2 -1.8 -0.95 -1.8 0.95 0.35 -2 -1.45 -1.4 2 -0.3 Z" fill="#E8B93C" stroke="#8B5A2B" strokeWidth="0.4" />
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with shaded side + lit top edge */}
            <rect x="10" y="38" width="40" height="15" rx="2" fill="#B08D5F" />
            <rect x="10" y="38" width="40" height="3" rx="1.5" fill="#8B5A2B" />
            <rect x="47" y="38" width="3" height="15" rx="1" fill="#6B4423" opacity="0.55" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            {/* teddy bear sitting on the counter */}
            <circle cx="15" cy="30" r="2.6" fill="#8B5A2B" />
            <circle cx="21" cy="30" r="2.6" fill="#8B5A2B" />
            <circle cx="15" cy="30" r="1.3" fill="#D2B08A" />
            <circle cx="21" cy="30" r="1.3" fill="#D2B08A" />
            <ellipse cx="18" cy="35.5" rx="4" ry="3.4" fill="#8B5A2B" />
            <circle cx="18" cy="31.5" r="3.4" fill="#8B5A2B" />
            <ellipse cx="18" cy="32.4" rx="1.8" ry="1.4" fill="#D2B08A" />
            <circle cx="16.8" cy="31" r="0.5" fill="#1B242B" />
            <circle cx="19.2" cy="31" r="0.5" fill="#1B242B" />
            <ellipse cx="18" cy="31.8" rx="0.9" ry="0.6" fill="#5C3D1E" />
            {/* striped ball + spinning top + little doll */}
            <circle cx="30" cy="34" r="3.6" fill="#D64541" />
            <path d="M26.8 31.5 Q30 34 33.2 31.5" stroke="#FFFFFF" strokeWidth="1" fill="none" opacity="0.85" />
            <circle cx="29" cy="32.8" r="0.9" fill="#FFFFFF" opacity="0.8" />
            <path d="M42 29 L46.5 35 L37.5 35 Z" fill="#3E7FB4" />
            <circle cx="42" cy="28.6" r="1.2" fill="#E8B93C" />
            <path d="M40 32 L44 32" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" />
            <circle cx="24" cy="30.5" r="2" fill="#F2C49B" />
            <path d="M21.5 36.5 Q24 32.5 26.5 36.5 L26.5 38 L21.5 38 Z" fill="#E87AA0" />
            <path d="M22.5 28.8 Q24 27.5 25.5 28.8" fill="none" stroke="#8B5A2B" strokeWidth="1" />
            {/* toy train along the front of the counter */}
            <rect x="12" y="46" width="10" height="6" rx="1.5" fill="#D64541" />
            <rect x="24" y="46" width="9" height="6" rx="1.5" fill="#3E7FB4" />
            <rect x="35" y="46" width="9" height="6" rx="1.5" fill="#4B9660" />
            <rect x="14" y="43.5" width="5" height="2.8" rx="1" fill="#A92E2A" />
            <g fill="#37474F">
              <circle cx="15" cy="52.5" r="1.6" />
              <circle cx="20" cy="52.5" r="1.6" />
              <circle cx="27" cy="52.5" r="1.6" />
              <circle cx="31" cy="52.5" r="1.6" />
              <circle cx="38" cy="52.5" r="1.6" />
              <circle cx="42" cy="52.5" r="1.6" />
            </g>
          </g>
        )}
        {item.kind === "foodstall" && (
          <g>
            {/* striped red awning, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="#D64541" />
              <path d="M8 26 L52 26 L50 29 L10 29 Z" fill="#A92E2A" opacity="0.45" />
              <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
              <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke="#A92E2A" strokeWidth="1" />
              <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke="#A92E2A" strokeWidth="1" opacity="0.6" />
            </g>
            {/* menu board on a post */}
            <rect x="50" y="8" width="2.4" height="10" fill="#7A5C3E" />
            <rect x="44" y="6" width="14" height="9" rx="1.5" fill="#37474F" />
            <path d="M46.5 9 L56 9 M46.5 11.5 L54 11.5 M46.5 14 L52 14" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.85" />
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with shaded side + lit top edge */}
            <rect x="10" y="38" width="40" height="15" rx="2" fill="#B08D5F" />
            <rect x="10" y="38" width="40" height="3" rx="1.5" fill="#8B5A2B" />
            <rect x="47" y="38" width="3" height="15" rx="1" fill="#6B4423" opacity="0.55" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            {/* steaming pot */}
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${smokeDelay.toFixed(2)}s` }}>
              <circle cx="16" cy="29" r="2" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s` }}>
              <circle cx="17.5" cy="28" r="1.6" fill="#FFFFFF" />
            </g>
            <path d="M12 33 L20 33 L19 38 L13 38 Z" fill="#37474F" />
            <ellipse cx="16" cy="33" rx="4" ry="1.4" fill="#4A5A64" />
            <path d="M12 34.5 L11 33 M20 34.5 L21 33" stroke="#37474F" strokeWidth="1.2" strokeLinecap="round" />
            {/* pretzels */}
            <g fill="none" stroke="#B07A3B" strokeWidth="2.2" strokeLinecap="round">
              <path d="M27 33.5 c-2.5 -2 -5.5 0.5 -3.5 3 c1 1.2 3 1.2 4.5 0 c1.5 -1.2 1 -4 -1 -3 Z" />
              <path d="M24.5 33.5 L27 36" strokeWidth="1.4" />
            </g>
            <g fill="none" stroke="#B07A3B" strokeWidth="2" strokeLinecap="round">
              <path d="M37 34 c-2 -1.6 -4.5 0.5 -3 2.5 c0.8 1 2.5 1 3.8 0 c1.2 -1 0.8 -3.2 -0.8 -2.5 Z" />
              <path d="M34.8 34 L37 36" strokeWidth="1.2" />
            </g>
            <g fill="#FFFFFF" opacity="0.8">
              <circle cx="25" cy="34" r="0.5" />
              <circle cx="27.5" cy="35.5" r="0.5" />
              <circle cx="35.5" cy="34.5" r="0.5" />
            </g>
            {/* cake on a stand */}
            <line x1="44" y1="33" x2="44" y2="38" stroke="#8B5A2B" strokeWidth="1.4" />
            <ellipse cx="44" cy="33" rx="4.5" ry="1.2" fill="#FFFFFF" stroke="#C9D6DF" strokeWidth="0.7" />
            <rect x="40.5" y="28.5" width="7" height="4.5" rx="1" fill="#F2A0BC" />
            <rect x="40.5" y="30.5" width="7" height="1.2" fill="#E87AA0" />
            <circle cx="44" cy="27.8" r="1.2" fill="#D64541" />
            <circle cx="43.6" cy="27.4" r="0.4" fill="#FFFFFF" opacity="0.9" />
            {/* pies on a tray at the front */}
            <ellipse cx="28" cy="47" rx="12" ry="3" fill="#D9C49A" stroke="#B09A6B" strokeWidth="0.8" />
            <ellipse cx="23" cy="45" rx="3.4" ry="2.2" fill="#D9A85F" />
            <ellipse cx="30" cy="44.5" rx="3.4" ry="2.2" fill="#C9964A" />
            <ellipse cx="37" cy="45" rx="3.4" ry="2.2" fill="#D9A85F" />
            <path d="M20.5 44.5 L25.5 45.5 M27.5 44 L32.5 45 M34.5 44.5 L39.5 45.5" stroke="#8B5A2B" strokeWidth="0.7" opacity="0.7" />
          </g>
        )}
        {item.kind === "ship" && (
          <g>
            {/* wide cast shadow under the hull */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* water the ship sits in */}
            <rect x="2" y="50" width="56" height="7" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M6 53 q6 -2 12 0 t12 0 t12 0 M12 55.5 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* big hull with plank lines + gold trim */}
            <path d="M6 38 L54 38 L46 52 L14 52 Z" fill={`url(#otto-wood-${uid})`} />
            <path d="M42 38 L54 38 L46 52 L40 52 Z" fill="#5C3D1E" opacity="0.45" />
            <path d="M8 42.5 L52 42.5 M10.5 47 L49.5 47" stroke="#6B4423" strokeWidth="1" opacity="0.7" />
            <path d="M10 44 Q30 47 50 44 M12 49 Q30 51.5 48 49" fill="none" stroke="#6B4423" strokeWidth="0.9" opacity="0.5" />
            <path d="M6 38 L54 38 L52.5 40.5 L7.5 40.5 Z" fill="#D9A85F" opacity="0.85" />
            <line x1="6" y1="38" x2="54" y2="38" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            {/* gunports + stern lantern */}
            <g fill="#1B242B" opacity="0.75">
              <circle cx="17" cy="44.5" r="1.6" />
              <circle cx="26" cy="44.5" r="1.6" />
              <circle cx="35" cy="44.5" r="1.6" />
              <circle cx="44" cy="44.5" r="1.6" />
            </g>
            <circle cx="52" cy="33" r="2" fill="#FFE082" stroke="#37474F" strokeWidth="0.8" />
            {/* bowsprit */}
            <line x1="8" y1="38" x2="1" y2="30" stroke="#7A5C3E" strokeWidth="2.4" strokeLinecap="round" />
            {/* two masts + yards */}
            <line x1="21" y1="38" x2="21" y2="8" stroke="#7A5C3E" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="40" y1="38" x2="40" y2="12" stroke="#7A5C3E" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M12 14 L30 14 M32 18 L48 18" stroke="#7A5C3E" strokeWidth="1.8" strokeLinecap="round" />
            {/* sails: main + fore, shaded + seamed */}
            <path d="M21 14 L21 36 L35 36 Q32 24 30 14 Z" fill="#FFFFFF" stroke="#C9D6DF" strokeWidth="1" />
            <path d="M21 14 L21 36 L27 36 Q25 24 24 14 Z" fill="#E8EEF2" opacity="0.7" />
            <path d="M21 22 L31 24 M21 29 L33 30" stroke="#E8EEF2" strokeWidth="1" />
            <path d="M40 18 L40 36 L50 36 Q48 26 46 18 Z" fill="#F4F8FA" stroke="#C9D6DF" strokeWidth="1" />
            <path d="M40 25 L46 26 M40 31 L48 31.5" stroke="#E8EEF2" strokeWidth="1" />
            {/* jib sail at the bow + crow's nest */}
            <path d="M21 10 L21 36 L5 36 Z" fill="#FFFFFF" opacity="0.95" stroke="#C9D6DF" strokeWidth="1" />
            <path d="M21 18 L12 33" stroke="#E8EEF2" strokeWidth="1" />
            <path d="M18.5 13 L23.5 13 L22.8 17 L19.2 17 Z" fill="#B08D5F" stroke="#8B5A2B" strokeWidth="0.8" />
            {/* rigging + waving flag */}
            <path d="M21 8 L6 38 M21 8 L54 38 M40 12 L54 38 M21 8 L40 12" stroke="#8B8F94" strokeWidth="0.8" opacity="0.6" fill="none" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M21 8 L29 10.5 L21 13 Z" fill="#D64541" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M40 12 L46 14 L40 16 Z" fill="#3E7FB4" />
            </g>
          </g>
        )}
        {item.kind === "fishstall" && (
          <g>
            {/* striped blue awning, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="#3E7FB4" />
              <path d="M8 26 L52 26 L50 29 L10 29 Z" fill="#2C5F87" opacity="0.45" />
              <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
              <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke="#2C5F87" strokeWidth="1" />
              <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke="#2C5F87" strokeWidth="1" opacity="0.6" />
            </g>
            {/* fish hanging from a rail under the awning, swaying */}
            <line x1="10" y1="28" x2="50" y2="28" stroke="#7A5C3E" strokeWidth="1.6" />
            <g className="otto-amb-sway" style={pulseStyle}>
              <line x1="17" y1="28" x2="17" y2="31" stroke="#8B8F94" strokeWidth="0.9" />
              <line x1="30" y1="28" x2="30" y2="31" stroke="#8B8F94" strokeWidth="0.9" />
              <line x1="43" y1="28" x2="43" y2="31" stroke="#8B8F94" strokeWidth="0.9" />
              <g>
                <ellipse cx="17" cy="34" rx="2.4" ry="4.5" fill="#7EC8E3" />
                <path d="M17 38.5 L14.5 41.5 L19.5 41.5 Z" fill="#5FA0B8" />
                <circle cx="17" cy="31.5" r="0.6" fill="#1B242B" />
              </g>
              <g>
                <ellipse cx="30" cy="34" rx="2.4" ry="4.5" fill="#A8D8E8" />
                <path d="M30 38.5 L27.5 41.5 L32.5 41.5 Z" fill="#7EC8E3" />
                <circle cx="30" cy="31.5" r="0.6" fill="#1B242B" />
              </g>
              <g>
                <ellipse cx="43" cy="34" rx="2.4" ry="4.5" fill="#7EC8E3" />
                <path d="M43 38.5 L40.5 41.5 L45.5 41.5 Z" fill="#5FA0B8" />
                <circle cx="43" cy="31.5" r="0.6" fill="#1B242B" />
              </g>
            </g>
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with an ice bed on top */}
            <rect x="10" y="42" width="40" height="11" rx="2" fill="#B08D5F" />
            <rect x="47" y="42" width="3" height="11" rx="1" fill="#6B4423" opacity="0.55" />
            <rect x="10" y="38" width="40" height="5" rx="2" fill="#E8F4F8" />
            <ellipse cx="20" cy="40" rx="6" ry="1.4" fill="#FFFFFF" opacity="0.7" />
            <ellipse cx="38" cy="40.5" rx="5" ry="1.2" fill="#FFFFFF" opacity="0.6" />
            {/* fresh fish laid out on the ice */}
            <g>
              <ellipse cx="18" cy="38" rx="5" ry="2.6" fill="#7EC8E3" />
              <path d="M22.5 38 L26 35.8 L26 40.2 Z" fill="#5FA0B8" />
              <circle cx="14.5" cy="37.4" r="0.6" fill="#1B242B" />
              <path d="M15 39 Q18 40 21 39" stroke="#5FA0B8" strokeWidth="0.7" fill="none" />
            </g>
            <g>
              <ellipse cx="32" cy="38.5" rx="5" ry="2.6" fill="#A8D8E8" />
              <path d="M36.5 38.5 L40 36.3 L40 40.7 Z" fill="#7EC8E3" />
              <circle cx="28.5" cy="37.9" r="0.6" fill="#1B242B" />
            </g>
            <g>
              <ellipse cx="44" cy="38" rx="4.2" ry="2.3" fill="#5FA0B8" />
              <path d="M47.8 38 L50.8 36.2 L50.8 39.8 Z" fill="#4C7E96" />
              <circle cx="41" cy="37.4" r="0.55" fill="#1B242B" />
            </g>
            {/* bucket of fish + price board */}
            <path d="M6 46 Q5 51 6 54 L12 54 Q13 51 12 46 Z" fill={`url(#otto-wood-${uid})`} />
            <path d="M8 46 L7 43.5 L9.5 44.5 Z M10.5 46 L11 43.5 L12.5 45 Z" fill="#7EC8E3" />
            <rect x="14" y="46" width="10" height="6.5" rx="1" fill="#37474F" transform="rotate(-3 19 49)" />
            <path d="M16.5 48.5 L22 48 M16.5 50.8 L20.5 50.4" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.85" />
          </g>
        )}
        {item.kind === "lobsterpots" && (
          <g>
            {/* stacked lobster pots: two below, one on top — slatted
                wooden traps with rope netting + funnel entrances */}
            <g>
              <rect x="8" y="36" width="21" height="18" rx="4" fill="#B08D5F" />
              <rect x="25" y="36" width="4" height="18" rx="2" fill="#6B4423" opacity="0.5" />
              <path d="M12 36 L12 54 M17 36 L17 54 M22 36 L22 54" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M8 42 L29 42 M8 48 L29 48" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M10 38 L15 52 M15 38 L20 52 M20 38 L25 52" stroke="#D9C49A" strokeWidth="0.8" opacity="0.6" />
              <ellipse cx="18.5" cy="45" rx="3.4" ry="4" fill="#5C3D1E" />
              <ellipse cx="18.5" cy="45" rx="2" ry="2.6" fill="#1B242B" opacity="0.7" />
              <path d="M12 37 Q18.5 34 25 37" fill="none" stroke="#8B5A2B" strokeWidth="1.4" />
            </g>
            <g>
              <rect x="31" y="36" width="21" height="18" rx="4" fill="#A9743F" />
              <rect x="48" y="36" width="4" height="18" rx="2" fill="#6B4423" opacity="0.5" />
              <path d="M35 36 L35 54 M40 36 L40 54 M45 36 L45 54" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M31 42 L52 42 M31 48 L52 48" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M33 38 L38 52 M38 38 L43 52 M43 38 L48 52" stroke="#D9C49A" strokeWidth="0.8" opacity="0.6" />
              <ellipse cx="41.5" cy="45" rx="3.4" ry="4" fill="#5C3D1E" />
              <ellipse cx="41.5" cy="45" rx="2" ry="2.6" fill="#1B242B" opacity="0.7" />
              <path d="M35 37 Q41.5 34 48 37" fill="none" stroke="#8B5A2B" strokeWidth="1.4" />
            </g>
            <g>
              <rect x="19.5" y="18" width="21" height="18" rx="4" fill="#B08D5F" />
              <rect x="36.5" y="18" width="4" height="18" rx="2" fill="#6B4423" opacity="0.5" />
              <path d="M23.5 18 L23.5 36 M28.5 18 L28.5 36 M33.5 18 L33.5 36" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M19.5 24 L40.5 24 M19.5 30 L40.5 30" stroke="#8B5A2B" strokeWidth="1" opacity="0.7" />
              <path d="M21.5 20 L26.5 34 M26.5 20 L31.5 34 M31.5 20 L36.5 34" stroke="#D9C49A" strokeWidth="0.8" opacity="0.6" />
              <ellipse cx="30" cy="27" rx="3.4" ry="4" fill="#5C3D1E" />
              <ellipse cx="30" cy="27" rx="2" ry="2.6" fill="#1B242B" opacity="0.7" />
              <path d="M23.5 19 Q30 16 36.5 19" fill="none" stroke="#8B5A2B" strokeWidth="1.4" />
            </g>
            {/* coiled rope + a buoy leaning on the stack */}
            <g fill="none" stroke="#C9B48A" strokeWidth="1.4">
              <ellipse cx="52" cy="52" rx="5" ry="2.4" />
              <ellipse cx="52" cy="50.5" rx="3.4" ry="1.7" />
            </g>
            <circle cx="6" cy="32" r="3.4" fill="#E8722A" />
            <path d="M3.2 31 Q6 32.5 8.8 31" stroke="#FFFFFF" strokeWidth="1" fill="none" opacity="0.8" />
            <rect x="5.2" y="27.5" width="1.6" height="2" fill="#37474F" />
          </g>
        )}
        {item.kind === "beachhuts" && (
          <g>
            {/* sand under the row of huts */}
            <ellipse cx="30" cy="54" rx="28" ry="3.4" fill="#E8D9B0" opacity="0.9" />
            <ellipse cx="30" cy="53.4" rx="28" ry="3" fill="#F2E3C6" opacity="0.7" />
            {/* four colourful huts: planked walls, pitched roofs,
                doors, tiny windows, shaded right sides */}
            <g>
              <rect x="4" y="30" width="12" height="23" fill="#D64541" />
              <rect x="14" y="30" width="2" height="23" fill="#A92E2A" opacity="0.6" />
              <path d="M3 30 L10 22 L17 30 Z" fill="#FFF8E1" />
              <path d="M10 22 L17 30 L14.5 30 L10 24 Z" fill="#E8D9B0" opacity="0.8" />
              <path d="M7 30 L7 53 M10 30 L10 53 M13 30 L13 53" stroke="#A92E2A" strokeWidth="0.7" opacity="0.5" />
              <rect x="7.5" y="40" width="5" height="13" rx="1" fill="#8B5A2B" />
              <circle cx="11.5" cy="46.5" r="0.7" fill="#E8B93C" />
              <rect x="7.5" y="33" width="5" height="4" rx="0.8" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.6" />
            </g>
            <g>
              <rect x="18" y="30" width="12" height="23" fill="#3E7FB4" />
              <rect x="28" y="30" width="2" height="23" fill="#2C5F87" opacity="0.6" />
              <path d="M17 30 L24 22 L31 30 Z" fill="#FFF8E1" />
              <path d="M24 22 L31 30 L28.5 30 L24 24 Z" fill="#E8D9B0" opacity="0.8" />
              <path d="M21 30 L21 53 M24 30 L24 53 M27 30 L27 53" stroke="#2C5F87" strokeWidth="0.7" opacity="0.5" />
              <rect x="21.5" y="40" width="5" height="13" rx="1" fill="#8B5A2B" />
              <circle cx="25.5" cy="46.5" r="0.7" fill="#E8B93C" />
              <rect x="21.5" y="33" width="5" height="4" rx="0.8" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.6" />
            </g>
            <g>
              <rect x="32" y="30" width="12" height="23" fill="#E8B93C" />
              <rect x="42" y="30" width="2" height="23" fill="#B98F1F" opacity="0.6" />
              <path d="M31 30 L38 22 L45 30 Z" fill="#FFF8E1" />
              <path d="M38 22 L45 30 L42.5 30 L38 24 Z" fill="#E8D9B0" opacity="0.8" />
              <path d="M35 30 L35 53 M38 30 L38 53 M41 30 L41 53" stroke="#B98F1F" strokeWidth="0.7" opacity="0.5" />
              <rect x="35.5" y="40" width="5" height="13" rx="1" fill="#8B5A2B" />
              <circle cx="39.5" cy="46.5" r="0.7" fill="#E8B93C" />
              <rect x="35.5" y="33" width="5" height="4" rx="0.8" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.6" />
            </g>
            <g>
              <rect x="46" y="30" width="12" height="23" fill="#4B9660" />
              <rect x="56" y="30" width="2" height="23" fill="#376F48" opacity="0.6" />
              <path d="M45 30 L52 22 L59 30 Z" fill="#FFF8E1" />
              <path d="M52 22 L59 30 L56.5 30 L52 24 Z" fill="#E8D9B0" opacity="0.8" />
              <path d="M49 30 L49 53 M52 30 L52 53 M55 30 L55 53" stroke="#376F48" strokeWidth="0.7" opacity="0.5" />
              <rect x="49.5" y="40" width="5" height="13" rx="1" fill="#8B5A2B" />
              <circle cx="53.5" cy="46.5" r="0.7" fill="#E8B93C" />
              <rect x="49.5" y="33" width="5" height="4" rx="0.8" fill="#FFE082" stroke="#8B5A2B" strokeWidth="0.6" />
            </g>
            {/* little flags on two roofs, waving */}
            <line x1="10" y1="22" x2="10" y2="17" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M10 17.5 L15 19 L10 20.5 Z" fill="#D64541" />
            </g>
            <line x1="38" y1="22" x2="38" y2="17" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M38 17.5 L43 19 L38 20.5 Z" fill="#E8B93C" />
            </g>
            {/* bucket + spade in the sand */}
            <path d="M24 50 L29 50 L28.4 55 L24.6 55 Z" fill="#D64541" />
            <path d="M24.6 51.5 L28.6 51.5" stroke="#A92E2A" strokeWidth="0.8" />
            <line x1="30" y1="50" x2="33" y2="45" stroke="#8B5A2B" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M33 45 L35 43 L35.8 45.2 L34 46.4 Z" fill="#3E7FB4" />
          </g>
        )}
        {item.kind === "divingboard" && (
          <g>
            {/* water the board hangs over */}
            <rect x="4" y="48" width="52" height="8" rx="3" fill={`url(#otto-water-${uid})`} />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <path d="M8 52 q6 -2 12 0 t12 0 t12 0 M14 55 q6 -2 12 0 t12 0" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            </g>
            {/* ladder tower: rails + rungs + cross braces */}
            <rect x="13" y="18" width="2.6" height="31" rx="1" fill="#7A4E24" />
            <rect x="20.4" y="18" width="2.6" height="31" rx="1" fill="#7A4E24" />
            <rect x="21.6" y="19" width="1.4" height="29" rx="0.7" fill="#5C3D1E" opacity="0.55" />
            <path d="M15.6 24 L20.4 24 M15.6 30 L20.4 30 M15.6 36 L20.4 36 M15.6 42 L20.4 42" stroke="#8B5A2B" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M13 48 L23 20 M23 48 L13 20" stroke="#8B5A2B" strokeWidth="1" opacity="0.5" />
            {/* platform + handrail */}
            <rect x="10" y="15.5" width="16" height="3" rx="1" fill="#A9743F" />
            <path d="M10 15.5 L10 10 M26 15.5 L26 10" stroke="#7A4E24" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="9" y="8.5" width="18" height="2" rx="1" fill="#8B5A2B" />
            {/* the board: springy white plank, tipped down at the end */}
            <path d="M12 15.5 L46 18.5 L46 21 L12 18.5 Z" fill="#F4F8FA" />
            <path d="M12 18.5 L46 21 L46 21.8 L12 19.3 Z" fill="#C9D6DF" opacity="0.8" />
            <path d="M18 16 L18.5 18.8 M26 16.8 L26.5 19.6 M34 17.5 L34.5 20.3 M42 18.2 L42.5 21" stroke="#3E7FB4" strokeWidth="1" opacity="0.6" />
            <path d="M12 15.5 L46 18.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />
            {/* support pillar under the board's tip */}
            <rect x="41" y="21" width="3" height="27" rx="1" fill="#8B5A2B" />
            <rect x="42.6" y="22" width="1.4" height="25" rx="0.7" fill="#5C3D1E" opacity="0.55" />
            {/* towel draped over the handrail + flag on the tower */}
            <path d="M13 10.5 L19 10.5 L19 16 L13 16 Z" fill="#E87AA0" />
            <path d="M13 13 L19 13 M13 15 L19 15" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.8" />
            <line x1="26" y1="10" x2="26" y2="4" stroke="#37474F" strokeWidth="1" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M26 4.5 L31.5 6 L26 7.5 Z" fill="#D64541" />
            </g>
          </g>
        )}
        {item.kind === "ferriswheel" && (
          <g>
            {/* wide cast shadow under the wheel */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* A-frame legs + crossbar + base (static — only the
                wheel itself turns) */}
            <path d="M30 30 L12 56 M30 30 L48 56" stroke="#7A4E24" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M30 30 L12 56" stroke="#A9743F" strokeWidth="1.2" opacity="0.6" />
            <rect x="12" y="47" width="36" height="2.6" rx="1.3" fill="#8B5A2B" />
            <rect x="8" y="54" width="44" height="3" rx="1.5" fill="#9AA5AD" />
            <rect x="8" y="54" width="44" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.25" />
            {/* the wheel — slowly rotating. The gondolas are ROUND
                pods, so they read upright at every angle while the
                wheel turns beneath them. */}
            <g className="otto-amb-spin-slow" style={spinStyle}>
              <circle cx="30" cy="30" r="22" fill="none" stroke="#D64541" strokeWidth="2" />
              <circle cx="30" cy="30" r="18" fill="none" stroke="#A92E2A" strokeWidth="1" opacity="0.6" />
              <g stroke="#8B5A2B" strokeWidth="1.2">
                <line x1="30" y1="30" x2="52" y2="30" />
                <line x1="30" y1="30" x2="45.6" y2="14.4" />
                <line x1="30" y1="30" x2="30" y2="8" />
                <line x1="30" y1="30" x2="14.4" y2="14.4" />
                <line x1="30" y1="30" x2="8" y2="30" />
                <line x1="30" y1="30" x2="14.4" y2="45.6" />
                <line x1="30" y1="30" x2="30" y2="52" />
                <line x1="30" y1="30" x2="45.6" y2="45.6" />
              </g>
              {/* round gondola pods around the rim */}
              <g>
                <circle cx="52" cy="30" r="3.4" fill="#D64541" stroke="#A92E2A" strokeWidth="0.8" />
                <circle cx="45.6" cy="14.4" r="3.4" fill="#3E7FB4" stroke="#2C5F87" strokeWidth="0.8" />
                <circle cx="30" cy="8" r="3.4" fill="#E8B93C" stroke="#B98F1F" strokeWidth="0.8" />
                <circle cx="14.4" cy="14.4" r="3.4" fill="#4B9660" stroke="#376F48" strokeWidth="0.8" />
                <circle cx="8" cy="30" r="3.4" fill="#8B6BAE" stroke="#684E8A" strokeWidth="0.8" />
                <circle cx="14.4" cy="45.6" r="3.4" fill="#E8722A" stroke="#A85F33" strokeWidth="0.8" />
                <circle cx="30" cy="52" r="3.4" fill="#D64541" stroke="#A92E2A" strokeWidth="0.8" />
                <circle cx="45.6" cy="45.6" r="3.4" fill="#3E7FB4" stroke="#2C5F87" strokeWidth="0.8" />
              </g>
              {/* pod windows + highlights (round, so rotation is safe) */}
              <g fill="#FFF8E1" opacity="0.9">
                <circle cx="52" cy="30" r="1.5" />
                <circle cx="45.6" cy="14.4" r="1.5" />
                <circle cx="30" cy="8" r="1.5" />
                <circle cx="14.4" cy="14.4" r="1.5" />
                <circle cx="8" cy="30" r="1.5" />
                <circle cx="14.4" cy="45.6" r="1.5" />
                <circle cx="30" cy="52" r="1.5" />
                <circle cx="45.6" cy="45.6" r="1.5" />
              </g>
              <g fill="#FFFFFF" opacity="0.85">
                <circle cx="50.8" cy="28.8" r="0.6" />
                <circle cx="44.4" cy="13.2" r="0.6" />
                <circle cx="28.8" cy="6.8" r="0.6" />
                <circle cx="13.2" cy="13.2" r="0.6" />
                <circle cx="6.8" cy="28.8" r="0.6" />
                <circle cx="13.2" cy="44.4" r="0.6" />
                <circle cx="28.8" cy="50.8" r="0.6" />
                <circle cx="44.4" cy="44.4" r="0.6" />
              </g>
              {/* rim lights, gently pulsing as they ride around */}
              <g className="otto-amb-pulse-soft" style={pulseStyle} fill="#FFE082">
                <circle cx="50.3" cy="21.6" r="1" />
                <circle cx="38.4" cy="9.7" r="1" />
                <circle cx="21.6" cy="9.7" r="1" />
                <circle cx="9.7" cy="21.6" r="1" />
                <circle cx="9.7" cy="38.4" r="1" />
                <circle cx="21.6" cy="50.3" r="1" />
                <circle cx="38.4" cy="50.3" r="1" />
                <circle cx="50.3" cy="38.4" r="1" />
              </g>
            </g>
            {/* hub cap on top of the turning wheel + flags on the legs */}
            <circle cx="30" cy="30" r="3" fill="#D9A85F" stroke="#8B5A2B" strokeWidth="0.8" />
            <circle cx="29" cy="29" r="1" fill="#FFF3C4" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M14 46 L20 47.5 L14 49 Z" fill="#D64541" />
            </g>
            <g className="otto-amb-flag" style={swayStyle}>
              <path d="M46 46 L40 47.5 L46 49 Z" fill="#3E7FB4" />
            </g>
          </g>
        )}
        {/* ---- famous places (v47): Rome / Giza / Petra /
            Cappadocia / Cape Town landmarks + decor, all drawn
            in code. Light comes from the top-left, so left edges
            are lit and right sides are shaded, like every other
            prop. ---- */}
        {item.kind === "colosseum" && (
          <g>
            {/* wide cast shadow for the amphitheatre (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* back rim, taller and paler, peeking over the front wall */}
            <path d="M8 28 Q8 14 30 14 Q52 14 52 28 L52 30 L8 30 Z" fill="#D9C9A6" />
            <path d="M8 28 Q8 14 30 14 Q52 14 52 28" fill="none" stroke="#B8A888" strokeWidth="1" opacity="0.7" />
            {/* back-rim arches (small, half-hidden) */}
            <g fill="#8A7A5E" opacity="0.8">
              <path d="M14 29 L14 22 Q16.5 19.5 19 22 L19 29 Z" />
              <path d="M24 29 L24 20 Q26.5 17.5 29 20 L29 29 Z" />
              <path d="M31 29 L31 20 Q33.5 17.5 36 20 L36 29 Z" />
              <path d="M41 29 L41 22 Q43.5 19.5 46 22 L46 29 Z" />
            </g>
            {/* front wall — travertine stone, broken jagged top (ruined) */}
            <path d="M4 54 L4 32 L10 30 L14 33 L20 29 L26 32 L32 29 L38 33 L44 30 L50 33 L56 31 L56 54 Z" fill="#C9B89A" />
            <path d="M4 32 L10 30 L14 33 L20 29 L26 32 L32 29 L38 33 L44 30 L50 33 L56 31" fill="none" stroke="#A8946E" strokeWidth="1" opacity="0.8" />
            {/* lit left edge + shaded right side */}
            <rect x="4" y="33" width="2.4" height="21" fill="#FFFFFF" opacity="0.2" />
            <polygon points="52,31 56,31 56,54 52,54" fill="#A8946E" opacity="0.55" />
            {/* upper tier of arches */}
            <g fill="#7A6A52">
              {Array.from({ length: 6 }, (_, i) => (
                <path key={i} d={`M${8 + i * 8} 40 L${8 + i * 8} 35 Q${11 + i * 8} 32 ${14 + i * 8} 35 L${14 + i * 8} 40 Z`} />
              ))}
            </g>
            {/* string course between the tiers */}
            <rect x="4" y="41" width="52" height="1.8" fill="#A8946E" opacity="0.8" />
            {/* lower tier of arches, bigger */}
            <g fill="#6B5B45">
              {Array.from({ length: 6 }, (_, i) => (
                <path key={i} d={`M${8 + i * 8} 52 L${8 + i * 8} 45.5 Q${11 + i * 8} 42.5 ${14 + i * 8} 45.5 L${14 + i * 8} 52 Z`} />
              ))}
            </g>
            {/* stone courses + grass tufts on the broken rim */}
            <path d="M4 47 L56 47" stroke="#A8946E" strokeWidth="0.8" opacity="0.5" />
            <g stroke="#5B8A4E" strokeWidth="1" strokeLinecap="round">
              <path d="M13 30 L12 27 M14 30 L14 26.5 M15 30 L16 27" fill="none" />
              <path d="M31 29 L30 26 M32 29 L32 25.5 M33 29 L34 26" fill="none" />
              <path d="M45 30 L44 27 M46 30 L46 26.5 M47 30 L48 27" fill="none" />
            </g>
          </g>
        )}
        {item.kind === "ruincolumn" && (
          <g>
            {/* broken marble column on its plinth, with a fallen drum */}
            <rect x="18" y="50" width="24" height="4" rx="1" fill="#B8A888" />
            <rect x="20" y="47" width="20" height="3" rx="1" fill="#C9B89A" />
            <rect x="18" y="50" width="24" height="1.2" fill="#FFFFFF" opacity="0.2" />
            {/* fluted shaft, jagged broken top */}
            <path d="M23 47 L23 16 L26 13 L29 16 L32 12 L35 15 L37 13 L37 47 Z" fill="#D9CDB2" />
            <g stroke="#B8A888" strokeWidth="0.9" opacity="0.8">
              <path d="M25.5 46 L25.5 17 M28.5 46 L28.5 15.5 M31.5 46 L31.5 15 M34.5 46 L34.5 15.5" fill="none" />
            </g>
            {/* lit left edge + shaded right side */}
            <rect x="23" y="17" width="1.6" height="30" fill="#FFFFFF" opacity="0.25" />
            <polygon points="35,14 37,13 37,47 35,47" fill="#A8946E" opacity="0.6" />
            {/* capital fragment, tilted on the broken top */}
            <rect x="24" y="10.5" width="14" height="3" rx="1" fill="#C9B89A" transform="rotate(-4 31 12)" />
            <rect x="24" y="10.5" width="14" height="1" rx="0.5" fill="#FFFFFF" opacity="0.25" transform="rotate(-4 31 12)" />
            {/* fallen drum lying on the ground */}
            <g transform="rotate(8 47 51)">
              <rect x="41" y="48" width="12" height="6" rx="3" fill="#D9CDB2" />
              <ellipse cx="53" cy="51" rx="1.6" ry="3" fill="#B8A888" />
              <path d="M44 48.5 L44 53.5 M48 48.5 L48 53.5" stroke="#B8A888" strokeWidth="0.8" opacity="0.7" />
            </g>
          </g>
        )}
        {item.kind === "triumphalarch" && (
          <g>
            {/* wide cast shadow for the arch (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* attic + cornice */}
            <rect x="8" y="10" width="44" height="9" fill="#C9B89A" />
            <rect x="8" y="10" width="44" height="1.6" fill="#FFFFFF" opacity="0.2" />
            <rect x="6" y="19" width="48" height="2.6" rx="1" fill="#B8A888" />
            {/* inscription band on the attic */}
            <rect x="16" y="13" width="28" height="3.4" rx="1" fill="#A8946E" opacity="0.7" />
            <path d="M19 14.7 L41 14.7" stroke="#7A6A52" strokeWidth="0.9" />
            {/* piers */}
            <rect x="8" y="21.6" width="11" height="32.4" fill="#C9B89A" />
            <rect x="41" y="21.6" width="11" height="32.4" fill="#B8A888" />
            {/* lit left edge of the left pier */}
            <rect x="8" y="22" width="1.8" height="32" fill="#FFFFFF" opacity="0.22" />
            {/* big central arch — dark passage with a sunlit far side */}
            <path d="M19 54 L19 32 Q19 24 30 24 Q41 24 41 32 L41 54 Z" fill="#6B5B45" />
            <path d="M23 54 L23 34 Q23 28.5 30 28.5 Q37 28.5 37 34 L37 54 Z" fill="#8A7A5E" />
            <path d="M19 32 Q19 24 30 24 Q41 24 41 32" fill="none" stroke="#A8946E" strokeWidth="1.6" />
            {/* archivolt ring + keystone */}
            <path d="M19 32 Q19 24 30 24 Q41 24 41 32 L41 34.5 Q41 27 30 27 Q19 27 19 34.5 Z" fill="#D9CDB2" opacity="0.85" />
            <path d="M28.4 24 L31.6 24 L31 30.5 L29 30.5 Z" fill="#D9CDB2" />
            {/* roundels (medallions) on the piers */}
            <circle cx="13.5" cy="30" r="3" fill="#D9CDB2" stroke="#A8946E" strokeWidth="0.8" />
            <circle cx="46.5" cy="30" r="3" fill="#D9CDB2" stroke="#A8946E" strokeWidth="0.8" />
            <circle cx="13.5" cy="30" r="1.2" fill="#A8946E" opacity="0.7" />
            <circle cx="46.5" cy="30" r="1.2" fill="#A8946E" opacity="0.7" />
            {/* stone courses + base plinths */}
            <path d="M8 42 L19 42 M41 42 L52 42 M8 48 L19 48 M41 48 L52 48" stroke="#A8946E" strokeWidth="0.8" opacity="0.6" />
            <rect x="6" y="52" width="15" height="2.4" rx="1" fill="#B8A888" />
            <rect x="39" y="52" width="15" height="2.4" rx="1" fill="#B8A888" />
          </g>
        )}
        {item.kind === "pyramid" && (
          <g>
            {/* wide cast shadow for the pyramid (offset down-right) */}
            <ellipse cx="35" cy="55.5" rx="27" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* sand base */}
            <ellipse cx="30" cy="54" rx="29" ry="2.6" fill="#C4A05E" opacity="0.8" />
            {/* sunlit left face + shaded right face */}
            <polygon points="30,4 2,54 30,54" fill="#E8C87E" />
            <polygon points="30,4 58,54 30,54" fill="#B89454" />
            {/* sunlit ridge highlight down the left edge */}
            <path d="M30 4 L2 54" stroke="#F7E3A8" strokeWidth="1.4" opacity="0.6" />
            {/* stone courses, fading toward the base */}
            <g stroke="#A8844A" strokeWidth="0.9" opacity="0.55">
              <path d="M24.5 16 L35.5 16" />
              <path d="M20 24 L40 24" />
              <path d="M15.5 32 L44.5 32" />
              <path d="M11 40 L49 40" />
              <path d="M6.5 48 L53.5 48" />
            </g>
            {/* gold capstone */}
            <polygon points="30,4 26.5,10.5 33.5,10.5" fill="#F0BE3C" />
            <polygon points="30,4 33.5,10.5 30,10.5" fill="#D9A82E" />
            {/* a few wind-blown sand streaks at the foot */}
            <g stroke="#E8D29A" strokeWidth="1.2" strokeLinecap="round" opacity="0.8">
              <path d="M8 52 L18 52 M40 53 L50 53" />
            </g>
          </g>
        )}
        {item.kind === "sphinx" && (
          <g>
            {/* wide cast shadow for the sphinx (offset down-right) */}
            <ellipse cx="33" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* sand base */}
            <ellipse cx="30" cy="54" rx="27" ry="2.4" fill="#C4A05E" opacity="0.8" />
            {/* reclining lion body */}
            <path d="M14 52 L14 42 Q14 36 22 35 L46 35 Q54 35 54 43 L54 52 Z" fill="#D9B878" />
            {/* shaded haunch (right side) + lit chest (left) */}
            <path d="M46 35 Q54 35 54 43 L54 52 L46 52 Z" fill="#B3945C" opacity="0.8" />
            <path d="M14 42 Q14 36 22 35 L24 35 L24 52 L14 52 Z" fill="#E8C87E" opacity="0.7" />
            {/* front paws stretched forward */}
            <rect x="6" y="47" width="12" height="5" rx="2.5" fill="#D9B878" />
            <rect x="6" y="47" width="12" height="1.8" rx="0.9" fill="#E8C87E" opacity="0.7" />
            <path d="M9 47 L9 52 M12.5 47 L12.5 52" stroke="#B3945C" strokeWidth="0.8" opacity="0.7" />
            {/* tail curling up at the back */}
            <path d="M54 44 Q58 40 56 34 Q55 31 52 32" fill="none" stroke="#D9B878" strokeWidth="3" strokeLinecap="round" />
            <circle cx="52" cy="31" r="2" fill="#B3945C" />
            {/* neck + head */}
            <rect x="15" y="24" width="10" height="13" fill="#D9B878" />
            {/* nemes headdress: striped, flaring back over the shoulders */}
            <path d="M13 26 L13 12 Q13 7 20 7 Q27 7 27 12 L27 26 L31 34 L24 34 L23 26 L17 26 L16 34 L9 34 Z" fill="#2F6FA8" />
            <g stroke="#E8C87E" strokeWidth="1.4" opacity="0.85">
              <path d="M14 13 L26 13 M13.5 18 L26.5 18 M14 23 L26 23" />
            </g>
            {/* face in profile, looking left */}
            <path d="M13 13 Q13 9 17 9 L24 9 Q26 9 26 13 L26 20 Q26 24 21 24 L16 24 Q13 24 13 20 Z" fill="#E8C87E" />
            <path d="M13 15 L10.5 17.5 L13 19" fill="#E8C87E" />
            <circle cx="17.5" cy="15.5" r="1" fill="#1B242B" />
            <path d="M16 21.5 Q18.5 22.5 21 21.5" fill="none" stroke="#A8844A" strokeWidth="0.8" strokeLinecap="round" />
            {/* false beard */}
            <path d="M18 24 L22 24 L21 29 L19 29 Z" fill="#2F6FA8" />
            {/* uraeus cobra on the brow */}
            <path d="M15 8 Q15 4.5 17.5 5 Q19 5.5 18.5 8" fill="none" stroke="#D9A82E" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "palmtree" && (
          <g>
            {/* wider cast shadow for the palm (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="22" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* curved trunk with ring segments */}
            <path d="M27 54 Q26 40 31 28 Q33 22 35 18" fill="none" stroke="#8B5A2B" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M27 54 Q26 40 31 28 Q33 22 35 18" fill="none" stroke="#A9743F" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
            <g stroke="#6B4423" strokeWidth="1" opacity="0.7">
              <path d="M25 48 L29 49 M25.5 42 L29.5 43 M27 36 L31 37 M29.5 30 L33.5 31 M32 24 L36 25" />
            </g>
            {/* fronds, swaying gently — lit fronds on the sun side */}
            <g className="otto-amb-sway" style={swayStyle}>
              <g fill={`url(#otto-leaf-${uid})`}>
                <path d="M35 18 Q22 6 8 10 Q22 14 35 18 Z" />
                <path d="M35 18 Q26 2 14 2 Q26 8 35 18 Z" />
                <path d="M35 18 Q36 2 46 0 Q42 10 35 18 Z" />
                <path d="M35 18 Q50 6 56 14 Q46 16 35 18 Z" />
                <path d="M35 18 Q50 22 54 30 Q44 26 35 18 Z" />
                <path d="M35 18 Q26 26 16 28 Q24 20 35 18 Z" />
              </g>
              {/* centre ribs */}
              <g stroke={leafDark} strokeWidth="0.9" opacity="0.7" fill="none">
                <path d="M35 18 Q22 11 9 10 M35 18 Q27 7 15 3 M35 18 Q39 7 45 1 M35 18 Q48 11 55 14 M35 18 Q47 24 53 29 M35 18 Q27 23 17 27" />
              </g>
              {/* sunlit frond tips on the left */}
              <path d="M35 18 Q22 6 8 10 Q22 14 35 18 Z" fill="#FFFFFF" opacity="0.14" />
              <path d="M35 18 Q26 2 14 2 Q26 8 35 18 Z" fill="#FFFFFF" opacity="0.12" />
            </g>
            {/* coconuts under the crown */}
            <g fill="#6B4423">
              <circle cx="32" cy="20" r="2.2" />
              <circle cx="37" cy="21" r="2.2" />
              <circle cx="34.5" cy="23.5" r="2" />
            </g>
            <circle cx="31.2" cy="19.2" r="0.7" fill="#A9743F" />
            <circle cx="36.2" cy="20.2" r="0.7" fill="#A9743F" />
          </g>
        )}
        {item.kind === "treasury" && (
          <g>
            {/* wide cast shadow for the facade (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* rose cliff the facade is carved into */}
            <path d="M3 54 L3 12 Q3 6 9 6 L51 6 Q57 6 57 12 L57 54 Z" fill="#A85E42" />
            {/* cliff strata + cracks */}
            <g stroke="#8F5240" strokeWidth="1" opacity="0.7" fill="none">
              <path d="M3 18 Q20 15 35 18 T57 17 M3 30 Q18 33 34 30 T57 31 M3 44 Q20 41 36 44 T57 43" />
            </g>
            <path d="M8 8 L10 20 M50 8 L48 18" stroke="#8F5240" strokeWidth="0.9" opacity="0.6" />
            {/* lit left cliff edge + shaded right cliff face */}
            <rect x="3" y="8" width="2.4" height="46" fill="#DE9A76" opacity="0.5" />
            <polygon points="52,6 57,6 57,54 52,54" fill="#7A3A2E" opacity="0.5" />
            {/* the carved facade, inset and lighter */}
            <rect x="8" y="10" width="44" height="44" fill="#C97A5A" />
            <rect x="8" y="10" width="44" height="44" fill="none" stroke="#DE9A76" strokeWidth="1" opacity="0.5" />
            {/* lower pediment */}
            <path d="M8 24 L30 12 L52 24 Z" fill="#D98A68" />
            <path d="M8 24 L30 12 L52 24" fill="none" stroke="#DE9A76" strokeWidth="1" opacity="0.6" />
            <circle cx="30" cy="20" r="2.4" fill="#DE9A76" opacity="0.8" />
            {/* lower colonnade: six columns */}
            <g fill="#DE9A76">
              {Array.from({ length: 6 }, (_, i) => (
                <rect key={i} x={11 + i * 7} y="25" width="2.6" height="17" rx="1" />
              ))}
            </g>
            <g fill="#A85E42" opacity="0.8">
              {Array.from({ length: 6 }, (_, i) => (
                <rect key={i} x={11 + i * 7} y="25" width="2.6" height="1.6" />
              ))}
            </g>
            {/* central doorway, dark + arched */}
            <path d="M26 54 L26 34 Q26 30 30 30 Q34 30 34 34 L34 54 Z" fill="#5E2A20" />
            <path d="M26 34 Q26 30 30 30 Q34 30 34 34" fill="none" stroke="#DE9A76" strokeWidth="1" />
            {/* side niches with tiny statues */}
            <path d="M13 40 L13 34 Q13 31 15.5 31 Q18 31 18 34 L18 40 Z" fill="#7A3A2E" />
            <path d="M42 40 L42 34 Q42 31 44.5 31 Q47 31 47 34 L47 40 Z" fill="#7A3A2E" />
            <circle cx="15.5" cy="35" r="1.4" fill="#DE9A76" />
            <circle cx="44.5" cy="35" r="1.4" fill="#DE9A76" />
            {/* upper storey: broken pediment + central tholos */}
            <path d="M12 10 L22 10 L22 13 L12 13 Z M38 10 L48 10 L48 13 L38 13 Z" fill="#D98A68" />
            <circle cx="30" cy="13.5" r="4.4" fill="#DE9A76" />
            <g fill="#A85E42">
              <rect x="26.4" y="10" width="1.2" height="7" />
              <rect x="29.4" y="10" width="1.2" height="7" />
              <rect x="32.4" y="10" width="1.2" height="7" />
            </g>
            <path d="M25 10 Q30 3 35 10 Z" fill="#D98A68" />
            <circle cx="30" cy="4.5" r="1.2" fill="#E8B93C" />
            {/* steps up to the doorway */}
            <rect x="22" y="52" width="16" height="2" rx="1" fill="#DE9A76" opacity="0.8" />
          </g>
        )}
        {item.kind === "petratomb" && (
          <g>
            {/* smaller rock-cut tomb with a crowstep (Nabataean merlon) top */}
            <path d="M6 54 L6 12 L12 12 L12 8 L18 8 L18 12 L24 12 L24 8 L30 8 L30 12 L36 12 L36 8 L42 8 L42 12 L48 12 L48 8 L54 8 L54 12 L54 54 Z" fill="#C97A5A" />
            {/* cliff strata */}
            <g stroke="#A85E42" strokeWidth="1" opacity="0.7" fill="none">
              <path d="M6 22 Q30 19 54 22 M6 34 Q30 37 54 34 M6 46 Q30 43 54 46" />
            </g>
            {/* lit left edge + shaded right side */}
            <rect x="6" y="13" width="2.2" height="41" fill="#DE9A76" opacity="0.5" />
            <polygon points="50,8 54,8 54,54 50,54" fill="#7A3A2E" opacity="0.45" />
            {/* four pilasters */}
            <g fill="#DE9A76">
              <rect x="11" y="16" width="2.6" height="30" rx="1" />
              <rect x="21" y="16" width="2.6" height="30" rx="1" />
              <rect x="36.4" y="16" width="2.6" height="30" rx="1" />
              <rect x="46.4" y="16" width="2.6" height="30" rx="1" />
            </g>
            {/* central doorway, dark */}
            <path d="M26 54 L26 32 Q26 28.5 30 28.5 Q34 28.5 34 32 L34 54 Z" fill="#5E2A20" />
            <path d="M26 32 Q26 28.5 30 28.5 Q34 28.5 34 32" fill="none" stroke="#DE9A76" strokeWidth="1" />
            {/* small square window above the door */}
            <rect x="27" y="20" width="6" height="5" rx="0.8" fill="#7A3A2E" />
            <rect x="27" y="20" width="6" height="1.4" fill="#DE9A76" opacity="0.5" />
            {/* carved band under the crowstep */}
            <rect x="6" y="13.5" width="48" height="2" fill="#A85E42" opacity="0.8" />
          </g>
        )}
        {item.kind === "fairychimney" && (
          <g>
            {/* wide cast shadow for the chimney rock (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="22" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* tapered cone body with strata bands */}
            <path d="M15 54 Q17 38 22 26 Q25 18 30 12 Q35 18 38 26 Q43 38 45 54 Z" fill="#C9A06E" />
            <g fill="#B08A5E" opacity="0.85">
              <path d="M16.4 47 Q30 44 43.6 47 L44.4 50.5 Q30 47.5 15.6 50.5 Z" />
              <path d="M18.6 38 Q30 35.5 41.4 38 L42.2 41 Q30 38.5 17.8 41 Z" />
              <path d="M21.4 29 Q30 26.8 38.6 29 L39.4 31.8 Q30 29.6 20.6 31.8 Z" />
            </g>
            {/* lit left edge + shaded right side */}
            <path d="M15 54 Q17 38 22 26 Q25 18 30 12 L28 12 Q24 19 20.5 27 Q16.5 39 15 54 Z" fill="#DEBC8C" opacity="0.8" />
            <path d="M45 54 Q43 38 38 26 Q35 18 30 12 L32 12 Q36 19 39.5 27 Q43.5 39 45 54 Z" fill="#8F6E4A" opacity="0.7" />
            {/* mushroom capstone */}
            <path d="M17 16 Q17 6 30 6 Q43 6 43 16 Q43 19 40 19 L20 19 Q17 19 17 16 Z" fill="#8A6D4C" />
            <path d="M17 16 Q17 6 30 6 Q43 6 43 16" fill="none" stroke="#DEBC8C" strokeWidth="1.2" opacity="0.5" />
            <ellipse cx="30" cy="18.5" rx="10" ry="1.6" fill="#6E5638" opacity="0.8" />
            {/* little cave windows, dark + arched */}
            <path d="M25 34 L25 29 Q25 26.5 27.5 26.5 Q30 26.5 30 29 L30 34 Z" fill="#4A3520" />
            <path d="M32 42 L32 37.5 Q32 35.5 34 35.5 Q36 35.5 36 37.5 L36 42 Z" fill="#4A3520" />
            <path d="M24 44 L24 40 Q24 38 26 38 Q28 38 28 40 L28 44 Z" fill="#4A3520" />
            {/* warm light in one window */}
            <path d="M25 34 L25 29 Q25 26.5 27.5 26.5 Q30 26.5 30 29 L30 34 Z" fill="#FFE082" opacity="0.55" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* base rocks */}
            <ellipse cx="14" cy="53" rx="4" ry="2" fill="#B08A5E" />
            <ellipse cx="47" cy="53.5" rx="3.4" ry="1.8" fill="#B08A5E" />
          </g>
        )}
        {item.kind === "cavehouse" && (
          <g>
            {/* a home carved into a soft chimney rock */}
            <path d="M10 54 Q10 30 18 22 Q24 15 30 15 Q36 15 42 22 Q50 30 50 54 Z" fill="#C9A06E" />
            {/* strata bands */}
            <g fill="#B08A5E" opacity="0.8">
              <path d="M10.8 46 Q30 43 49.2 46 L49.4 49 Q30 46.2 10.6 49 Z" />
              <path d="M13 36 Q30 33.5 47 36 L47.4 38.6 Q30 36.2 12.6 38.6 Z" />
            </g>
            {/* lit left edge + shaded right side */}
            <path d="M10 54 Q10 30 18 22 Q24 15 30 15 L28 15 Q23 17 17.5 23 Q11 31 11.5 54 Z" fill="#DEBC8C" opacity="0.7" />
            <path d="M50 54 Q50 30 42 22 Q36 15 30 15 L32 15 Q37 17 42.5 23 Q49 31 48.5 54 Z" fill="#8F6E4A" opacity="0.7" />
            {/* little chimney with soft smoke puffs */}
            <rect x="40" y="16" width="5" height="9" rx="1" fill="#8A6D4C" />
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${smokeDelay.toFixed(2)}s` }}>
              <circle cx="42.5" cy="13" r="2.6" fill="#FFFFFF" />
            </g>
            <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${(smokeDelay - 1.4).toFixed(2)}s` }}>
              <circle cx="43.5" cy="11" r="2" fill="#FFFFFF" />
            </g>
            {/* arched wooden door + ring handle */}
            <path d="M25 54 L25 40 Q25 35.5 30 35.5 Q35 35.5 35 40 L35 54 Z" fill="#8B5A2B" />
            <path d="M25 40 Q25 35.5 30 35.5 Q35 35.5 35 40" fill="none" stroke="#DEBC8C" strokeWidth="1" />
            <path d="M27.5 42 L27.5 52 M32.5 42 L32.5 52" stroke="#6B4423" strokeWidth="0.8" opacity="0.7" />
            <circle cx="33" cy="47" r="1.1" fill="none" stroke="#D9A85F" strokeWidth="0.9" />
            {/* warm-lit window + small dark window */}
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <rect x="15" y="40" width="6" height="6" rx="1" fill="#FFE082" />
            </g>
            <rect x="15" y="40" width="6" height="6" rx="1" fill="none" stroke="#8A6D4C" strokeWidth="0.9" />
            <path d="M18 40 L18 46 M15 43 L21 43" stroke="#8A6D4C" strokeWidth="0.8" />
            <rect x="39" y="40" width="6" height="6" rx="1" fill="#4A3520" />
            <rect x="39" y="40" width="6" height="6" rx="1" fill="none" stroke="#8A6D4C" strokeWidth="0.9" />
            {/* stone steps + a pot by the door */}
            <rect x="23" y="52" width="14" height="2" rx="1" fill="#B08A5E" />
            <path d="M38 50 L44 50 L43 54 L39 54 Z" fill="#A84A3A" />
            <g stroke="#4B9660" strokeWidth="1" strokeLinecap="round">
              <path d="M41 50 L40 46 M41 50 L41 45.5 M41 50 L42 46" fill="none" />
            </g>
          </g>
        )}
        {item.kind === "rockchurch" && (
          <g>
            {/* rock-cut chapel: chimney rock with a cross on top */}
            <path d="M14 54 Q16 36 21 26 Q24 19 30 13 Q36 19 39 26 Q44 36 46 54 Z" fill="#C9A06E" />
            {/* strata bands */}
            <g fill="#B08A5E" opacity="0.8">
              <path d="M15.4 47 Q30 44.5 44.6 47 L45.2 50 Q30 47.5 14.8 50 Z" />
              <path d="M18 38 Q30 35.8 42 38 L42.6 40.6 Q30 38.4 17.4 40.6 Z" />
            </g>
            {/* lit left edge + shaded right side */}
            <path d="M14 54 Q16 36 21 26 Q24 19 30 13 L28 13 Q23 20 19.5 27 Q15.5 37 15.5 54 Z" fill="#DEBC8C" opacity="0.8" />
            <path d="M46 54 Q44 36 39 26 Q36 19 30 13 L32 13 Q37 20 40.5 27 Q44.5 37 44.5 54 Z" fill="#8F6E4A" opacity="0.7" />
            {/* cross on the summit */}
            <path d="M30 2 L30 13 M25.5 6.5 L34.5 6.5" stroke="#D9A85F" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="30" cy="13" r="1.6" fill="#8A6D4C" />
            {/* round window (oculus) with a cross mullion */}
            <circle cx="30" cy="24" r="4.6" fill="#FFE082" opacity="0.9" className="otto-amb-pulse-soft" style={pulseStyle} />
            <circle cx="30" cy="24" r="4.6" fill="none" stroke="#8A6D4C" strokeWidth="1.2" />
            <path d="M30 19.4 L30 28.6 M25.4 24 L34.6 24" stroke="#8A6D4C" strokeWidth="1" />
            {/* arched doorway */}
            <path d="M25 54 L25 40 Q25 35.5 30 35.5 Q35 35.5 35 40 L35 54 Z" fill="#4A3520" />
            <path d="M25 40 Q25 35.5 30 35.5 Q35 35.5 35 40" fill="none" stroke="#DEBC8C" strokeWidth="1" />
            <path d="M30 37 L30 54" stroke="#8A6D4C" strokeWidth="0.8" opacity="0.7" />
            {/* little bell arch on the side */}
            <path d="M40 30 L40 24 Q40 21 43 21 Q46 21 46 24 L46 30 Z" fill="#8A6D4C" />
            <path d="M41.6 28.5 Q41.6 24.5 43 24.5 Q44.4 24.5 44.4 28.5 L45 29.5 L41 29.5 Z" fill="#D9A85F" />
          </g>
        )}
        {item.kind === "tablecablecar" && (
          <g>
            {/* cable car up Table Mountain: slope, pylons, cable, cabin */}
            {/* mountain slope behind, rising to the right */}
            <path d="M4 54 L4 40 Q20 34 34 26 Q46 19 56 14 L56 54 Z" fill="#7FA08F" opacity="0.55" />
            <path d="M4 40 Q20 34 34 26 Q46 19 56 14" fill="none" stroke="#648374" strokeWidth="1.4" opacity="0.7" />
            {/* flat table top, hazy */}
            <path d="M34 26 Q46 19 56 14 L56 18 Q46 23 34 29 Z" fill="#A8BFA4" opacity="0.6" />
            {/* pylons */}
            <g stroke="#37474F" strokeWidth="2" strokeLinecap="round">
              <path d="M12 54 L12 30 M9 33 L15 33" />
              <path d="M46 54 L46 18 M43 21 L49 21" />
            </g>
            <g fill="#37474F">
              <rect x="9" y="52" width="6" height="2.4" rx="1" />
              <rect x="43" y="52" width="6" height="2.4" rx="1" />
            </g>
            {/* the cable, sagging gently between the pylons */}
            <path d="M12 30 Q29 25 46 18" fill="none" stroke="#37474F" strokeWidth="1.4" />
            <path d="M4 34 Q8 32 12 30 M46 18 Q51 16 56 13" fill="none" stroke="#37474F" strokeWidth="1.2" opacity="0.7" />
            {/* gondola cabin, bobbing gently on its hanger */}
            <g className="otto-amb-bob" style={bobStyle}>
              <path d="M29 25.5 L29 30" stroke="#37474F" strokeWidth="1.6" />
              <rect x="19" y="30" width="20" height="13" rx="4" fill="#C94F3D" />
              {/* white roof + lit left edge */}
              <path d="M19 34 Q19 30 23 30 L35 30 Q39 30 39 34 L39 34.5 L19 34.5 Z" fill="#FFFFFF" opacity="0.92" />
              <rect x="19.6" y="32" width="1.6" height="10" rx="0.8" fill="#FFFFFF" opacity="0.3" />
              {/* windows with tiny passengers */}
              <g fill="#BFE3F2">
                <rect x="22" y="35.5" width="5" height="5" rx="1" />
                <rect x="29.5" y="35.5" width="5" height="5" rx="1" />
              </g>
              <circle cx="24.5" cy="38" r="1.4" fill="#5F3E22" />
              <circle cx="32" cy="38" r="1.4" fill="#D9A05A" />
              {/* shaded right side + undercarriage */}
              <rect x="36" y="30" width="3" height="13" rx="1.5" fill="#A92E2A" opacity="0.7" />
              <rect x="22" y="43" width="14" height="1.8" rx="0.9" fill="#37474F" />
            </g>
          </g>
        )}
        {item.kind === "capetowncastle" && (
          <g>
            {/* wide cast shadow for the fort (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* star-fort walls: two angled bastions + curtain wall */}
            <path d="M4 54 L4 34 L12 30 L20 34 L40 34 L48 30 L56 34 L56 54 Z" fill="#C9B89A" />
            {/* crenellations along the wall top */}
            <g fill="#C9B89A">
              <rect x="6" y="30.5" width="3" height="3.5" />
              <rect x="12" y="28" width="3" height="3.5" />
              <rect x="18" y="30.5" width="3" height="3.5" />
              <rect x="24" y="30.5" width="3" height="3.5" />
              <rect x="33" y="30.5" width="3" height="3.5" />
              <rect x="39" y="30.5" width="3" height="3.5" />
              <rect x="45" y="28" width="3" height="3.5" />
              <rect x="51" y="30.5" width="3" height="3.5" />
            </g>
            {/* lit left bastion edge + shaded right bastion */}
            <path d="M4 34 L12 30 L12 54 L4 54 Z" fill="#D9C9A6" opacity="0.7" />
            <path d="M48 30 L56 34 L56 54 L48 54 Z" fill="#A8946E" opacity="0.7" />
            {/* stone courses */}
            <path d="M4 42 L56 42 M4 48 L56 48" stroke="#A8946E" strokeWidth="0.9" opacity="0.6" />
            {/* central gatehouse with a red-tiled pediment */}
            <rect x="24" y="30" width="12" height="24" fill="#D9C9A6" />
            <path d="M23 30 L30 23 L37 30 Z" fill="#A04E3C" />
            <path d="M23 30 L30 23 L37 30" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.3" />
            {/* arched gate + portcullis hint */}
            <path d="M27 54 L27 42 Q27 38.5 30 38.5 Q33 38.5 33 42 L33 54 Z" fill="#37474F" />
            <path d="M28.5 42 L28.5 54 M31.5 42 L31.5 54" stroke="#8A94A0" strokeWidth="0.7" opacity="0.7" />
            {/* flag on the gatehouse, waving */}
            <line x1="30" y1="23" x2="30" y2="16" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 16.5 L37 18.5 L30 20.5 Z" fill="#C94F3D" />
            </g>
            {/* small windows flanking the gate */}
            <rect x="15" y="40" width="4" height="5" rx="0.8" fill="#FFE082" />
            <rect x="41" y="40" width="4" height="5" rx="0.8" fill="#FFE082" />
            <path d="M17 40 L17 45 M43 40 L43 45" stroke="#8B5A2B" strokeWidth="0.7" />
            {/* cannon on the left bastion */}
            <g transform="rotate(-12 10 30)">
              <rect x="7" y="28.5" width="9" height="2.6" rx="1.3" fill="#37474F" />
              <circle cx="16" cy="29.8" r="1.6" fill="#37474F" />
            </g>
          </g>
        )}
        {item.kind === "puppetbooth" && (
          <g>
            {/* striped booth front */}
            <rect x="10" y="20" width="40" height="34" fill="#D64541" />
            <path d="M18 20 L18 54 M26 20 L26 54 M34 20 L34 54 M42 20 L42 54" stroke="#FFF8E1" strokeWidth="4" opacity="0.9" />
            <rect x="10" y="20" width="40" height="34" fill="none" stroke="#A92E2A" strokeWidth="1" />
            <rect x="46" y="20" width="4" height="34" fill="#A92E2A" opacity="0.5" />
            <rect x="10" y="20" width="40" height="2" fill="#FFFFFF" opacity="0.2" />
            {/* striped canopy roof + finial */}
            <path d="M6 20 L30 6 L54 20 Z" fill="#D64541" />
            <path d="M30 6 L14 20 L22 20 Z M30 6 L30 20 L38 20 Z M30 6 L46 20 L52 20 Z" fill="#FFF8E1" opacity="0.9" />
            <path d="M30 6 L54 20 L49 20 L30 8 Z" fill="#A92E2A" opacity="0.5" />
            <circle cx="30" cy="5" r="1.6" fill="#E8B93C" />
            {/* stage opening + valance + draped curtains */}
            <rect x="18" y="28" width="24" height="17" rx="2" fill="#2E2A26" />
            <rect x="18" y="28" width="24" height="17" rx="2" fill="none" stroke="#8B5A2B" strokeWidth="1" />
            <path d="M18 28 L42 28 L42 31.5 L18 31.5 Z" fill="#A92E2A" />
            <path d="M18 31.5 q3 2.5 6 0 q3 2.5 6 0 q3 2.5 6 0 q3 2.5 6 0" fill="none" stroke="#A92E2A" strokeWidth="1" />
            <path d="M18 28 Q22 34 20 45 L18 45 Z" fill="#D64541" />
            <path d="M42 28 Q38 34 40 45 L42 45 Z" fill="#D64541" />
            <path d="M19 30 Q21 36 20 43 M41 30 Q39 36 40 43" stroke="#A92E2A" strokeWidth="0.8" fill="none" opacity="0.7" />
            {/* two puppets popping up and down on stage */}
            <g className="otto-amb-bob" style={pulseStyle}>
              <path d="M22 38 L21 33 L24.5 35.5 Z" fill="#D9702F" />
              <path d="M28 38 L29 33 L25.5 35.5 Z" fill="#D9702F" />
              <circle cx="25" cy="39" r="3.4" fill="#D9702F" />
              <ellipse cx="25" cy="40" rx="2" ry="1.5" fill="#F7EBDB" />
              <circle cx="23.8" cy="38.4" r="0.5" fill="#1B242B" />
              <circle cx="26.2" cy="38.4" r="0.5" fill="#1B242B" />
              <circle cx="25" cy="39.8" r="0.5" fill="#1B242B" />
            </g>
            <g className="otto-amb-bob" style={bobStyle}>
              <circle cx="32.5" cy="36" r="1.8" fill="#7F5530" />
              <circle cx="37.5" cy="36" r="1.8" fill="#7F5530" />
              <circle cx="35" cy="39.5" r="3.6" fill="#7F5530" />
              <ellipse cx="35" cy="40.6" rx="2" ry="1.5" fill="#D2B08A" />
              <circle cx="33.7" cy="38.8" r="0.5" fill="#1B242B" />
              <circle cx="36.3" cy="38.8" r="0.5" fill="#1B242B" />
              <ellipse cx="35" cy="40.2" rx="0.8" ry="0.5" fill="#5F3E22" />
            </g>
            {/* stage ledge + tip hat */}
            <rect x="14" y="45" width="32" height="4" rx="1.5" fill="#B08D5F" />
            <rect x="14" y="45" width="32" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.25" />
            <ellipse cx="24" cy="44.5" rx="3.4" ry="1" fill="#37474F" />
            <path d="M21.5 44.5 L22 41 L26 41 L26.5 44.5 Z" fill="#37474F" />
            <path d="M21.8 42.6 L26.2 42.6" stroke="#D64541" strokeWidth="0.8" />
            {/* little legs under the booth */}
            <rect x="13" y="54" width="3" height="3" rx="1" fill="#7A4E24" />
            <rect x="44" y="54" width="3" height="3" rx="1" fill="#7A4E24" />
          </g>
        )}
        {item.kind === "fortunetent" && (
          <g>
            {/* wide cast shadow for the tent */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* purple tent: shaded right slope + lighter panels */}
            <path d="M8 54 L30 8 L52 54 Z" fill="#8B6BAE" />
            <path d="M30 8 L52 54 L45 54 L30 15 Z" fill="#684E8A" opacity="0.7" />
            <path d="M30 8 L20 54 L15 54 Z M30 8 L40 54 L35 54 Z" fill="#9D7FC0" opacity="0.55" />
            <path d="M8 54 L30 8" stroke="#FFFFFF" strokeWidth="1" opacity="0.2" />
            {/* scalloped hem along the bottom */}
            <path d="M8 54 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0 q2.75 3 5.5 0" fill="none" stroke="#684E8A" strokeWidth="1.2" />
            {/* crescent moon + stars on the tent */}
            <path d="M30 15 A6.5 6.5 0 1 0 30 28 A5.2 5.2 0 1 1 30 15 Z" fill="#E8B93C" />
            <g fill="#FFE082">
              <path d="M20 22 l0.7 1.6 1.6 0.7 -1.6 0.7 -0.7 1.6 -0.7 -1.6 -1.6 -0.7 1.6 -0.7 Z" />
              <path d="M40 22 l0.7 1.6 1.6 0.7 -1.6 0.7 -0.7 1.6 -0.7 -1.6 -1.6 -0.7 1.6 -0.7 Z" />
              <path d="M30 32 l0.5 1.2 1.2 0.5 -1.2 0.5 -0.5 1.2 -0.5 -1.2 -1.2 -0.5 1.2 -0.5 Z" />
            </g>
            {/* arched entrance + bead curtain */}
            <path d="M24 54 L24 41 Q24 35 30 35 Q36 35 36 41 L36 54 Z" fill="#2E1F3D" />
            <path d="M24 54 L24 41 Q24 35 30 35 Q36 35 36 41 L36 54" fill="none" stroke="#E8B93C" strokeWidth="1" opacity="0.8" />
            <g fill="#E8B93C">
              <circle cx="26.5" cy="40" r="0.9" />
              <circle cx="26.5" cy="44" r="0.9" />
              <circle cx="26.5" cy="48" r="0.9" />
              <circle cx="30" cy="40" r="0.9" />
              <circle cx="30" cy="44" r="0.9" />
              <circle cx="30" cy="48" r="0.9" />
              <circle cx="33.5" cy="40" r="0.9" />
              <circle cx="33.5" cy="44" r="0.9" />
              <circle cx="33.5" cy="48" r="0.9" />
            </g>
            {/* crystal ball on a little table outside */}
            <rect x="44" y="46" width="9" height="1.6" rx="0.8" fill="#8B5A2B" />
            <path d="M45.5 47.6 L45.5 54 M51.5 47.6 L51.5 54" stroke="#7A4E24" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="48.5" cy="42.5" r="3.4" fill="#C9D6DF" opacity="0.85" />
            <circle cx="48.5" cy="42.5" r="3.4" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.8" />
            <circle cx="47.3" cy="41.3" r="1.1" fill="#FFFFFF" opacity="0.9" />
            <circle cx="48.5" cy="42.5" r="1" fill="#8B6BAE" opacity="0.5" className="otto-amb-pulse-soft" style={pulseStyle} />
            {/* flag on the apex, waving */}
            <line x1="30" y1="8" x2="30" y2="2" stroke="#37474F" strokeWidth="1.2" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 2.5 L37 4.5 L30 6.5 Z" fill="#8B6BAE" />
              <circle cx="32" cy="4.5" r="0.8" fill="#E8B93C" />
            </g>
          </g>
        )}
        {item.kind === "sweetstall" && (
          <g>
            {/* striped pink awning, swaying gently */}
            <g className="otto-amb-awning" style={swayStyle}>
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="#DA8AA5" />
              <path d="M8 26 L52 26 L50 29 L10 29 Z" fill="#B26380" opacity="0.45" />
              <line x1="4" y1="16" x2="56" y2="16" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.25" />
              <path d="M14 16 L18 16 L17 26 L13 26 Z M28 16 L32 16 L32 26 L28 26 Z M42 16 L46 16 L47 26 L43 26 Z" fill="#FFFFFF" opacity="0.9" />
              <path d="M4 16 L56 16 L52 26 L8 26 Z" fill="none" stroke="#B26380" strokeWidth="1" />
              <path d="M8 26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" fill="none" stroke="#B26380" strokeWidth="1" opacity="0.6" />
            </g>
            {/* candy cane pole at the side */}
            <path d="M53 26 L53 40" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M53 27 L53 39" stroke="#D64541" strokeWidth="2.6" strokeDasharray="2.4 2.4" strokeLinecap="round" />
            <path d="M53 26 Q53 23 55.5 23 Q58 23 58 25.5" fill="none" stroke="#D64541" strokeWidth="2.4" strokeLinecap="round" />
            <rect x="10" y="26" width="3" height="14" fill="#7A5C3E" />
            <rect x="47" y="26" width="3" height="14" fill="#7A5C3E" />
            {/* counter with shaded side + lit top edge */}
            <rect x="10" y="38" width="40" height="15" rx="2" fill="#B08D5F" />
            <rect x="10" y="38" width="40" height="3" rx="1.5" fill="#8B5A2B" />
            <rect x="47" y="38" width="3" height="15" rx="1" fill="#6B4423" opacity="0.55" />
            <line x1="10" y1="38.5" x2="50" y2="38.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.3" />
            {/* three glass jars of sweets on the counter */}
            <g>
              <rect x="14" y="27" width="8" height="11" rx="2.5" fill="#E8F4F8" opacity="0.85" stroke="#C9D6DF" strokeWidth="0.8" />
              <rect x="14.5" y="26" width="7" height="2" rx="1" fill="#8B5A2B" />
              <circle cx="17" cy="33" r="1.3" fill="#D64541" />
              <circle cx="20" cy="31" r="1.3" fill="#E8B93C" />
              <circle cx="17.5" cy="36" r="1.3" fill="#4B9660" />
              <circle cx="20" cy="34.5" r="1.3" fill="#3E7FB4" />
              <rect x="15" y="28" width="1.2" height="9" rx="0.6" fill="#FFFFFF" opacity="0.6" />
            </g>
            <g>
              <rect x="25" y="27" width="8" height="11" rx="2.5" fill="#E8F4F8" opacity="0.85" stroke="#C9D6DF" strokeWidth="0.8" />
              <rect x="25.5" y="26" width="7" height="2" rx="1" fill="#8B5A2B" />
              <circle cx="28" cy="33" r="1.3" fill="#E87AA0" />
              <circle cx="31" cy="31" r="1.3" fill="#8B6BAE" />
              <circle cx="28.5" cy="36" r="1.3" fill="#E8722A" />
              <circle cx="31" cy="34.5" r="1.3" fill="#E8B93C" />
              <rect x="26" y="28" width="1.2" height="9" rx="0.6" fill="#FFFFFF" opacity="0.6" />
            </g>
            <g>
              <rect x="36" y="27" width="8" height="11" rx="2.5" fill="#E8F4F8" opacity="0.85" stroke="#C9D6DF" strokeWidth="0.8" />
              <rect x="36.5" y="26" width="7" height="2" rx="1" fill="#8B5A2B" />
              <circle cx="39" cy="33" r="1.3" fill="#3E7FB4" />
              <circle cx="42" cy="31" r="1.3" fill="#D64541" />
              <circle cx="39.5" cy="36" r="1.3" fill="#E8B93C" />
              <circle cx="42" cy="34.5" r="1.3" fill="#4B9660" />
              <rect x="37" y="28" width="1.2" height="9" rx="0.6" fill="#FFFFFF" opacity="0.6" />
            </g>
            {/* lollipop stand on the counter front */}
            <rect x="20" y="46" width="14" height="2.4" rx="1.2" fill="#8B5A2B" />
            <line x1="24" y1="46" x2="24" y2="41.5" stroke="#D9C49A" strokeWidth="1.2" />
            <line x1="30" y1="46" x2="30" y2="40.5" stroke="#D9C49A" strokeWidth="1.2" />
            <line x1="36" y1="46" x2="36" y2="41.5" stroke="#D9C49A" strokeWidth="1.2" />
            <circle cx="24" cy="39.5" r="2.4" fill="#D64541" />
            <path d="M22.3 38.3 Q24 39.5 25.7 38.3" stroke="#FFFFFF" strokeWidth="0.9" fill="none" opacity="0.85" />
            <circle cx="30" cy="38.5" r="2.4" fill="#4B9660" />
            <path d="M28.3 37.3 Q30 38.5 31.7 37.3" stroke="#FFFFFF" strokeWidth="0.9" fill="none" opacity="0.85" />
            <circle cx="36" cy="39.5" r="2.4" fill="#3E7FB4" />
            <path d="M34.3 38.3 Q36 39.5 37.7 38.3" stroke="#FFFFFF" strokeWidth="0.9" fill="none" opacity="0.85" />
          </g>
        )}
        {/* ---------- v46 small life details ---------- */}
        {item.kind === "butterfly" && (
          <g className="otto-amb-bob" style={flutterStyle}>
            {/* fluttering butterfly — wings in a seeded colour, no
                ground shadow: it flies (see the shadow skip above) */}
            <g transform="rotate(-18 30 30)">
              <ellipse cx="24" cy="26" rx="6.5" ry="8" fill={butterflyCol.main} transform="rotate(-24 24 26)" />
              <ellipse cx="24" cy="26" rx="6.5" ry="8" fill="none" stroke={butterflyCol.dark} strokeWidth="1" opacity="0.6" transform="rotate(-24 24 26)" />
              <ellipse cx="24" cy="28" rx="2.6" ry="3.4" fill="#FFFFFF" opacity="0.45" transform="rotate(-24 24 28)" />
            </g>
            <g transform="rotate(18 30 30)">
              <ellipse cx="36" cy="26" rx="6.5" ry="8" fill={butterflyCol.main} transform="rotate(24 36 26)" />
              <ellipse cx="36" cy="26" rx="6.5" ry="8" fill="none" stroke={butterflyCol.dark} strokeWidth="1" opacity="0.6" transform="rotate(24 36 26)" />
              <ellipse cx="36" cy="28" rx="2.6" ry="3.4" fill="#FFFFFF" opacity="0.45" transform="rotate(24 36 28)" />
            </g>
            <ellipse cx="26" cy="36" rx="3.6" ry="4.6" fill={butterflyCol.dark} transform="rotate(-14 26 36)" />
            <ellipse cx="34" cy="36" rx="3.6" ry="4.6" fill={butterflyCol.dark} transform="rotate(14 34 36)" />
            <ellipse cx="30" cy="30" rx="1.8" ry="6" fill="#37474F" />
            <path d="M29 24 Q27.5 21 26 20 M31 24 Q32.5 21 34 20" fill="none" stroke="#37474F" strokeWidth="0.9" strokeLinecap="round" />
            <circle cx="26" cy="20" r="0.8" fill="#37474F" />
            <circle cx="34" cy="20" r="0.8" fill="#37474F" />
          </g>
        )}
        {item.kind === "eiffeltower" && (
          <g>
            {/* wider cast shadow for the tall tower (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="25" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* iron lattice tower — two curved legs, an arch between
                them, two observation decks, a tapering shaft + spire.
                Warm iron brown, lit on the sun side (top-left) */}
            <path d="M10 54 Q13 36 24 12 L28 12 Q20 34 18 54 Z" fill="#8A6B4A" />
            <path d="M50 54 Q47 36 36 12 L32 12 Q40 34 42 54 Z" fill="#8A6B4A" />
            {/* shaded inner faces of the legs */}
            <path d="M16.5 54 Q18.5 38 26 16 L28 12 Q20 34 18 54 Z" fill="#6E5335" opacity="0.7" />
            <path d="M43.5 54 Q41.5 38 34 16 L32 12 Q40 34 42 54 Z" fill="#6E5335" opacity="0.55" />
            {/* lit left edge of the left leg */}
            <path d="M10 54 Q13 36 24 12" fill="none" stroke="#C9A877" strokeWidth="1.2" opacity="0.7" />
            {/* lattice cross-hatching on the legs */}
            <g stroke="#6E5335" strokeWidth="0.8" opacity="0.65">
              <path d="M13 48 L17 44 M14.5 40 L18 36 M17 30 L20.5 26 M20 22 L23 18" />
              <path d="M47 48 L43 44 M45.5 40 L42 36 M43 30 L39.5 26 M40 22 L37 18" />
              <path d="M12 44 L16 48 M15 36 L18.5 40 M18 26 L21.5 30 M21 18 L24 22" />
              <path d="M48 44 L44 48 M45 36 L41.5 40 M42 26 L38.5 30 M39 18 L36 22" />
            </g>
            {/* the arch between the legs */}
            <path d="M16 54 Q30 38 44 54 L44 50 Q30 36 16 50 Z" fill="#6E5335" opacity="0.55" />
            <path d="M18 52 Q30 40 42 52" fill="none" stroke="#C9A877" strokeWidth="0.9" opacity="0.5" />
            {/* first observation deck + railing */}
            <rect x="17" y="34" width="26" height="3" rx="1" fill="#6E5335" />
            <rect x="17" y="34" width="26" height="1" rx="0.5" fill="#C9A877" opacity="0.5" />
            <path d="M19 34 L19 31.5 M23 34 L23 31.5 M27 34 L27 31.5 M31 34 L31 31.5 M35 34 L35 31.5 M39 34 L39 31.5 M41 34 L41 31.5" stroke="#6E5335" strokeWidth="0.8" />
            {/* second observation deck */}
            <rect x="23" y="21" width="14" height="2.6" rx="1" fill="#6E5335" />
            <rect x="23" y="21" width="14" height="0.9" rx="0.4" fill="#C9A877" opacity="0.5" />
            {/* tapering shaft + lattice */}
            <path d="M24 12 L36 12 L33 4 L27 4 Z" fill="#8A6B4A" />
            <path d="M33 4 L36 12 L34 12 L32 4 Z" fill="#6E5335" opacity="0.6" />
            <path d="M26 11 L30 7 M30 11 L34 7 M27 8 L31 5" stroke="#6E5335" strokeWidth="0.7" opacity="0.6" />
            <path d="M24 12 L27 4" stroke="#C9A877" strokeWidth="1" opacity="0.6" />
            {/* spire + pulsing beacon light */}
            <line x1="30" y1="4" x2="30" y2="1" stroke="#6E5335" strokeWidth="1.2" />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <circle cx="30" cy="1.5" r="2.6" fill="#FFE082" opacity="0.4" />
              <circle cx="30" cy="1.5" r="1.2" fill="#FFE082" />
            </g>
            {/* feet on the ground */}
            <rect x="9" y="54" width="9" height="1.8" rx="0.9" fill="#6E5335" />
            <rect x="42" y="54" width="9" height="1.8" rx="0.9" fill="#6E5335" />
          </g>
        )}
        {item.kind === "bigben" && (
          <g>
            {/* wider cast shadow for the tall tower (offset down-right) */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* Elizabeth Tower — stone shaft, clock near the top,
                dark slate spire. Lit left edge, shaded right side */}
            <rect x="20" y="14" width="20" height="40" fill={`url(#otto-stone-${uid})`} />
            <polygon points="40,14 44,17 44,54 40,54" fill="#7E8890" />
            <rect x="20" y="14" width="20" height="40" fill="none" stroke="#8A939B" strokeWidth="1" opacity="0.6" />
            <rect x="20.4" y="15" width="1.4" height="38" fill="#FFFFFF" opacity="0.22" />
            {/* stone quoins down both edges */}
            <g fill="#8A939B" opacity="0.75">
              <rect x="20" y="16" width="2.6" height="2.2" />
              <rect x="20" y="30" width="2.6" height="2.2" />
              <rect x="20" y="44" width="2.6" height="2.2" />
              <rect x="37.4" y="16" width="2.6" height="2.2" />
              <rect x="37.4" y="30" width="2.6" height="2.2" />
              <rect x="37.4" y="44" width="2.6" height="2.2" />
            </g>
            {/* slate spire + gold finial */}
            <path d="M19 14 L30 2 L41 14 Z" fill="#4A5560" />
            <path d="M30 2 L41 14 L37 14 L30 5 Z" fill="#37414B" opacity="0.8" />
            <path d="M22 12 L30 4.5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.25" />
            <circle cx="30" cy="2" r="1.3" fill="#E8B93C" />
            {/* clock face: cream dial, twelve ticks, seeded hands */}
            <circle cx="30" cy="24" r="8.5" fill="#FFF8E1" stroke="#37474F" strokeWidth="1.6" />
            <circle cx="30" cy="24" r="8.5" fill="none" stroke="#8A939B" strokeWidth="2.6" opacity="0.5" />
            <g stroke="#37474F" strokeWidth="1" strokeLinecap="round">
              <line x1="30" y1="16.4" x2="30" y2="17.8" />
              <line x1="30" y1="30.2" x2="30" y2="31.6" />
              <line x1="22.4" y1="24" x2="23.8" y2="24" />
              <line x1="36.2" y1="24" x2="37.6" y2="24" />
            </g>
            <line x1="30" y1="24" x2={30 + 4.5 * Math.sin(clockHrA)} y2={24 - 4.5 * Math.cos(clockHrA)} stroke="#37474F" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="30" y1="24" x2={30 + 6.5 * Math.sin(clockMinA)} y2={24 - 6.5 * Math.cos(clockMinA)} stroke="#37474F" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="30" cy="24" r="1.1" fill="#C94F3D" />
            <path d="M24.5 19.5 Q26.5 17.5 29 17" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
            {/* belfry slits below the clock */}
            <path d="M24 40 L24 35 Q24 33.5 26 33.5 Q28 33.5 28 35 L28 40 Z" fill="#37474F" />
            <path d="M32 40 L32 35 Q32 33.5 34 33.5 Q36 33.5 36 35 L36 40 Z" fill="#37474F" />
            <path d="M20 41.5 L40 41.5" stroke="#8A939B" strokeWidth="0.9" opacity="0.7" />
            {/* narrow windows + arched door + plinth */}
            <path d="M22.5 49 L22.5 45 Q22.5 43.5 24 43.5 Q25.5 43.5 25.5 45 L25.5 49 Z" fill="#FFE082" stroke="#8A939B" strokeWidth="0.7" />
            <path d="M34.5 49 L34.5 45 Q34.5 43.5 36 43.5 Q37.5 43.5 37.5 45 L37.5 49 Z" fill="#FFE082" stroke="#8A939B" strokeWidth="0.7" />
            <path d="M27 54 L27 46 Q27 43.8 30 43.8 Q33 43.8 33 46 L33 54 Z" fill="#5C3D1E" />
            <circle cx="31.8" cy="50" r="0.7" fill="#E8B93C" />
            <rect x="19" y="54" width="26" height="2" rx="1" fill="#9AA5AD" />
          </g>
        )}
        {item.kind === "redbus" && (
          <g>
            {/* wider cast shadow for the long bus */}
            <ellipse cx="33" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* red double-decker bus, side view — two decks of
                windows, destination board, spoked wheels */}
            <rect x="6" y="18" width="48" height="30" rx="3" fill="#C94F3D" />
            <rect x="50" y="18" width="4" height="30" rx="2" fill="#A92E2A" opacity="0.55" />
            <rect x="6" y="18" width="48" height="2.4" rx="1.2" fill="#E86A5A" opacity="0.7" />
            <rect x="6" y="18" width="48" height="30" rx="3" fill="none" stroke="#A92E2A" strokeWidth="1" opacity="0.6" />
            {/* upper-deck windows */}
            <g fill="#BFE3F2" stroke="#A92E2A" strokeWidth="0.8">
              <rect x="9" y="21" width="8" height="8" rx="1" />
              <rect x="19" y="21" width="8" height="8" rx="1" />
              <rect x="29" y="21" width="8" height="8" rx="1" />
              <rect x="39" y="21" width="8" height="8" rx="1" />
            </g>
            {/* lower-deck windows + door */}
            <g fill="#BFE3F2" stroke="#A92E2A" strokeWidth="0.8">
              <rect x="9" y="32" width="8" height="8" rx="1" />
              <rect x="19" y="32" width="8" height="8" rx="1" />
              <rect x="29" y="32" width="8" height="8" rx="1" />
            </g>
            <rect x="39" y="31" width="8" height="16" rx="1" fill="#A92E2A" opacity="0.6" />
            <rect x="40" y="32" width="6" height="7" rx="0.8" fill="#BFE3F2" />
            <path d="M43 39 L43 47" stroke="#E86A5A" strokeWidth="0.8" opacity="0.8" />
            {/* glass highlights */}
            <path d="M10 22 L14 22 M20 22 L24 22 M30 22 L34 22 M40 22 L44 22 M10 33 L14 33 M20 33 L24 33 M30 33 L34 33" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
            {/* destination board + headlight glow */}
            <rect x="47" y="19.5" width="6" height="3.4" rx="0.6" fill="#FFF8E1" />
            <path d="M48 21.2 L52 21.2" stroke="#37474F" strokeWidth="0.8" />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <circle cx="52.5" cy="43" r="2.4" fill="#FFE082" opacity="0.45" />
              <circle cx="52.5" cy="43" r="1.2" fill="#FFE082" />
            </g>
            {/* wheels with hubcaps */}
            <g>
              <circle cx="16" cy="49" r="5.5" fill="#37474F" />
              <circle cx="16" cy="49" r="2.6" fill="#C7CDD2" />
              <circle cx="15.2" cy="48.2" r="0.8" fill="#FFFFFF" opacity="0.8" />
              <circle cx="44" cy="49" r="5.5" fill="#37474F" />
              <circle cx="44" cy="49" r="2.6" fill="#C7CDD2" />
              <circle cx="43.2" cy="48.2" r="0.8" fill="#FFFFFF" opacity="0.8" />
            </g>
          </g>
        )}
        {item.kind === "phonebox" && (
          <g>
            {/* classic red telephone box — domed roof, TELEPHONE
                band, glazed door with white frames */}
            <rect x="22" y="14" width="16" height="40" fill="#C94F3D" />
            <rect x="36" y="14" width="2" height="40" fill="#A92E2A" opacity="0.6" />
            <rect x="22.4" y="15" width="1.2" height="38" fill="#FFFFFF" opacity="0.18" />
            {/* domed roof + crown */}
            <path d="M22 14 Q30 8 38 14 Z" fill="#A92E2A" />
            <path d="M24 13 Q30 9.5 36 13" fill="none" stroke="#E86A5A" strokeWidth="1" opacity="0.6" />
            <circle cx="30" cy="11" r="1.6" fill="#E8B93C" />
            {/* sign band */}
            <rect x="22" y="15.5" width="16" height="3.6" fill="#FFF8E1" />
            <path d="M24 17.3 L36 17.3" stroke="#37474F" strokeWidth="1" strokeDasharray="1.6 1.2" />
            {/* glazed door: three rows of panes */}
            <g fill="#BFE3F2" stroke="#FFF8E1" strokeWidth="0.9">
              <rect x="24" y="21" width="12" height="7" rx="0.6" />
              <rect x="24" y="29.5" width="12" height="7" rx="0.6" />
              <rect x="24" y="38" width="12" height="7" rx="0.6" />
            </g>
            <path d="M25 22 L30 28 M25 30.5 L30 36.5 M25 39 L30 45" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
            <circle cx="34.5" cy="41.5" r="0.9" fill="#E8B93C" />
            {/* base plinth + step */}
            <rect x="22" y="50" width="16" height="4" fill="#A92E2A" />
            <rect x="20.5" y="54" width="19" height="1.8" rx="0.9" fill="#7E8890" />
          </g>
        )}
        {item.kind === "fairycastle" && (
          <g>
            {/* wider cast shadow for the castle */}
            <ellipse cx="34" cy="55.5" rx="26" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* fairytale castle on its crag — cream keep, blue cone
                roofs, turrets, battlements, warm-lit windows */}
            <polygon points="8,56 12,48 48,48 52,56" fill="#8A9BA8" />
            <polygon points="44,48 48,48 52,56 46,56" fill="#6E7E8C" opacity="0.8" />
            <path d="M12 48 L16 52 M20 48 L24 52 M36 48 L40 52" stroke="#5F748C" strokeWidth="0.8" opacity="0.6" />
            {/* left + right turrets */}
            <rect x="12" y="26" width="8" height="24" fill="#F5EDD8" />
            <rect x="40" y="26" width="8" height="24" fill="#F5EDD8" />
            <rect x="46" y="26" width="2" height="24" fill="#D9C49A" opacity="0.7" />
            <path d="M11 26 L16 16 L21 26 Z" fill={roof} />
            <path d="M39 26 L44 16 L49 26 Z" fill={roof} />
            <path d="M16 16 L21 26 L18.5 26 L16 19 Z" fill="#2C5F87" opacity="0.6" />
            <path d="M44 16 L49 26 L46.5 26 L44 19 Z" fill="#2C5F87" opacity="0.6" />
            <circle cx="16" cy="15.5" r="1" fill="#E8B93C" />
            <circle cx="44" cy="15.5" r="1" fill="#E8B93C" />
            {/* central keep + battlements */}
            <rect x="22" y="22" width="16" height="28" fill="#F5EDD8" />
            <rect x="36" y="22" width="2" height="28" fill="#D9C49A" opacity="0.7" />
            <rect x="22.4" y="23" width="1.2" height="26" fill="#FFFFFF" opacity="0.25" />
            <g fill="#F5EDD8">
              <rect x="22" y="19.5" width="3" height="2.5" />
              <rect x="27" y="19.5" width="3" height="2.5" />
              <rect x="32" y="19.5" width="3" height="2.5" />
              <rect x="35.5" y="19.5" width="2.5" height="2.5" />
            </g>
            {/* tall central tower + blue spire + waving flag */}
            <rect x="27" y="10" width="6" height="10" fill="#F5EDD8" />
            <path d="M26 10 L30 2 L34 10 Z" fill={roof} />
            <path d="M30 2 L34 10 L32 10 L30 5 Z" fill="#2C5F87" opacity="0.6" />
            <line x1="30" y1="2" x2="30" y2="0.5" stroke="#37474F" strokeWidth="0.9" />
            <g className="otto-amb-flag" style={pulseStyle}>
              <path d="M30 0.8 L35 2.2 L30 3.6 Z" fill={theme?.accent ?? "#D65F4F"} />
            </g>
            {/* warm-lit arched windows */}
            <g fill="#FFE082" stroke="#8A7A52" strokeWidth="0.7">
              <path d="M14 34 L14 30 Q14 28.5 16 28.5 Q18 28.5 18 30 L18 34 Z" />
              <path d="M42 34 L42 30 Q42 28.5 44 28.5 Q46 28.5 46 30 L46 34 Z" />
              <path d="M25 32 L25 28 Q25 26.5 27 26.5 Q29 26.5 29 28 L29 32 Z" />
              <path d="M31 32 L31 28 Q31 26.5 33 26.5 Q35 26.5 35 28 L35 32 Z" />
              <path d="M25 42 L25 38 Q25 36.5 27 36.5 Q29 36.5 29 38 L29 42 Z" />
              <path d="M31 42 L31 38 Q31 36.5 33 36.5 Q35 36.5 35 38 L35 42 Z" />
            </g>
            <path d="M16 28.5 L16 34 M44 28.5 L44 34 M27 26.5 L27 32 M33 26.5 L33 32 M27 36.5 L27 42 M33 36.5 L33 42" stroke="#8A7A52" strokeWidth="0.6" />
            {/* arched door */}
            <path d="M27 50 L27 44 Q27 42 30 42 Q33 42 33 44 L33 50 Z" fill="#8B5A2B" />
            <circle cx="31.8" cy="47" r="0.7" fill="#E8B93C" />
          </g>
        )}
        {item.kind === "dutchwindmill" && (
          <g>
            {/* wider cast shadow for the tall mill */}
            <ellipse cx="34" cy="55.5" rx="24" ry="3" fill={`url(#otto-dshadow-${uid})`} />
            {/* smock windmill — tapered plank body, cap, and four
                lattice sails turning slowly around the hub */}
            <path d="M20 54 L24 20 L36 20 L40 54 Z" fill="#7A5A3A" />
            <path d="M36 20 L40 54 L36.5 54 L34 20 Z" fill="#5C3D1E" opacity="0.55" />
            <path d="M20 54 L24 20" stroke="#C9A877" strokeWidth="1" opacity="0.5" />
            {/* plank seams across the tapered body */}
            <path d="M21.2 47 L38.8 47 M22 40 L38 40 M22.8 33 L37.2 33 M23.5 26 L36.5 26" stroke="#5C3D1E" strokeWidth="0.8" opacity="0.6" />
            {/* cap */}
            <path d="M24 20 L30 12 L36 20 Z" fill="#5C3D1E" />
            <path d="M30 12 L36 20 L33.5 20 L30 14 Z" fill="#4A2F16" opacity="0.7" />
            {/* four lattice sails, turning slowly (spin-slow is
                centred on the sails' own box, i.e. the hub) */}
            <g className="otto-amb-spin-slow" style={spinStyle}>
              <g stroke="#8B5A2B" strokeWidth="1.1">
                <line x1="30" y1="16" x2="30" y2="2" />
                <line x1="30" y1="16" x2="44" y2="16" />
                <line x1="30" y1="16" x2="30" y2="30" />
                <line x1="30" y1="16" x2="16" y2="16" />
              </g>
              <g fill="#F2E3C6" stroke="#8B5A2B" strokeWidth="0.8">
                <rect x="30.5" y="3" width="4.5" height="11" rx="0.6" />
                <rect x="32" y="16.5" width="11" height="4.5" rx="0.6" />
                <rect x="25" y="18" width="4.5" height="11" rx="0.6" />
                <rect x="17" y="11" width="11" height="4.5" rx="0.6" />
              </g>
              <g stroke="#8B5A2B" strokeWidth="0.6" opacity="0.7">
                <path d="M30.5 6 L35 6 M30.5 9 L35 9 M30.5 12 L35 12" />
                <path d="M35 16.5 L35 21 M38 16.5 L38 21 M41 16.5 L41 21" />
                <path d="M25 20 L29.5 20 M25 23 L29.5 23 M25 26 L29.5 26" />
                <path d="M20 11 L20 15.5 M23 11 L23 15.5 M26 11 L26 15.5" />
              </g>
            </g>
            {/* hub cap */}
            <circle cx="30" cy="16" r="2" fill="#5C3D1E" />
            <circle cx="29.4" cy="15.4" r="0.6" fill="#C9A877" />
            {/* door + windows */}
            <path d="M27 54 L27 46 Q27 44 30 44 Q33 44 33 46 L33 54 Z" fill="#4A2F16" />
            <rect x="25.5" y="36" width="4" height="4" rx="0.6" fill="#FFE082" stroke="#5C3D1E" strokeWidth="0.7" />
            <rect x="31" y="30" width="4" height="4" rx="0.6" fill="#FFE082" stroke="#5C3D1E" strokeWidth="0.7" />
            <rect x="24.5" y="28" width="3.4" height="3.4" rx="0.6" fill="#FFE082" stroke="#5C3D1E" strokeWidth="0.7" />
          </g>
        )}
        {item.kind === "canalhouse" && (
          <g>
            {/* narrow gabled canal house — stepped gable, hoist
                beam, stacked windows, a neighbour's sliver */}
            <rect x="44" y="28" width="10" height="26" fill="#D9C49A" />
            <path d="M44 28 L49 22 L54 28 Z" fill="#8A4436" />
            <rect x="47" y="34" width="4" height="5" rx="0.6" fill="#FFE082" opacity="0.8" />
            <rect x="47" y="43" width="4" height="5" rx="0.6" fill="#BFE3F2" opacity="0.8" />
            {/* stepped gable */}
            <rect x="22" y="16" width="16" height="4" fill={wall} />
            <rect x="24" y="12" width="12" height="4" fill={wall} />
            <rect x="26" y="8" width="8" height="4" fill={wall} />
            <rect x="26" y="8" width="8" height="1.2" fill="#FFFFFF" opacity="0.3" />
            {/* hoist beam + hook */}
            <rect x="28" y="5.5" width="4" height="1.6" rx="0.6" fill="#5C3D1E" />
            <path d="M30 7.1 L30 9.5 Q30 10.8 31.2 10.8" fill="none" stroke="#37474F" strokeWidth="0.9" />
            {/* body + shaded right side */}
            <rect x="20" y="20" width="20" height="34" fill={wall} />
            <polygon points="40,20 42.5,22 42.5,54 40,54" fill={wallSide} />
            <rect x="20.4" y="21" width="1.2" height="32" fill="#FFFFFF" opacity="0.22" />
            {/* stacked windows, some warm-lit */}
            <g stroke="#8A7A52" strokeWidth="0.8">
              <rect x="23" y="23" width="5" height="6" rx="0.6" fill="#FFE082" />
              <rect x="32" y="23" width="5" height="6" rx="0.6" fill="#BFE3F2" />
              <rect x="23" y="32" width="5" height="6" rx="0.6" fill="#BFE3F2" />
              <rect x="32" y="32" width="5" height="6" rx="0.6" fill="#FFE082" />
              <rect x="23" y="41" width="5" height="6" rx="0.6" fill="#FFE082" />
              <rect x="32" y="41" width="5" height="6" rx="0.6" fill="#BFE3F2" />
            </g>
            <path d="M25.5 23 L25.5 29 M34.5 23 L34.5 29 M25.5 32 L25.5 38 M34.5 32 L34.5 38 M25.5 41 L25.5 47 M34.5 41 L34.5 47" stroke="#8A7A52" strokeWidth="0.6" />
            {/* door + steps */}
            <rect x="27" y="48" width="6" height="6" rx="0.8" fill="#3E6FA8" />
            <circle cx="31.8" cy="51" r="0.6" fill="#E8B93C" />
            <rect x="25.5" y="54" width="9" height="1.8" rx="0.9" fill="#9AA5AD" />
          </g>
        )}
        {item.kind === "bicycle" && (
          <g>
            {/* a bicycle leaning by the canal — two spoked wheels,
                a diamond frame, a basket of flowers up front */}
            <g fill="none" stroke="#37474F" strokeWidth="1.6">
              <circle cx="18" cy="44" r="9" />
              <circle cx="42" cy="44" r="9" />
            </g>
            <g stroke="#8B8F94" strokeWidth="0.8" opacity="0.8">
              <path d="M18 35 L18 53 M9 44 L27 44 M11.6 37.6 L24.4 50.4 M24.4 37.6 L11.6 50.4" />
              <path d="M42 35 L42 53 M33 44 L51 44 M35.6 37.6 L48.4 50.4 M48.4 37.6 L35.6 50.4" />
            </g>
            {/* diamond frame in the theme's accent */}
            <g stroke={theme?.accent ?? "#D96C3F"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d="M18 44 L27 31 L41 31 L42 44 L30 44 L27 31" />
              <path d="M27 31 L30 44" />
            </g>
            {/* seat + handlebar + grips */}
            <ellipse cx="25" cy="29.5" rx="3.4" ry="1.4" fill="#37474F" />
            <path d="M41 31 L43 26 L47 26" fill="none" stroke="#37474F" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="47" cy="26" r="1.2" fill="#37474F" />
            {/* pedals + crank */}
            <circle cx="30" cy="44" r="1.6" fill="#37474F" />
            <path d="M30 44 L26.5 48 M30 44 L33.5 40" stroke="#37474F" strokeWidth="1.2" strokeLinecap="round" />
            <rect x="25" y="48" width="3.4" height="1.4" rx="0.6" fill="#37474F" />
            {/* front basket with tulips */}
            <path d="M44 30 L52 30 L50.5 37 L45.5 37 Z" fill="#B08D5F" />
            <path d="M45 32.5 L51 32.5" stroke="#8B5A2B" strokeWidth="0.7" opacity="0.7" />
            <g>
              <circle cx="46" cy="28.5" r="1.6" fill="#D64541" />
              <circle cx="48.5" cy="27.5" r="1.6" fill="#E8B93C" />
              <circle cx="51" cy="28.5" r="1.6" fill="#E87AA0" />
              <path d="M46 30 L46 28.5 M48.5 30 L48.5 27.5 M51 30 L51 28.5" stroke={leafDark} strokeWidth="0.8" />
            </g>
            {/* hubs */}
            <circle cx="18" cy="44" r="1.4" fill="#C7CDD2" />
            <circle cx="42" cy="44" r="1.4" fill="#C7CDD2" />
          </g>
        )}
        {item.kind === "bluedome" && (
          <g>
            {/* whitewashed Santorini church — white cube, blue dome
                on its drum, blue door, a bell arch, bougainvillaea */}
            <rect x="14" y="30" width="32" height="24" fill="#FFFFFF" />
            <rect x="42" y="30" width="4" height="24" fill="#D9DEE3" />
            <rect x="14.4" y="31" width="1.4" height="22" fill="#FFFFFF" opacity="0.6" />
            <rect x="14" y="30" width="32" height="24" fill="none" stroke="#C9D6DF" strokeWidth="0.8" opacity="0.7" />
            {/* drum + blue dome + cross */}
            <rect x="25" y="22" width="10" height="8" fill="#FFFFFF" />
            <rect x="33" y="22" width="2" height="8" fill="#D9DEE3" />
            <path d="M23 22 A7 7 0 0 1 37 22 Z" fill="#2E6FB4" />
            <path d="M30 15 L37 22 L34 22 A4.5 4.5 0 0 0 30 17.5 Z" fill="#245A94" opacity="0.7" />
            <ellipse cx="26.5" cy="18.5" rx="2.2" ry="1.4" fill="#FFFFFF" opacity="0.4" transform="rotate(-30 26.5 18.5)" />
            <path d="M30 15 L30 11.5 M27.5 13 L32.5 13" stroke="#37474F" strokeWidth="1" strokeLinecap="round" />
            {/* bell arch on the right */}
            <rect x="44" y="18" width="6" height="12" fill="#FFFFFF" />
            <path d="M45 24 L45 21 Q45 19.5 47 19.5 Q49 19.5 49 21 L49 24 Z" fill="#7FB0D9" />
            <circle cx="47" cy="22.5" r="1.1" fill="#E8B93C" />
            <path d="M44 18 L50 18 L47 15.5 Z" fill="#FFFFFF" />
            {/* arched blue door + steps */}
            <path d="M26 54 L26 42 Q26 39.5 30 39.5 Q34 39.5 34 42 L34 54 Z" fill="#2E6FB4" />
            <path d="M28 42 Q28 40.5 30 40.5 Q32 40.5 32 42 L32 54 L28 54 Z" fill="#245A94" opacity="0.6" />
            <circle cx="32.4" cy="48" r="0.7" fill="#E8B93C" />
            <rect x="24" y="54" width="12" height="1.8" rx="0.9" fill="#EDE6D4" />
            {/* small windows with blue shutters */}
            <rect x="17.5" y="38" width="4.5" height="6" rx="0.8" fill="#BFE3F2" stroke="#2E6FB4" strokeWidth="0.8" />
            <rect x="38.5" y="38" width="4.5" height="6" rx="0.8" fill="#BFE3F2" stroke="#2E6FB4" strokeWidth="0.8" />
            <path d="M19.7 38 L19.7 44 M40.7 38 L40.7 44" stroke="#2E6FB4" strokeWidth="0.7" />
            {/* bougainvillaea spilling down the left wall */}
            <g fill="#E87AA0">
              <circle cx="15" cy="32" r="1.8" />
              <circle cx="18" cy="35" r="1.5" />
              <circle cx="15.5" cy="38" r="1.6" />
              <circle cx="19" cy="40.5" r="1.3" />
              <circle cx="16.5" cy="43" r="1.4" />
            </g>
            <path d="M15 32 Q18 36 16 43" fill="none" stroke={leafDark} strokeWidth="0.8" opacity="0.7" />
          </g>
        )}
        {item.kind === "bee" && (
          <g className="otto-amb-bob" style={flutterStyle}>
            {/* busy bee — striped body, translucent wings, no shadow */}
            <ellipse cx="26" cy="24" rx="5" ry="3.4" fill="#FFFFFF" opacity="0.65" transform="rotate(-24 26 24)" />
            <ellipse cx="33" cy="22.5" rx="4.4" ry="3" fill="#FFFFFF" opacity="0.55" transform="rotate(-14 33 22.5)" />
            <ellipse cx="30" cy="30" rx="7.5" ry="5.5" fill="#E8B93C" />
            <path d="M26 25 Q28.5 30 26 35 M32 24.5 Q34.5 30 32 35.5" stroke="#37474F" strokeWidth="2.4" fill="none" opacity="0.9" />
            <ellipse cx="27" cy="27.5" rx="3" ry="1.6" fill="#FFF3C4" opacity="0.8" />
            <circle cx="37" cy="29" r="2.6" fill="#37474F" />
            <circle cx="37.8" cy="28.4" r="0.6" fill="#FFFFFF" />
            <path d="M36 26.5 Q37 24.5 38.5 24 M38 27 Q39.5 25.5 41 25.5" fill="none" stroke="#37474F" strokeWidth="0.8" strokeLinecap="round" />
            <path d="M22.5 30 L19.5 31.5 L22.5 33 Z" fill="#37474F" />
            {/* dotted flight trail behind it */}
            <g fill="#37474F" opacity="0.3">
              <circle cx="15" cy="33" r="0.9" />
              <circle cx="11" cy="35" r="0.7" />
              <circle cx="7.5" cy="37" r="0.5" />
            </g>
          </g>
        )}
        {item.kind === "fallingleaf" && (
          <g>
            {/* three leaves drifting down on their own beats */}
            <g transform="translate(16 22) rotate(-20)">
              <g className="otto-amb-bob" style={pulseStyle}>
                <path d="M0 -6 Q4 -2 0 6 Q-4 -2 0 -6 Z" fill="#D97E4A" />
                <path d="M0 -5 L0 5" stroke="#A85F33" strokeWidth="0.8" />
                <path d="M0 -2 L2 -3.5 M0 1 L-2 -0.5" stroke="#A85F33" strokeWidth="0.6" />
              </g>
            </g>
            <g transform="translate(33 38) rotate(15)">
              <g className="otto-amb-bob" style={swayStyle}>
                <path d="M0 -7 Q4.5 -2 0 7 Q-4.5 -2 0 -7 Z" fill="#E8B93C" />
                <path d="M0 -6 L0 6" stroke="#B98F1F" strokeWidth="0.8" />
                <path d="M0 -2 L2.5 -4 M0 1.5 L-2.5 -0.5" stroke="#B98F1F" strokeWidth="0.6" />
              </g>
            </g>
            <g transform="translate(45 17) rotate(-10)">
              <g className="otto-amb-bob" style={bobStyle}>
                <path d="M0 -5 Q3.5 -1.5 0 5 Q-3.5 -1.5 0 -5 Z" fill="#C65A52" />
                <path d="M0 -4 L0 4" stroke="#9E4238" strokeWidth="0.7" />
              </g>
            </g>
          </g>
        )}
        {item.kind === "balloon" && (
          <g>
            {/* a bunch of balloons on strings, bobbing gently over a
                little sandbag weight — no big shadow: it floats */}
            <ellipse cx="31" cy="55" rx="6" ry="1.4" fill={`url(#otto-dshadow-${uid})`} />
            <g className="otto-amb-bob" style={pulseStyle}>
              <ellipse cx="20" cy="16" rx="6" ry="7.5" fill={balloonCols[0]} />
              <ellipse cx="30" cy="10" rx="6" ry="7.5" fill={balloonCols[1]} />
              <ellipse cx="40" cy="16" rx="6" ry="7.5" fill={balloonCols[2]} />
              <ellipse cx="17.8" cy="13" rx="1.8" ry="2.6" fill="#FFFFFF" opacity="0.45" />
              <ellipse cx="27.8" cy="7" rx="1.8" ry="2.6" fill="#FFFFFF" opacity="0.45" />
              <ellipse cx="37.8" cy="13" rx="1.8" ry="2.6" fill="#FFFFFF" opacity="0.45" />
              <path d="M20 23.5 L18.5 26 L21.5 26 Z M30 17.5 L28.5 20 L31.5 20 Z M40 23.5 L38.5 26 L41.5 26 Z" fill={balloonCols[0]} opacity="0.85" />
              <path d="M20 26 Q24 38 29 50 M30 20 Q30 34 30 50 M40 26 Q36 38 31 50" fill="none" stroke="#8B8F94" strokeWidth="0.9" />
            </g>
            {/* sandbag weight holding the strings down */}
            <path d="M25 50 Q25 47 30 47 Q35 47 35 50 L34 54 L26 54 Z" fill="#D9C49A" stroke="#B09A6B" strokeWidth="0.8" />
            <path d="M28 47.5 Q30 46 32 47.5" fill="none" stroke="#8B5A2B" strokeWidth="1" />
          </g>
        )}
        {item.kind === "puddle" && (
          <g>
            {/* a flat reflective puddle — a hollow like the pond, so
                no ground shadow; ripples pulse softly */}
            <ellipse cx="30" cy="44" rx="24" ry="9" fill={waterDark} opacity="0.35" />
            <ellipse cx="30" cy="43" rx="22" ry="8" fill={`url(#otto-water-${uid})`} />
            <ellipse cx="30" cy="43" rx="22" ry="8" fill="none" stroke={waterDark} strokeWidth="1" opacity="0.5" />
            <ellipse cx="23" cy="40" rx="9" ry="3" fill="#FFFFFF" opacity="0.4" />
            <ellipse cx="36" cy="45.5" rx="7" ry="2.4" fill={waterDark} opacity="0.3" />
            <g className="otto-amb-pulse-soft" style={pulseStyle}>
              <ellipse cx="30" cy="43" rx="12" ry="3.6" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.6" />
              <ellipse cx="30" cy="43" rx="6" ry="1.8" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.5" />
              <path d="M14 43 q4 -1.5 8 0 M38 45 q4 -1.5 8 0" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
            </g>
            {/* a couple of bright sparkles on the water */}
            <g fill="#FFFFFF" opacity="0.9">
              <path d="M18 41 l0.5 1.1 1.1 0.5 -1.1 0.5 -0.5 1.1 -0.5 -1.1 -1.1 -0.5 1.1 -0.5 Z" />
              <path d="M41 40 l0.4 0.9 0.9 0.4 -0.9 0.4 -0.4 0.9 -0.4 -0.9 -0.9 -0.4 0.9 -0.4 Z" />
            </g>
          </g>
        )}
        {item.kind === "picnicblanket" && (
          <g>
            <defs>
              <clipPath id={`otto-blanket-${uid}`}>
                <polygon points="10,40 50,40 54,54 6,54" />
              </clipPath>
            </defs>
            {/* small checkered blanket lying flat, with a book + apple */}
            <polygon points="10,40 50,40 54,54 6,54" fill="#FFF8E1" />
            <g clipPath={`url(#otto-blanket-${uid})`}>
              <g fill="#4B9660">
                <rect x="6" y="40" width="8" height="7" />
                <rect x="22" y="40" width="8" height="7" />
                <rect x="38" y="40" width="8" height="7" />
                <rect x="14" y="47" width="8" height="7" />
                <rect x="30" y="47" width="8" height="7" />
                <rect x="46" y="47" width="8" height="7" />
              </g>
              <g fill="#4B9660" opacity="0.22">
                <rect x="14" y="40" width="8" height="7" />
                <rect x="30" y="40" width="8" height="7" />
                <rect x="46" y="40" width="8" height="7" />
                <rect x="6" y="47" width="8" height="7" />
                <rect x="22" y="47" width="8" height="7" />
                <rect x="38" y="47" width="8" height="7" />
              </g>
            </g>
            <polygon points="10,40 50,40 54,54 6,54" fill="none" stroke="#376F48" strokeWidth="1" opacity="0.6" />
            {/* an open book + an apple resting on the blanket */}
            <g transform="rotate(-6 22 46)">
              <rect x="16" y="43" width="11" height="7" rx="1" fill="#FFFFFF" stroke="#C9D6DF" strokeWidth="0.7" />
              <line x1="21.5" y1="43" x2="21.5" y2="50" stroke="#C9D6DF" strokeWidth="0.8" />
              <path d="M17.5 45 L20 45 M17.5 47 L20 47 M23 45 L25.5 45 M23 47 L25.5 47" stroke="#8B8F94" strokeWidth="0.6" />
            </g>
            <circle cx="40" cy="47" r="3" fill="#D64541" />
            <circle cx="39.2" cy="46.2" r="0.8" fill="#FFFFFF" opacity="0.8" />
            <path d="M40 44 Q41 42.5 42.5 42.5" stroke={leafDark} strokeWidth="1" fill="none" strokeLinecap="round" />
            <path d="M7 53 L6 49 M53 53 L54 49" stroke={leaf} strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}
        {item.kind === "washingline" && (
          <g>
            {/* two posts with finials */}
            <rect x="6" y="16" width="3.4" height="40" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <rect x="50.6" y="16" width="3.4" height="40" rx="1.5" fill={`url(#otto-wood-${uid})`} />
            <rect x="8.6" y="17" width="1" height="38" rx="0.5" fill="#5C3D1E" opacity="0.5" />
            <rect x="53" y="17" width="1" height="38" rx="0.5" fill="#5C3D1E" opacity="0.5" />
            <circle cx="7.7" cy="15" r="1.8" fill="#8B5A2B" />
            <circle cx="52.3" cy="15" r="1.8" fill="#8B5A2B" />
            {/* sagging line + laundry, swaying gently */}
            <path d="M7.7 17 Q30 29 52.3 17" fill="none" stroke="#8B8F94" strokeWidth="1.2" />
            <g className="otto-amb-awning" style={swayStyle}>
              {/* a shirt */}
              <path d="M13 19.5 L23 21.5 L23 25 L20.5 25 L20.5 33 L15.5 33 L15.5 25 L13 25 Z" fill="#3E7FB4" />
              <path d="M18 21 L18 33" stroke="#2C5F87" strokeWidth="0.8" opacity="0.6" />
              <path d="M15.5 27 L20.5 27" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.5" />
              <rect x="14.5" y="18.5" width="1.4" height="2.4" rx="0.5" fill="#D9A85F" />
              <rect x="20" y="19.5" width="1.4" height="2.4" rx="0.5" fill="#D9A85F" />
            </g>
            <g className="otto-amb-awning" style={pulseStyle}>
              {/* a sock */}
              <path d="M27 22.5 L31 22.5 L31 29 L34.5 29 L34.5 32.5 L27 32.5 Z" fill="#D64541" />
              <path d="M27 26.5 L31 26.5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.7" />
              <rect x="28" y="21.5" width="1.4" height="2.4" rx="0.5" fill="#D9A85F" />
            </g>
            <g className="otto-amb-awning" style={bobStyle}>
              {/* a striped towel */}
              <rect x="39" y="21" width="10" height="12" rx="1" fill="#E8B93C" />
              <path d="M39 25 L49 25 M39 28.5 L49 28.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" />
              <rect x="39" y="21" width="10" height="12" rx="1" fill="none" stroke="#B98F1F" strokeWidth="0.7" />
              <rect x="40.5" y="20" width="1.4" height="2.4" rx="0.5" fill="#D9A85F" />
              <rect x="46" y="20" width="1.4" height="2.4" rx="0.5" fill="#D9A85F" />
            </g>
            {/* laundry basket on the ground */}
            <path d="M24 50 L36 50 L34.5 56 L25.5 56 Z" fill="#B08D5F" />
            <path d="M34 50 L34.5 56 L33 56 L32.5 50 Z" fill="#6B4423" opacity="0.45" />
            <path d="M25 52.5 L35 52.5" stroke="#8B5A2B" strokeWidth="0.8" opacity="0.6" />
            <path d="M26 50 Q28 47.5 30 50 Q32 47.5 34 50" fill="#FFF8E1" stroke="#C9D6DF" strokeWidth="0.7" />
          </g>
        )}
      </svg>
    </div>
  );
}

/* ---------- layered scene background (drawn in code) ---------- */

/**
 * A rich illustrated backdrop for the crowd: sky with sun, clouds and
 * birds; rolling hills; a distant band per theme (park tree line with
 * cottages, town skyline with a clock tower, harbour sea with
 * sailboats and a lighthouse, market rooftops with bunting); a
 * textured ground plane with meadow patches; and the winding dirt
 * paths supplied by the scene (`scene.paths` — drawn only when
 * present), plus short branch spurs joining them. The ground itself
 * is rich per theme (see GROUND RICHNESS in useOttoBackground):
 * multi-tone washes, paving slabs, boardwalks, mats, flower beds,
 * ponds and real shade under the scene's own trees. All decoration
 * positions are seeded from the dateKey, so
 * the same day always paints the same picture — but the scene data
 * itself (figures, decor, clue) is untouched.
 *
 * Two layers, sharing one seeded layout via useOttoBackground:
 * SceneGroundLayer (sky, sun, ground, paths, texture — static, so
 * figures stay planted on it) paints first, and SceneFarLayer
 * (clouds, birds, hills, distant band, haze) paints above it and is
 * shifted slightly against the pan (parallax — see OttoGameInner),
 * so the distance lags the foreground.
 *
 * Everything is sized from WORLD_W / WORLD_H, never hardcoded to one
 * world size: `S` scales decorative shapes so the art keeps its
 * proportions on the 3200x2000 world.
 */

/* ---------- 3D depth helpers ---------- */

/** 0 at the horizon (far) → 1 at the bottom edge (near). Everything
    above the horizon is at the horizon's distance. */
function depthT(y: number): number {
  const horizon = WORLD_H * 0.3;
  return Math.min(1, Math.max(0, (y - horizon) / (WORLD_H - horizon)));
}

/** Decor/prop scale by depth: 0.9× far → 1.15× near (same range
    the figures use, so props and the crowd share one perspective).
    The far floor is 0.9, not 0.8 — nothing in the scene ever
    shrinks small enough to turn into an unreadable speck. */
function depthScaleAt(y: number): number {
  return 0.9 + 0.25 * depthT(y);
}

/** Opacity fade for far elements: slightly softer near the
    horizon, full strength in the foreground. The floor is 0.78,
    not 0.65 — the far ground and props stay colourful and
    readable instead of washing out to a pale haze. */
function depthFadeAt(y: number): number {
  return 0.78 + 0.22 * depthT(y);
}

/** Sample a Catmull-Rom spline through `points` — dense samples
    along the centreline, so a ribbon can be built around it. */
function sampleSpline(
  points: { x: number; y: number }[],
  stepsPerSeg = 10
): { x: number; y: number }[] {
  if (points.length < 2) return [];
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    // Catmull-Rom -> cubic Bezier control points
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    for (let sIdx = 0; sIdx < stepsPerSeg; sIdx++) {
      const t = sIdx / stepsPerSeg;
      const mt = 1 - t;
      out.push({
        x: mt * mt * mt * p1.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * p2.x,
        y: mt * mt * mt * p1.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * p2.y,
      });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** A path ribbon whose width tapers with depth: narrow where it
    recedes toward the horizon, wide in the foreground. `widthAt(y)`
    gives the full width at a given world y. Returns an SVG polygon
    path string (flat ends — paths run edge to edge, so the world
    boundary clips them). */
function taperedRibbon(
  points: { x: number; y: number }[],
  widthAt: (y: number) => number
): string {
  const samples = sampleSpline(points);
  if (samples.length < 2) return "";
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const hw = widthAt(p.y) / 2;
    left.push(`${(p.x - ty * hw).toFixed(1)} ${(p.y + tx * hw).toFixed(1)}`);
    right.push(`${(p.x + ty * hw).toFixed(1)} ${(p.y - tx * hw).toFixed(1)}`);
  }
  return `M${left.join(" L")} L${right.reverse().join(" L")} Z`;
}

/** Four related ground tones per theme (original palette, kept
    close to each theme's ground colour) — the rich ground wash
    picks from these so no theme reads as one flat colour. Index 3
    is the theme's "accent earth" tone (pale meadow / dusty plaza /
    sandy shore / sun-baked earth). */
const GROUND_TONES: Record<string, string[]> = {
  park: ["#A9C97F", "#5A8F58", "#82AD60", "#C2D9A4"],
  eiffel: ["#A9C97F", "#64945A", "#8AB874", "#C2D9A4"],
  bigben: ["#A9C49A", "#64855C", "#8AA87E", "#C9D9B8"],
  neuschwanstein: ["#A9C97F", "#578A52", "#7FB874", "#C2D9A4"],
  amsterdam: ["#B5CD9A", "#6E8F5C", "#9AB884", "#C9D9A8"],
  santorini: ["#EDE6D4", "#B8A888", "#D9CDB4", "#F5F0E0"],
  square: ["#C4A08C", "#8A6656", "#A87E6E", "#D8B49A"],
  colosseum: ["#DCC9A0", "#A68F6A", "#C9B28A", "#E8D8AE"],
  pyramids: ["#E8D29A", "#B3945C", "#D9B878", "#F0DDA8"],
  petra: ["#DEAA86", "#A86E52", "#C98A6A", "#E8B894"],
  cappadocia: ["#DCC39A", "#A8845A", "#C9A06E", "#E8D0A4"],
  tablemountain: ["#A8BFA4", "#74896E", "#8FA88A", "#BCCFA8"],
  harbour: ["#DCCFA6", "#A08A66", "#C4B28A", "#E8D9B0"],
  tajmahal: ["#A9C97F", "#648A55", "#8FB46B", "#D9D2C0"],
  greatwall: ["#A9C97F", "#64804E", "#8AA86B", "#C4A878"],
  kyoto: ["#A9C97F", "#648A55", "#8FB46B", "#F2C6D4"],
  bali: ["#A9C97F", "#648A55", "#8FB46B", "#E8D9B0"],
  angkor: ["#93B06B", "#55703F", "#7A9A5E", "#B89A6B"],
  market: ["#D9B078", "#9C6B42", "#C08A5A", "#E8C88F"],
  machu: ["#A3C07F", "#648548", "#86AC68", "#C2D9A4"],
  rio: ["#F2E6B8", "#C9B078", "#E0D09A", "#F7ECC8"],
  chichen: ["#A3C07F", "#648548", "#86AC68", "#B8A078"],
  burj: ["#EBDDB8", "#B8A078", "#D9C49A", "#F2E6C0"],
  alps: ["#F5F8FA", "#B8C4CC", "#DCE6EC", "#FFFFFF"],
  sagrada: ["#D3C5A6", "#96856B", "#B9A98C", "#E0D2B2"],
  banff: ["#A9CF8F", "#5E8A57", "#7FA86B", "#C2D9A4"],
  grandpalace: ["#DCC79A", "#9C8258", "#C4A878", "#EBD9A8"],
  halong: ["#BCC8B2", "#7A8870", "#9AA88E", "#D9C9A8"],
  gyeongbokgung: ["#C4CBA8", "#87906A", "#A8B08A", "#F2D7D5"],
  milford: ["#93B584", "#55704A", "#6B8A5E", "#A8C49A"],
  tigersnest: ["#A8C48F", "#668754", "#8FB273", "#C9D9A8"],
  sigiriya: ["#9CC184", "#578549", "#7FB068", "#B5D19A"],
  bagan: ["#D9C48A", "#A8844C", "#C4A05E", "#E8D9A8"],
  mara: ["#D9C67E", "#A8894A", "#C2A55E", "#E8D9A0"],
  iguazu: ["#7FB069", "#3A7044", "#5E9A5C", "#A8CC8A"],
  dubrovnik: ["#CDBFA2", "#96836A", "#B7A88E", "#D8C9A8"],
  banaue: ["#A9C97F", "#55874A", "#7FB865", "#C2D9A4"],
  petronas: ["#B5C69A", "#6E8A52", "#9DB87A", "#D8E0B8"],
  marinabay: ["#BCC6C2", "#7A8A88", "#A8B8B2", "#D8C9A8"],
  everest: ["#B0A894", "#6E675C", "#9A9284", "#E8E4DA"],
  bluelagoon: ["#A8AFA9", "#5F6661", "#8A8F8B", "#C9C4B4"],
  geiranger: ["#A3C47E", "#5E8148", "#8AAE66", "#C4D6A0"],
  lapland: ["#FFFFFF", "#C9D6DE", "#E6EDF1", "#F7FAFC"],
  nyhavn: ["#C4B89A", "#8A7C64", "#A89A80", "#D8CDB2"],
  hallstatt: ["#B3C99A", "#6E8A5C", "#9DB884", "#D3DEB8"],
  lisbon: ["#DCC49A", "#A8845C", "#C9A878", "#E8D9B8"],
  moher: ["#9CCB85", "#548549", "#7FB86A", "#B8D9A8"],
  edinburgh: ["#B8B2A2", "#7E7868", "#9A9384", "#C9C2B0"],
  prague: ["#CBBDA0", "#8F7A5C", "#B09A78", "#DCC9A4"],
  budapest: ["#C4B99E", "#857A62", "#A89A7E", "#D4C9A8"],
};

/** Small flower colours for tufts, beds and scattered blooms. */
const FLOWER_COLOURS = ["#FFFFFF", "#E86A92", "#F0BE3C", "#A87AD0", "#F08A3C", "#FF7A66"];

/** Seasonal flower colours — spring blossoms (pinks/whites), summer's
    usual mix, autumn golds/reds, winter white + berry red. */
const FLOWER_COLOURS_BY_SEASON: Record<Season, string[]> = {
  spring: ["#FFFFFF", "#F7C6D4", "#F2A0B5", "#FBE3EA", "#E86A92", "#FFD9E8"],
  summer: FLOWER_COLOURS,
  autumn: ["#E8A83C", "#D97B2E", "#C94F3D", "#F0BE3C", "#B85C28", "#E86A3C"],
  winter: ["#FFFFFF", "#F2F5F7", "#C94F3D", "#FFFFFF", "#A84A3A", "#F7F3EA"],
};

/** Woven-mat tones for the market (terracotta / indigo / ochre / leaf). */
const MAT_TONES = ["#A84A3D", "#2F6FA8", "#C07F2E", "#6E8F4E"];

/** Shared seeded decoration data for both background layers (same
    seed → identical layout in each layer; the layers are memoized
    separately in OttoGameInner so panning never re-renders either). */
function useOttoBackground(scene: OttoScene) {
  const t = scene.theme;
  const horizon = WORLD_H * 0.3; // sky above, ground below
  const S = WORLD_W / 1600; // decorative scale for the 3200x2000 world
  const bg = useMemo(() => {
    const r = mulberry32(seedFromString(`otto:bg:${scene.dateKey}`));
    const rand = (lo: number, hi: number) => lo + r() * (hi - lo);
    /* ambient-motion timings on a SEPARATE stream, so adding motion
       never shifts the background layout (the main stream above must
       keep its exact call order) */
    const mr = mulberry32(seedFromString(`otto:bgmotion:${scene.dateKey}`));
    const mrand = (lo: number, hi: number) => lo + mr() * (hi - lo);
    const clouds = Array.from({ length: 6 }, () => ({
      x: rand(0.06, 0.94) * WORLD_W, y: rand(0.03, 0.17) * WORLD_H,
      s: rand(0.7, 1.35) * S, o: rand(0.55, 0.9),
      dur: mrand(220, 340), delay: -mrand(0, 220), // one sky crossing
    }));
    const birds = Array.from({ length: 5 }, () => ({
      x: rand(0.09, 0.91) * WORLD_W, y: rand(0.05, 0.19) * WORLD_H,
      s: rand(0.7, 1.1) * S,
      dur: mrand(90, 150), delay: -mrand(0, 90), // one sky crossing
    }));
    const hills = Array.from({ length: 5 }, (_, i) => ({
      cx: (i + 0.5) * (WORLD_W / 5) + rand(-0.04, 0.04) * WORLD_W,
      rx: rand(0.2, 0.32) * WORLD_W,
      ry: rand(50, 95) * S,
      cy: horizon - rand(0, 24) * S,
      back: i % 2 === 0,
    }));
    const patches = Array.from({ length: 28 }, () => ({
      x: rand(0.02, 0.98) * WORLD_W,
      y: rand(horizon + 30 * S, WORLD_H - 30 * S),
      rx: rand(120, 320) * S, ry: rand(40, 110) * S,
      light: r() < 0.55, o: rand(0.1, 0.24),
    }));
    const speckles = Array.from({ length: 520 }, () => ({
      x: rand(0.004, 0.996) * WORLD_W,
      y: rand(horizon + 14 * S, WORLD_H - 6 * S),
      s: rand(1.5, 4.5) * S, o: rand(0.05, 0.15),
    }));
    /* soft elongated brush strokes across the ground (watercolour wash) —
       long, sweeping and varied in direction so the paint reads */
    const streaks = Array.from({ length: 48 }, () => ({
      x: rand(0.02, 0.98) * WORLD_W,
      y: rand(horizon + 20 * S, WORLD_H - 20 * S),
      len: rand(70, 230) * S, rot: rand(-55, 55),
      o: rand(0.07, 0.16), dark: r() < 0.5,
    }));
    /* large soft wash blotches on the ground */
    const blotches = Array.from({ length: 14 }, () => ({
      x: rand(0.05, 0.95) * WORLD_W,
      y: rand(horizon + 60 * S, WORLD_H - 60 * S),
      rx: rand(160, 420) * S, ry: rand(60, 160) * S,
      o: rand(0.05, 0.12), dark: r() < 0.5,
    }));
    const tufts = Array.from({ length: 90 }, () => ({
      x: rand(0.008, 0.992) * WORLD_W,
      y: rand(horizon + 24 * S, WORLD_H - 10 * S),
      s: rand(0.7, 1.3) * S, rot: rand(-20, 20),
    }));
    const dots = Array.from({ length: 30 }, () => ({
      x: rand(0.012, 0.988) * WORLD_W,
      y: rand(horizon + 24 * S, WORLD_H - 16 * S),
      c: r() < 0.5 ? "#FFFFFF" : "#E87AA0",
    }));
    const distant = Array.from({ length: 14 }, (_, i) => ({
      x: (i + 0.5) * (WORLD_W / 14) + rand(-0.016, 0.016) * WORLD_W,
      w: rand(96, 168) * S, h: rand(58, 128) * S,
    }));
    const cottages = Array.from({ length: 2 }, (_, i) => ({
      x: (0.18 + i * 0.6) * WORLD_W + rand(-40, 40) * S,
      s: rand(0.85, 1.2) * S,
    }));
    const boats = Array.from({ length: 5 }, (_, i) => ({
      x: (0.08 + i * 0.21) * WORLD_W + rand(-0.03, 0.03) * WORLD_W,
      y: horizon - rand(34, 56) * S,
      s: rand(0.7, 1.2) * S, flip: r() < 0.5,
    }));
    const pebbles = Array.from({ length: 46 }, () => ({
      x: rand(0.01, 0.99) * WORLD_W,
      y: rand(horizon + 24 * S, WORLD_H - 12 * S),
      rx: rand(4, 10) * S, ry: rand(2.5, 5) * S, o: rand(0.08, 0.18),
    }));
    /* ---- rich ground dressing (GROUND RICHNESS) ----
       On its OWN seeded stream, so adding ground detail never shifts
       the layout above (the main stream must keep its exact call
       order). Same dateKey → same ground, every time. */
    const gr = mulberry32(seedFromString(`otto:groundrich:${scene.dateKey}`));
    const grand = (lo: number, hi: number) => lo + gr() * (hi - lo);
    /* large soft washes in 3–4 related tones per theme (see
       GROUND_TONES) — the ground is never one flat colour */
    const washPatches = Array.from({ length: 20 }, () => ({
      x: grand(0.03, 0.97) * WORLD_W,
      y: grand(horizon + 40 * S, WORLD_H - 40 * S),
      rx: grand(150, 420) * S, ry: grand(55, 150) * S,
      tone: Math.floor(grand(0, 4)), o: grand(0.08, 0.2),
    }));
    /* extra brush strokes + speckles + pebbles (painted look) —
       long and varied in direction, like the main strokes */
    const washStreaks = Array.from({ length: 64 }, () => ({
      x: grand(0.02, 0.98) * WORLD_W,
      y: grand(horizon + 20 * S, WORLD_H - 20 * S),
      len: grand(70, 240) * S, rot: grand(-60, 60),
      o: grand(0.07, 0.16), dark: gr() < 0.5,
    }));
    const speckles2 = Array.from({ length: 320 }, () => ({
      x: grand(0.004, 0.996) * WORLD_W,
      y: grand(horizon + 14 * S, WORLD_H - 6 * S),
      s: grand(1.5, 4.5) * S, o: grand(0.05, 0.15),
    }));
    const pebbles2 = Array.from({ length: 64 }, () => ({
      x: grand(0.01, 0.99) * WORLD_W,
      y: grand(horizon + 24 * S, WORLD_H - 12 * S),
      rx: grand(4, 11) * S, ry: grand(2.5, 5.5) * S, o: grand(0.08, 0.18),
    }));
    /* park: dense grass tufts + small flowers everywhere */
    const tuftsDense = Array.from({ length: 260 }, () => ({
      x: grand(0.008, 0.992) * WORLD_W,
      y: grand(horizon + 24 * S, WORLD_H - 10 * S),
      s: grand(0.7, 1.35) * S, rot: grand(-22, 22),
    }));
    /* seasonal blooms: the flower colours follow the day's season
       (spring pinks, summer's usual mix, autumn golds/reds,
       winter white + berry red) */
    const flowerColours = FLOWER_COLOURS_BY_SEASON[scene.season] ?? FLOWER_COLOURS;
    const flowers = Array.from({ length: 130 }, () => ({
      x: grand(0.012, 0.988) * WORLD_W,
      y: grand(horizon + 24 * S, WORLD_H - 14 * S),
      r: grand(2, 3.6) * S,
      c: flowerColours[Math.floor(grand(0, flowerColours.length))],
    }));
    /* flower beds: a soft soil patch with a cluster of blooms
       (park / square / market) */
    const flowerBeds = Array.from({ length: 6 }, () => ({
      x: grand(0.08, 0.92) * WORLD_W,
      y: grand(horizon + 140 * S, WORLD_H - 120 * S),
      rx: grand(60, 130) * S, ry: grand(24, 46) * S,
      dots: Array.from({ length: 12 }, () => ({
        dx: grand(-1, 1), dy: grand(-1, 1),
        c: flowerColours[Math.floor(grand(0, flowerColours.length))],
      })),
    }));
    /* park ponds: soft blue ellipses with a light rim */
    const ponds = Array.from({ length: 2 }, (_, i) => ({
      x: (0.24 + i * 0.52) * WORLD_W + grand(-60, 60) * S,
      y: grand(horizon + 320 * S, WORLD_H - 320 * S),
      rx: grand(95, 165) * S, ry: grand(36, 58) * S,
    }));
    /* ---- famous places: Blue Lagoon, Iceland ----
       On its OWN seeded stream, so adding ground detail never shifts
       the layout above. Milky geothermal pools + dark lava rocks
       scattered across the gravel. */
    const blr = mulberry32(seedFromString(`otto:groundrich:bluelagoon:${scene.dateKey}`));
    const blrand = (lo: number, hi: number) => lo + blr() * (hi - lo);
    const lagoonPuddles = Array.from({ length: 3 }, (_, i) => ({
      x: (0.2 + i * 0.3) * WORLD_W + blrand(-80, 80) * S,
      y: blrand(horizon + 300 * S, WORLD_H - 300 * S),
      rx: blrand(80, 150) * S, ry: blrand(30, 52) * S,
    }));
    const lagoonRocks = Array.from({ length: 44 }, () => ({
      x: blrand(0.01, 0.99) * WORLD_W,
      y: blrand(horizon + 24 * S, WORLD_H - 12 * S),
      rx: blrand(5, 14) * S, ry: blrand(3, 7) * S,
      rot: blrand(0, 180), dark: blr() < 0.5, o: blrand(0.25, 0.5),
    }));
    /* ---- famous places: Geirangerfjord ----
       Grey boulders + wildflower dots in the valley meadow. */
    const gjr = mulberry32(seedFromString(`otto:groundrich:geiranger:${scene.dateKey}`));
    const gjrand = (lo: number, hi: number) => lo + gjr() * (hi - lo);
    const fjordBoulders = Array.from({ length: 26 }, () => ({
      x: gjrand(0.01, 0.99) * WORLD_W,
      y: gjrand(horizon + 30 * S, WORLD_H - 16 * S),
      rx: gjrand(8, 22) * S, ry: gjrand(4, 10) * S, o: gjrand(0.3, 0.55),
    }));
    const fjordWildflowers = Array.from({ length: 90 }, () => ({
      x: gjrand(0.012, 0.988) * WORLD_W,
      y: gjrand(horizon + 24 * S, WORLD_H - 14 * S),
      r: gjrand(1.8, 3.2) * S,
      c: ["#FFFFFF", "#F0BE3C", "#E87AA0", "#A87AD0"][Math.floor(gjrand(0, 4))],
    }));
    /* ---- famous places: Lapland ----
       Soft snow drifts + tiny sparkles on the snow. */
    const lpr = mulberry32(seedFromString(`otto:groundrich:lapland:${scene.dateKey}`));
    const lprand = (lo: number, hi: number) => lo + lpr() * (hi - lo);
    const snowDrifts = Array.from({ length: 12 }, () => ({
      x: lprand(0.04, 0.96) * WORLD_W,
      y: lprand(horizon + 60 * S, WORLD_H - 60 * S),
      rx: lprand(180, 420) * S, ry: lprand(40, 110) * S,
      o: lprand(0.25, 0.5), shade: lpr() < 0.5,
    }));
    const snowSparkles = Array.from({ length: 70 }, () => ({
      x: lprand(0.01, 0.99) * WORLD_W,
      y: lprand(horizon + 20 * S, WORLD_H - 10 * S),
      s: lprand(1.2, 2.8) * S, o: lprand(0.4, 0.8),
    }));
    /* ---- famous places: Nyhavn, Copenhagen ----
       Cobbled quay — small jittered stones in a grid, growing
       toward the foreground like the square's slabs. */
    const nyr = mulberry32(seedFromString(`otto:groundrich:nyhavn:${scene.dateKey}`));
    const nyrand = (lo: number, hi: number) => lo + nyr() * (hi - lo);
    const cobbles: { x: number; y: number; w: number; h: number; rot: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 30 * S;
      let row = 0;
      while (y < WORLD_H - 16 * S) {
        const rh = (24 + 26 * depthT(y)) * S;
        const cw = (48 + 24 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          cobbles.push({
            x: x + nyrand(-4, 4) * S, y: y + nyrand(-2, 2) * S,
            w: cw * nyrand(0.82, 0.92), h: rh * nyrand(0.78, 0.9),
            rot: nyrand(-4, 4), tone: Math.floor(nyrand(0, 4)), o: nyrand(0.5, 0.8),
          });
        }
        y += rh;
        row++;
      }
    }
    /* ---- famous places: Hallstatt ----
       Lake pools + sparkles on the water. */
    const hsr = mulberry32(seedFromString(`otto:groundrich:hallstatt:${scene.dateKey}`));
    const hsrand = (lo: number, hi: number) => lo + hsr() * (hi - lo);
    const hallstattPools = Array.from({ length: 3 }, (_, i) => ({
      x: (0.2 + i * 0.3) * WORLD_W + hsrand(-70, 70) * S,
      y: hsrand(horizon + 320 * S, WORLD_H - 320 * S),
      rx: hsrand(110, 190) * S, ry: hsrand(42, 66) * S,
    }));
    const hallstattSparkles = Array.from({ length: 36 }, () => ({
      x: hsrand(0.02, 0.98) * WORLD_W,
      y: hsrand(horizon + 320 * S, WORLD_H - 300 * S),
      len: hsrand(8, 18) * S, o: hsrand(0.3, 0.6),
    }));
    /* square: paving slabs in a jittered grid — rows and slabs grow
       toward the foreground (perspective), gaps read as grout lines */
    const slabs: { x: number; y: number; w: number; h: number; rot: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 36 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (30 + 34 * depthT(y)) * S;
        const cw = (64 + 26 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          slabs.push({
            x: x + grand(-6, 6) * S, y: y + grand(-3, 3) * S,
            w: cw * grand(0.86, 0.94), h: rh * grand(0.82, 0.92),
            rot: grand(-2.5, 2.5), tone: Math.floor(grand(0, 4)), o: grand(0.45, 0.75),
          });
        }
        y += rh;
        row++;
      }
    }
    /* ---- famous-place ground dressing (FAMOUS PLACES) ----
       Each theme on its OWN seeded stream, so adding ground detail
       never shifts the layout above or any other theme's ground. */
    const lisbonR = mulberry32(seedFromString(`otto:groundrich:lisbon:${scene.dateKey}`));
    const lisbonRand = (lo: number, hi: number) => lo + lisbonR() * (hi - lo);
    /* Lisbon: rounded cobbles in perspective rows (hilly streets) */
    const lisbonCobbles: { x: number; y: number; rx: number; ry: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 40 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (26 + 30 * depthT(y)) * S;
        const cw = (36 + 24 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          lisbonCobbles.push({
            x: x + lisbonRand(-5, 5) * S, y: y + lisbonRand(-3, 3) * S,
            rx: cw * lisbonRand(0.36, 0.44), ry: rh * lisbonRand(0.34, 0.42),
            tone: Math.floor(lisbonRand(0, 4)), o: lisbonRand(0.4, 0.7),
          });
        }
        y += rh;
        row++;
      }
    }
    /* Lisbon: tram tracks — two winding lines across the ground */
    const lisbonTracks = Array.from({ length: 2 }, (_, ti) => {
      const pts: { x: number; y: number }[] = [];
      let y = horizon + (160 + ti * 420) * S + lisbonRand(-40, 40) * S;
      const steps = 10;
      for (let s = 0; s <= steps; s++) {
        pts.push({ x: (s / steps) * WORLD_W, y });
        y += lisbonRand(-1, 1) * 120 * S;
        y = Math.max(horizon + 60 * S, Math.min(WORLD_H - 60 * S, y));
      }
      return pts;
    });
    const moherR = mulberry32(seedFromString(`otto:groundrich:moher:${scene.dateKey}`));
    const moherRand = (lo: number, hi: number) => lo + moherR() * (hi - lo);
    /* Cliffs of Moher: dry-stone field walls in short runs */
    const moherWalls = Array.from({ length: 7 }, () => ({
      x: moherRand(0.05, 0.88) * WORLD_W,
      y: moherRand(horizon + 60 * S, WORLD_H - 120 * S),
      w: moherRand(180, 420) * S, h: moherRand(16, 26) * S,
      rot: moherRand(-6, 6),
      stones: Math.floor(moherRand(6, 12)),
    }));
    const edinburghR = mulberry32(seedFromString(`otto:groundrich:edinburgh:${scene.dateKey}`));
    const edinburghRand = (lo: number, hi: number) => lo + edinburghR() * (hi - lo);
    /* Edinburgh: granite setts in a jittered grid (Royal Mile) */
    const edinburghSetts: { x: number; y: number; w: number; h: number; rot: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 36 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (24 + 26 * depthT(y)) * S;
        const cw = (52 + 22 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          edinburghSetts.push({
            x: x + edinburghRand(-5, 5) * S, y: y + edinburghRand(-2, 2) * S,
            w: cw * edinburghRand(0.86, 0.94), h: rh * edinburghRand(0.82, 0.92),
            rot: edinburghRand(-2, 2), tone: Math.floor(edinburghRand(0, 4)), o: edinburghRand(0.45, 0.75),
          });
        }
        y += rh;
        row++;
      }
    }
    const pragueR = mulberry32(seedFromString(`otto:groundrich:prague:${scene.dateKey}`));
    const pragueRand = (lo: number, hi: number) => lo + pragueR() * (hi - lo);
    /* Prague: rounded cobbles in perspective rows */
    const pragueCobbles: { x: number; y: number; rx: number; ry: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 40 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (24 + 28 * depthT(y)) * S;
        const cw = (32 + 22 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          pragueCobbles.push({
            x: x + pragueRand(-5, 5) * S, y: y + pragueRand(-3, 3) * S,
            rx: cw * pragueRand(0.36, 0.44), ry: rh * pragueRand(0.34, 0.42),
            tone: Math.floor(pragueRand(0, 4)), o: pragueRand(0.4, 0.7),
          });
        }
        y += rh;
        row++;
      }
    }
    /* Prague: cobble fans — concentric arcs radiating from a point */
    const pragueFans = Array.from({ length: 3 }, () => ({
      x: pragueRand(0.12, 0.88) * WORLD_W,
      y: pragueRand(horizon + 200 * S, WORLD_H - 200 * S),
      r: pragueRand(70, 130) * S,
    }));
    const budapestR = mulberry32(seedFromString(`otto:groundrich:budapest:${scene.dateKey}`));
    const budapestRand = (lo: number, hi: number) => lo + budapestR() * (hi - lo);
    /* Budapest: riverside promenade band with a balustrade */
    const budapestProm = {
      y: horizon + budapestRand(50, 90) * S,
      h: budapestRand(90, 120) * S,
      posts: Array.from({ length: 18 }, (_, i) => ({
        x: (0.03 + (i / 17) * 0.94) * WORLD_W + budapestRand(-8, 8) * S,
      })),
    };
    /* harbour: boardwalk bands (one near the water, one lower down),
       wet-sand washes by the sea band, shells on the sand */
    const boardwalks = Array.from({ length: 2 }, (_, i) => ({
      x0: grand(0, 0.06) * WORLD_W,
      x1: grand(0.94, 1) * WORLD_W,
      y: horizon + (30 + i * 430) * S + grand(-20, 20) * S,
      h: grand(64, 92) * S,
    }));
    const wetSand = Array.from({ length: 4 }, () => ({
      x: grand(0.08, 0.92) * WORLD_W,
      y: grand(horizon + 16 * S, horizon + 190 * S),
      rx: grand(280, 580) * S, ry: grand(26, 60) * S,
      o: grand(0.18, 0.3),
    }));
    const shells = Array.from({ length: 38 }, () => ({
      x: grand(0.01, 0.99) * WORLD_W,
      y: grand(horizon + 30 * S, WORLD_H - 14 * S),
      s: grand(0.7, 1.4) * S, rot: grand(0, 180),
      c: gr() < 0.5 ? "#F5EFE4" : gr() < 0.5 ? "#F2D7D5" : "#F6E3C8",
    }));
    /* ---- famous-place ground dressing (Dubrovnik, Banaue, Petronas,
       Marina Bay, Everest) ----
       Each theme gets its OWN seeded stream, so adding these never
       shifts the layout above (the main and groundrich streams must
       keep their exact call order). */
    const dubr = mulberry32(seedFromString(`otto:groundrich:dubrovnik:${scene.dateKey}`));
    const dubrand = (lo: number, hi: number) => lo + dubr() * (hi - lo);
    /* Dubrovnik: small rounded stone setts in a jittered grid — the
       old town's polished limestone streets, growing toward the
       foreground like the square's slabs */
    const dubSetts: { x: number; y: number; w: number; h: number; rot: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 36 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (22 + 24 * depthT(y)) * S;
        const cw = (44 + 18 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          dubSetts.push({
            x: x + dubrand(-5, 5) * S, y: y + dubrand(-3, 3) * S,
            w: cw * dubrand(0.84, 0.94), h: rh * dubrand(0.8, 0.92),
            rot: dubrand(-3, 3), tone: Math.floor(dubrand(0, 4)), o: dubrand(0.4, 0.7),
          });
        }
        y += rh;
        row++;
      }
    }
    const banr = mulberry32(seedFromString(`otto:groundrich:banaue:${scene.dateKey}`));
    const banrand = (lo: number, hi: number) => lo + banr() * (hi - lo);
    /* Banaue: stepped rice-terrace bands curving across the ground —
       each band a shallow wave, alternating greens, with a darker
       retaining edge along its upper lip */
    const terraces = Array.from({ length: 5 }, (_, i) => ({
      y: horizon + (60 + i * 130) * S + banrand(-20, 20) * S,
      amp: banrand(18, 46) * S,
      tone: i % 2,
    }));
    /* rice shoots in loose rows along the terrace bands */
    const riceShoots = Array.from({ length: 150 }, () => {
      const band = terraces[Math.floor(banrand(0, terraces.length))];
      return {
        x: banrand(0.01, 0.99) * WORLD_W,
        y: band.y + banrand(-6, 26) * S,
        s: banrand(0.7, 1.3) * S, rot: banrand(-18, 18),
      };
    });
    const petr = mulberry32(seedFromString(`otto:groundrich:petronas:${scene.dateKey}`));
    const petrand = (lo: number, hi: number) => lo + petr() * (hi - lo);
    /* Petronas: tropical garden beds — dark soil ellipses with bright
       bloom clusters — plus round stepping stones */
    const petBeds = Array.from({ length: 6 }, () => ({
      x: petrand(0.08, 0.92) * WORLD_W,
      y: petrand(horizon + 140 * S, WORLD_H - 120 * S),
      rx: petrand(70, 140) * S, ry: petrand(26, 48) * S,
      dots: Array.from({ length: 14 }, () => ({
        dx: petrand(-1, 1), dy: petrand(-1, 1),
        c: ["#E86A92", "#F0BE3C", "#FFFFFF", "#E8722A", "#D64541"][Math.floor(petrand(0, 5))],
      })),
    }));
    const petStones = Array.from({ length: 42 }, () => ({
      x: petrand(0.01, 0.99) * WORLD_W,
      y: petrand(horizon + 30 * S, WORLD_H - 14 * S),
      r: petrand(6, 13) * S, o: petrand(0.3, 0.55),
    }));
    const mar = mulberry32(seedFromString(`otto:groundrich:marinabay:${scene.dateKey}`));
    const marrand = (lo: number, hi: number) => lo + mar() * (hi - lo);
    /* Marina Bay: broad plaza pavers in a jittered grid + planter
       boxes with green shrubs along the promenade */
    const marinaPavers: { x: number; y: number; w: number; h: number; rot: number; tone: number; o: number }[] = [];
    {
      let y = horizon + 40 * S;
      let row = 0;
      while (y < WORLD_H - 20 * S) {
        const rh = (44 + 40 * depthT(y)) * S;
        const cw = (110 + 40 * depthT(y)) * S;
        const offset = row % 2 === 0 ? 0 : cw / 2;
        for (let x = -cw / 2 + offset; x < WORLD_W + cw; x += cw) {
          marinaPavers.push({
            x: x + marrand(-6, 6) * S, y: y + marrand(-3, 3) * S,
            w: cw * marrand(0.88, 0.95), h: rh * marrand(0.84, 0.93),
            rot: marrand(-2, 2), tone: Math.floor(marrand(0, 4)), o: marrand(0.45, 0.7),
          });
        }
        y += rh;
        row++;
      }
    }
    const marinaPlanters = Array.from({ length: 5 }, () => ({
      x: marrand(0.08, 0.92) * WORLD_W,
      y: marrand(horizon + 160 * S, WORLD_H - 140 * S),
      w: marrand(140, 220) * S, h: marrand(34, 52) * S,
      rot: marrand(-6, 6),
      shrubs: Array.from({ length: 6 }, () => ({
        dx: marrand(-0.42, 0.42), s: marrand(0.7, 1.2),
      })),
    }));
    const evr = mulberry32(seedFromString(`otto:groundrich:everest:${scene.dateKey}`));
    const evrand = (lo: number, hi: number) => lo + evr() * (hi - lo);
    /* Everest: snow patches melting into the rocky ground + angular
       boulders scattered across the trail */
    const snowPatches = Array.from({ length: 12 }, () => ({
      x: evrand(0.05, 0.95) * WORLD_W,
      y: evrand(horizon + 40 * S, WORLD_H - 40 * S),
      rx: evrand(90, 260) * S, ry: evrand(28, 70) * S,
      o: evrand(0.5, 0.8),
    }));
    const rocks = Array.from({ length: 60 }, () => ({
      x: evrand(0.01, 0.99) * WORLD_W,
      y: evrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: evrand(0.6, 1.6) * S, rot: evrand(0, 180),
      tone: Math.floor(evrand(0, 3)),
    }));
    /* market: woven mats/rugs + scattered straw specks */
    const mats = Array.from({ length: 6 }, () => ({
      x: grand(0.08, 0.92) * WORLD_W,
      y: grand(horizon + 120 * S, WORLD_H - 100 * S),
      w: grand(120, 200) * S, h: grand(44, 70) * S,
      rot: grand(-8, 8), tone: Math.floor(grand(0, MAT_TONES.length)),
    }));
    const straw = Array.from({ length: 150 }, () => ({
      x: grand(0.01, 0.99) * WORLD_W,
      y: grand(horizon + 20 * S, WORLD_H - 10 * S),
      len: grand(6, 15) * S, rot: grand(0, 180), o: grand(0.3, 0.6),
    }));
    /* ---- famous places: per-theme ground dressing ----
       Each theme gets its OWN seeded stream, so adding ground
       detail never shifts any layout above (the main stream and
       the groundrich stream keep their exact call order). */
    const sgr = mulberry32(seedFromString(`otto:groundrich:sagrada:${scene.dateKey}`));
    const sgrand = (lo: number, hi: number) => lo + sgr() * (hi - lo);
    /* sagrada: scattered broken-tile mosaic dots in Gaudi colours */
    const MOSAIC_COLOURS = ["#2FA89A", "#E8B93C", "#D64541", "#3E7FB4", "#E87AA0", "#FFFFFF"];
    const sagradaMosaic = Array.from({ length: 60 }, () => ({
      x: sgrand(0.01, 0.99) * WORLD_W,
      y: sgrand(horizon + 24 * S, WORLD_H - 12 * S),
      s: sgrand(3, 7) * S, rot: sgrand(0, 90),
      c: MOSAIC_COLOURS[Math.floor(sgrand(0, MOSAIC_COLOURS.length))],
    }));
    const bfr = mulberry32(seedFromString(`otto:groundrich:banff:${scene.dateKey}`));
    const bfrand = (lo: number, hi: number) => lo + bfr() * (hi - lo);
    /* banff: turquoise shoreline washes + grey boulders */
    const banffShore = Array.from({ length: 3 }, (_, i) => ({
      x: (0.2 + i * 0.3) * WORLD_W + bfrand(-60, 60) * S,
      y: horizon + (60 + i * 120) * S + bfrand(-30, 30) * S,
      rx: bfrand(300, 560) * S, ry: bfrand(28, 52) * S,
      o: bfrand(0.35, 0.55),
    }));
    const banffRocks = Array.from({ length: 24 }, () => ({
      x: bfrand(0.01, 0.99) * WORLD_W,
      y: bfrand(horizon + 30 * S, WORLD_H - 14 * S),
      rx: bfrand(6, 16) * S, ry: bfrand(4, 9) * S,
      o: bfrand(0.25, 0.5),
    }));
    const gpr = mulberry32(seedFromString(`otto:groundrich:grandpalace:${scene.dateKey}`));
    const gprand = (lo: number, hi: number) => lo + gpr() * (hi - lo);
    /* grandpalace: gold tile dots + green lawn rectangles */
    const palaceGold = Array.from({ length: 50 }, () => ({
      x: gprand(0.01, 0.99) * WORLD_W,
      y: gprand(horizon + 24 * S, WORLD_H - 12 * S),
      s: gprand(2, 4) * S, o: gprand(0.4, 0.8),
    }));
    const palaceLawns = Array.from({ length: 4 }, () => ({
      x: gprand(0.08, 0.92) * WORLD_W,
      y: gprand(horizon + 120 * S, WORLD_H - 120 * S),
      w: gprand(160, 300) * S, h: gprand(50, 90) * S,
      rot: gprand(-6, 6),
    }));
    const hlr = mulberry32(seedFromString(`otto:groundrich:halong:${scene.dateKey}`));
    const hlrand = (lo: number, hi: number) => lo + hlr() * (hi - lo);
    /* halong: emerald water bands across the shore + ripple arcs */
    const halongWater = Array.from({ length: 3 }, (_, i) => ({
      x: (0.2 + i * 0.3) * WORLD_W + hlrand(-60, 60) * S,
      y: horizon + (50 + i * 150) * S + hlrand(-30, 30) * S,
      rx: hlrand(340, 620) * S, ry: hlrand(30, 60) * S,
      o: hlrand(0.4, 0.6),
    }));
    const halongRipples = Array.from({ length: 30 }, () => ({
      x: hlrand(0.01, 0.99) * WORLD_W,
      y: hlrand(horizon + 40 * S, horizon + 520 * S),
      len: hlrand(24, 60) * S, o: hlrand(0.25, 0.5),
    }));
    const gyr = mulberry32(seedFromString(`otto:groundrich:gyeongbokgung:${scene.dateKey}`));
    const gyrand = (lo: number, hi: number) => lo + gyr() * (hi - lo);
    /* gyeongbokgung: fallen cherry-blossom petals + stepping stones */
    const palacePetals = Array.from({ length: 80 }, () => ({
      x: gyrand(0.01, 0.99) * WORLD_W,
      y: gyrand(horizon + 24 * S, WORLD_H - 12 * S),
      s: gyrand(2.5, 5) * S, rot: gyrand(0, 180),
      c: gyr() < 0.5 ? "#F2A0B5" : gyr() < 0.5 ? "#F7C6D4" : "#FBE3EA",
    }));
    const palaceStones = Array.from({ length: 20 }, () => ({
      x: gyrand(0.01, 0.99) * WORLD_W,
      y: gyrand(horizon + 40 * S, WORLD_H - 20 * S),
      rx: gyrand(10, 20) * S, ry: gyrand(5, 9) * S,
      rot: gyrand(-15, 15), o: gyrand(0.3, 0.55),
    }));
    const mfr = mulberry32(seedFromString(`otto:groundrich:milford:${scene.dateKey}`));
    const mfrand = (lo: number, hi: number) => lo + mfr() * (hi - lo);
    /* milford: rainforest fern tufts + dark rain pools */
    const milfordFerns = Array.from({ length: 60 }, () => ({
      x: mfrand(0.008, 0.992) * WORLD_W,
      y: mfrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: mfrand(0.9, 1.6) * S, rot: mfrand(-25, 25),
    }));
    const milfordPools = Array.from({ length: 3 }, (_, i) => ({
      x: (0.22 + i * 0.28) * WORLD_W + mfrand(-60, 60) * S,
      y: mfrand(horizon + 200 * S, WORLD_H - 200 * S),
      rx: mfrand(80, 150) * S, ry: mfrand(26, 44) * S,
    }));
    /* ---- famous-place ground dressing ----
       Each theme gets its OWN seeded stream, so adding ground
       detail never shifts the layout above (or any other theme's
       ground). Same dateKey → same ground, every time. */
    const tjr = mulberry32(seedFromString(`otto:groundrich:tajmahal:${scene.dateKey}`));
    const tjrand = (lo: number, hi: number) => lo + tjr() * (hi - lo);
    /* Taj Mahal: lawn mowing stripes + cypress dots flanking the
       central reflecting pool (the pool strip itself is drawn
       deterministically in SceneGroundLayer) */
    const tajLawnStripes = Array.from({ length: 7 }, (_, i) => ({
      y: horizon + (140 + i * 190) * S + tjrand(-14, 14) * S,
      h: tjrand(70, 110) * S, o: tjrand(0.08, 0.16),
    }));
    const tajCypress = Array.from({ length: 26 }, (_, i) => ({
      x: (i % 2 === 0 ? 0.44 : 0.56) * WORLD_W + tjrand(-30, 30) * S,
      y: tjrand(horizon + 160 * S, WORLD_H - 120 * S),
      s: tjrand(0.7, 1.2) * S,
    }));
    const gwr = mulberry32(seedFromString(`otto:groundrich:greatwall:${scene.dateKey}`));
    const gwrand = (lo: number, hi: number) => lo + gwr() * (hi - lo);
    /* Great Wall: rocky outcrops + mountain grass tufts */
    const gwRocks = Array.from({ length: 22 }, () => ({
      x: gwrand(0.02, 0.98) * WORLD_W,
      y: gwrand(horizon + 40 * S, WORLD_H - 20 * S),
      rx: gwrand(18, 52) * S, ry: gwrand(8, 20) * S,
      rot: gwrand(-14, 14), o: gwrand(0.25, 0.5),
    }));
    const gwTufts = Array.from({ length: 120 }, () => ({
      x: gwrand(0.008, 0.992) * WORLD_W,
      y: gwrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: gwrand(0.7, 1.3) * S, rot: gwrand(-22, 22),
    }));
    const kyr = mulberry32(seedFromString(`otto:groundrich:kyoto:${scene.dateKey}`));
    const kyrand = (lo: number, hi: number) => lo + kyr() * (hi - lo);
    /* Kyoto: fallen cherry petals + stepping stones */
    const kyoPetals = Array.from({ length: 140 }, () => ({
      x: kyrand(0.01, 0.99) * WORLD_W,
      y: kyrand(horizon + 24 * S, WORLD_H - 12 * S),
      s: kyrand(2, 4.2) * S, rot: kyrand(0, 360),
      c: kyr() < 0.6 ? "#F7C6D4" : kyr() < 0.5 ? "#F2A0B5" : "#FBE3EA",
      o: kyrand(0.5, 0.9),
    }));
    const kyoStones = Array.from({ length: 14 }, (_, i) => ({
      x: (0.1 + (i % 7) * 0.13) * WORLD_W + kyrand(-20, 20) * S,
      y: horizon + (160 + Math.floor(i / 7) * 560) * S + kyrand(-30, 30) * S,
      rx: kyrand(26, 44) * S, ry: kyrand(12, 20) * S, rot: kyrand(-12, 12),
    }));
    const bar = mulberry32(seedFromString(`otto:groundrich:bali:${scene.dateKey}`));
    const barand = (lo: number, hi: number) => lo + bar() * (hi - lo);
    /* Bali: rice-terrace arcs + frangipani dots */
    const baliTerraces = Array.from({ length: 6 }, (_, i) => ({
      y: horizon + (220 + i * 230) * S + barand(-20, 20) * S,
      bulge: barand(30, 90) * S, o: barand(0.14, 0.26),
    }));
    const baliFrangipani = Array.from({ length: 60 }, () => ({
      x: barand(0.01, 0.99) * WORLD_W,
      y: barand(horizon + 24 * S, WORLD_H - 12 * S),
      r: barand(2.2, 3.8) * S, c: bar() < 0.7 ? "#FFFFFF" : "#F2C6D4",
    }));
    const anr = mulberry32(seedFromString(`otto:groundrich:angkor:${scene.dateKey}`));
    const anrand = (lo: number, hi: number) => lo + anr() * (hi - lo);
    /* Angkor: moss patches + dense jungle tufts (the moat strip
       itself is drawn deterministically in SceneGroundLayer) */
    const angMoss = Array.from({ length: 16 }, () => ({
      x: anrand(0.03, 0.97) * WORLD_W,
      y: anrand(horizon + 40 * S, WORLD_H - 40 * S),
      rx: anrand(90, 260) * S, ry: anrand(30, 80) * S, o: anrand(0.1, 0.22),
    }));
    const angTufts = Array.from({ length: 150 }, () => ({
      x: anrand(0.008, 0.992) * WORLD_W,
      y: anrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: anrand(0.8, 1.5) * S, rot: anrand(-22, 22),
    }));
    /* paper grain: a very fine speckle across the WHOLE picture
       (sky and ground), like watercolour paper — barely visible,
       just enough to break up flat colour. Last on this stream,
       so it never shifts the layout above. */
    const grain = Array.from({ length: 1100 }, () => ({
      x: grand(0, 1) * WORLD_W,
      y: grand(0, 1) * WORLD_H,
      s: grand(0.8, 2.1) * S, o: grand(0.02, 0.06), light: gr() < 0.5,
    }));
    /* ---- famous-place ground dressing ----
       On its OWN seeded stream, so adding it never shifts the
       layouts above (the main + groundrich streams must keep their
       exact call order). Same dateKey → same ground, every time. */
    const fr = mulberry32(seedFromString(`otto:famous:${scene.dateKey}`));
    const frand = (lo: number, hi: number) => lo + fr() * (hi - lo);
    /* eiffel: formal circular flower rings on the lawn */
    const eiffelRings = Array.from({ length: 4 }, () => ({
      x: frand(0.1, 0.9) * WORLD_W,
      y: frand(horizon + 160 * S, WORLD_H - 140 * S),
      r: frand(42, 72) * S,
      dots: Array.from({ length: 14 }, (_, i) => ({
        a: (i / 14) * Math.PI * 2,
        c: flowerColours[Math.floor(frand(0, flowerColours.length))],
      })),
    }));
    /* neuschwanstein: alpine boulders scattered on the meadow */
    const alpineRocks = Array.from({ length: 26 }, () => ({
      x: frand(0.01, 0.99) * WORLD_W,
      y: frand(horizon + 30 * S, WORLD_H - 14 * S),
      rx: frand(9, 26) * S, ry: frand(5, 13) * S,
      rot: frand(0, 180), o: frand(0.5, 0.85),
    }));
    /* amsterdam: tulip beds in neat rows */
    const tulipBeds = Array.from({ length: 5 }, () => ({
      x: frand(0.1, 0.9) * WORLD_W,
      y: frand(horizon + 140 * S, WORLD_H - 120 * S),
      w: frand(110, 190) * S, h: frand(40, 64) * S,
      rot: frand(-6, 6),
      tulips: Array.from({ length: 18 }, () => ({
        dx: frand(-1, 1), dy: frand(-1, 1),
        c: ["#D64541", "#E8B93C", "#E87AA0", "#FFFFFF", "#E8722A"][Math.floor(frand(0, 5))],
      })),
    }));
    /* santorini: blue pots on the whitewashed stone */
    const santoriniPots = Array.from({ length: 22 }, () => ({
      x: frand(0.02, 0.98) * WORLD_W,
      y: frand(horizon + 30 * S, WORLD_H - 14 * S),
      s: frand(0.7, 1.3) * S, rot: frand(-10, 10),
    }));
    /* ---- famous places (v47) ground dressing ----
       Each theme gets its OWN seeded stream (`otto:groundrich:<id>:<dateKey>`),
       so adding a theme never shifts any other layout. Rendered in
       SceneGroundLayer. */
    const placeRand = (id: string) => {
      const pr = mulberry32(seedFromString(`otto:groundrich:${id}:${scene.dateKey}`));
      const prand = (lo: number, hi: number) => lo + pr() * (hi - lo);
      return { pr, prand };
    };
    /* colosseum: fallen rubble blocks + mosaic floor patches */
    const colR = placeRand("colosseum");
    const colosseumRubble = Array.from({ length: 36 }, () => ({
      x: colR.prand(0.01, 0.99) * WORLD_W,
      y: colR.prand(horizon + 30 * S, WORLD_H - 16 * S),
      w: colR.prand(14, 34) * S, h: colR.prand(8, 18) * S,
      rot: colR.prand(0, 180), o: colR.prand(0.25, 0.5),
    }));
    const colosseumMosaic = Array.from({ length: 4 }, () => ({
      x: colR.prand(0.1, 0.9) * WORLD_W,
      y: colR.prand(horizon + 160 * S, WORLD_H - 140 * S),
      rx: colR.prand(90, 170) * S, ry: colR.prand(30, 55) * S,
      rot: colR.prand(-10, 10),
    }));
    /* pyramids: soft dune swells + scattered sandstone blocks */
    const pyrR = placeRand("pyramids");
    const pyramidsDunes = Array.from({ length: 8 }, () => ({
      x: pyrR.prand(0.05, 0.95) * WORLD_W,
      y: pyrR.prand(horizon + 40 * S, WORLD_H - 80 * S),
      rx: pyrR.prand(240, 520) * S, ry: pyrR.prand(30, 70) * S,
      o: pyrR.prand(0.12, 0.25), light: pyrR.pr() < 0.5,
    }));
    const pyramidsStones = Array.from({ length: 26 }, () => ({
      x: pyrR.prand(0.01, 0.99) * WORLD_W,
      y: pyrR.prand(horizon + 30 * S, WORLD_H - 16 * S),
      s: pyrR.prand(4, 11) * S, rot: pyrR.prand(0, 180), o: pyrR.prand(0.2, 0.45),
    }));
    /* petra: canyon boulders + wind-blown sand drifts */
    const petR = placeRand("petra");
    const petraRocks = Array.from({ length: 26 }, () => ({
      x: petR.prand(0.01, 0.99) * WORLD_W,
      y: petR.prand(horizon + 30 * S, WORLD_H - 16 * S),
      rx: petR.prand(8, 22) * S, ry: petR.prand(5, 12) * S,
      rot: petR.prand(0, 180), o: petR.prand(0.25, 0.5),
    }));
    const petraDrifts = Array.from({ length: 6 }, () => ({
      x: petR.prand(0.06, 0.94) * WORLD_W,
      y: petR.prand(horizon + 60 * S, WORLD_H - 80 * S),
      rx: petR.prand(200, 420) * S, ry: petR.prand(22, 50) * S,
      o: petR.prand(0.14, 0.26),
    }));
    /* cappadocia: little chimney stubs + rock chips on the valley floor */
    const capR = placeRand("cappadocia");
    const cappadociaStubs = Array.from({ length: 12 }, () => ({
      x: capR.prand(0.04, 0.96) * WORLD_W,
      y: capR.prand(horizon + 60 * S, WORLD_H - 60 * S),
      s: capR.prand(0.6, 1.4) * S, o: capR.prand(0.5, 0.85),
    }));
    const cappadociaChips = Array.from({ length: 40 }, () => ({
      x: capR.prand(0.01, 0.99) * WORLD_W,
      y: capR.prand(horizon + 30 * S, WORLD_H - 16 * S),
      s: capR.prand(2.5, 6) * S, rot: capR.prand(0, 180), o: capR.prand(0.2, 0.45),
    }));
    /* table mountain: fynbos tufts + shore stones */
    const tabR = placeRand("tablemountain");
    const tableTufts = Array.from({ length: 120 }, () => ({
      x: tabR.prand(0.008, 0.992) * WORLD_W,
      y: tabR.prand(horizon + 24 * S, WORLD_H - 10 * S),
      s: tabR.prand(0.7, 1.3) * S, rot: tabR.prand(-22, 22),
    }));
    const tableStones = Array.from({ length: 30 }, () => ({
      x: tabR.prand(0.01, 0.99) * WORLD_W,
      y: tabR.prand(horizon + 30 * S, WORLD_H - 16 * S),
      rx: tabR.prand(5, 12) * S, ry: tabR.prand(3, 6) * S, o: tabR.prand(0.15, 0.35),
    }));
    /* ---- seasonal particles (SEASONS) ----
       On their OWN seeded stream, so adding them never shifts the
       layout above. Blossom petals in spring, falling leaves in
       autumn, snowflakes in winter; summer gets nothing extra.
       Small, slow and subtle — ambient background only, rendered
       in SceneFarLayer behind the decor and the crowd. */
    const sr = mulberry32(seedFromString(`otto:season:${scene.dateKey}`));
    const srand = (lo: number, hi: number) => lo + sr() * (hi - lo);
    const seasonParticles: {
      x: number; y: number; s: number; rot: number;
      dur: number; delay: number; o: number; shade: number;
    }[] = scene.season === "summer"
      ? []
      : Array.from({ length: 26 }, () => ({
          x: srand(0.01, 0.99) * WORLD_W,
          y: srand(-0.06, 0.3) * WORLD_H,
          s: srand(0.7, 1.5) * S,
          rot: srand(0, 360),
          dur: srand(28, 64), // one slow fall, top to bottom
          delay: -srand(0, 64), // already mid-fall when the scene loads
          o: srand(0.5, 0.9),
          shade: Math.floor(srand(0, 3)),
        }));
    /* ---- famous-place ground treatments ----
       Each theme gets its OWN seeded stream (`otto:groundrich:<id>:…`),
       so adding a theme's ground never shifts any other layout. */
    const mcr = mulberry32(seedFromString(`otto:groundrich:mach:${scene.dateKey}`));
    const mcrand = (lo: number, hi: number) => lo + mcr() * (hi - lo);
    /* machu: mountain terraces — wide stone-edged bands stepping
       down the mountainside */
    const machuTerraces = Array.from({ length: 5 }, (_, i) => ({
      x0: mcrand(0, 0.08) * WORLD_W,
      x1: mcrand(0.92, 1) * WORLD_W,
      y: horizon + (150 + i * 260) * S + mcrand(-30, 30) * S,
      h: mcrand(44, 72) * S,
      o: mcrand(0.16, 0.28),
    }));
    const rior = mulberry32(seedFromString(`otto:groundrich:rio:${scene.dateKey}`));
    const riorand = (lo: number, hi: number) => lo + rior() * (hi - lo);
    /* rio: wind ripples across the beach sand */
    const sandRipples = Array.from({ length: 44 }, () => ({
      x: riorand(0.02, 0.98) * WORLD_W,
      y: riorand(horizon + 30 * S, WORLD_H - 20 * S),
      len: riorand(50, 150) * S, rot: riorand(-18, 18),
      o: riorand(0.14, 0.3),
    }));
    const chr = mulberry32(seedFromString(`otto:groundrich:chichen:${scene.dateKey}`));
    const chrand = (lo: number, hi: number) => lo + chr() * (hi - lo);
    /* chichen: mossy fallen stones + leaf litter on the jungle floor */
    const jungleStones = Array.from({ length: 14 }, () => ({
      x: chrand(0.03, 0.97) * WORLD_W,
      y: chrand(horizon + 60 * S, WORLD_H - 40 * S),
      w: chrand(26, 64) * S, h: chrand(12, 26) * S,
      rot: chrand(-14, 14), o: chrand(0.5, 0.8),
    }));
    const leafLitter = Array.from({ length: 120 }, () => ({
      x: chrand(0.01, 0.99) * WORLD_W,
      y: chrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: chrand(2, 5) * S, rot: chrand(0, 180),
      c: chr() < 0.5 ? "#6B8A4B" : chr() < 0.5 ? "#A88A4B" : "#7A9A5A",
    }));
    const bur = mulberry32(seedFromString(`otto:groundrich:burj:${scene.dateKey}`));
    const burand = (lo: number, hi: number) => lo + bur() * (hi - lo);
    /* burj: soft desert dune swells */
    const dunes = Array.from({ length: 4 }, (_, i) => ({
      x: (0.12 + i * 0.25) * WORLD_W + burand(-60, 60) * S,
      y: horizon + (90 + i * 320) * S + burand(-40, 40) * S,
      rx: burand(320, 560) * S, ry: burand(36, 70) * S,
      o: burand(0.14, 0.26),
    }));
    const alr = mulberry32(seedFromString(`otto:groundrich:alps:${scene.dateKey}`));
    const alrand = (lo: number, hi: number) => lo + alr() * (hi - lo);
    /* alps: soft snowdrifts + sparkling snow crystals */
    const alpsSnowDrifts = Array.from({ length: 10 }, () => ({
      x: alrand(0.04, 0.96) * WORLD_W,
      y: alrand(horizon + 50 * S, WORLD_H - 40 * S),
      rx: alrand(90, 260) * S, ry: alrand(18, 44) * S,
      o: alrand(0.3, 0.55),
    }));
    const alpsSnowSparkles = Array.from({ length: 90 }, () => ({
      x: alrand(0.01, 0.99) * WORLD_W,
      y: alrand(horizon + 20 * S, WORLD_H - 8 * S),
      s: alrand(1.2, 2.8) * S, o: alrand(0.25, 0.6),
    }));
    /* ---- famous-place ground dressing (FAMOUS PLACES: Tiger's Nest,
       Sigiriya, Bagan, Maasai Mara, Iguazu Falls) ----
       Each theme on its OWN seeded stream, so adding a theme never
       shifts any other layout (same rule as the ground-rich and
       season streams above). Rendered in SceneGroundLayer next to
       the park's ground treatments. */
    const tnr = mulberry32(seedFromString(`otto:groundrich:tigersnest:${scene.dateKey}`));
    const tnrand = (lo: number, hi: number) => lo + tnr() * (hi - lo);
    /* Tiger's Nest: grey boulders + tiny alpine blooms on the meadow */
    const tigersnestRocks = Array.from({ length: 20 }, () => ({
      x: tnrand(0.02, 0.98) * WORLD_W,
      y: tnrand(horizon + 30 * S, WORLD_H - 16 * S),
      rx: tnrand(8, 26) * S, ry: tnrand(4, 12) * S,
      rot: tnrand(-25, 25), o: tnrand(0.25, 0.5),
    }));
    const tigersnestBlooms = Array.from({ length: 70 }, () => ({
      x: tnrand(0.012, 0.988) * WORLD_W,
      y: tnrand(horizon + 24 * S, WORLD_H - 14 * S),
      r: tnrand(2, 3.4) * S,
      c: ["#FFFFFF", "#F2D06B", "#E87AA0", "#9AB8E8"][Math.floor(tnrand(0, 4))],
    }));
    const sigr = mulberry32(seedFromString(`otto:groundrich:sigiriya:${scene.dateKey}`));
    const sigrand = (lo: number, hi: number) => lo + sigr() * (hi - lo);
    /* Sigiriya: royal-garden pools with lily dots + jungle leaf litter */
    const sigiriyaPools = Array.from({ length: 3 }, (_, i) => ({
      x: (0.2 + i * 0.3) * WORLD_W + sigrand(-60, 60) * S,
      y: sigrand(horizon + 300 * S, WORLD_H - 300 * S),
      rx: sigrand(90, 160) * S, ry: sigrand(34, 56) * S,
      lilies: Array.from({ length: 7 }, () => ({
        dx: sigrand(-0.8, 0.8), dy: sigrand(-0.7, 0.7),
        r: sigrand(3, 6) * S, bloom: sigr() < 0.35,
      })),
    }));
    const sigiriyaLeaves = Array.from({ length: 120 }, () => ({
      x: sigrand(0.01, 0.99) * WORLD_W,
      y: sigrand(horizon + 20 * S, WORLD_H - 10 * S),
      len: sigrand(5, 12) * S, rot: sigrand(0, 180), o: sigrand(0.2, 0.45),
    }));
    const bgr = mulberry32(seedFromString(`otto:groundrich:bagan:${scene.dateKey}`));
    const bgrand = (lo: number, hi: number) => lo + bgr() * (hi - lo);
    /* Bagan: dry golden grass tufts + old brick rubble on the plains */
    const baganTufts = Array.from({ length: 120 }, () => ({
      x: bgrand(0.008, 0.992) * WORLD_W,
      y: bgrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: bgrand(0.7, 1.3) * S, rot: bgrand(-22, 22),
    }));
    const baganRubble = Array.from({ length: 46 }, () => ({
      x: bgrand(0.01, 0.99) * WORLD_W,
      y: bgrand(horizon + 24 * S, WORLD_H - 12 * S),
      rx: bgrand(4, 11) * S, ry: bgrand(2.5, 5.5) * S,
      rot: bgrand(0, 180), o: bgrand(0.25, 0.5),
    }));
    const mmr = mulberry32(seedFromString(`otto:groundrich:mara:${scene.dateKey}`));
    const mmrand = (lo: number, hi: number) => lo + mmr() * (hi - lo);
    /* Maasai Mara: tall golden savanna grass + red-earth patches */
    const maraTufts = Array.from({ length: 160 }, () => ({
      x: mmrand(0.008, 0.992) * WORLD_W,
      y: mmrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: mmrand(0.8, 1.5) * S, rot: mmrand(-22, 22),
    }));
    const maraEarth = Array.from({ length: 8 }, () => ({
      x: mmrand(0.05, 0.95) * WORLD_W,
      y: mmrand(horizon + 60 * S, WORLD_H - 60 * S),
      rx: mmrand(140, 360) * S, ry: mmrand(50, 130) * S,
      o: mmrand(0.1, 0.2),
    }));
    const igr = mulberry32(seedFromString(`otto:groundrich:iguazu:${scene.dateKey}`));
    const igrand = (lo: number, hi: number) => lo + igr() * (hi - lo);
    /* Iguazu: wooden boardwalk bands + fern fronds + low mist */
    const iguazuBoardwalks = Array.from({ length: 2 }, (_, i) => ({
      x0: igrand(0, 0.06) * WORLD_W,
      x1: igrand(0.94, 1) * WORLD_W,
      y: horizon + (120 + i * 520) * S + igrand(-20, 20) * S,
      h: igrand(58, 84) * S,
    }));
    const iguazuFerns = Array.from({ length: 90 }, () => ({
      x: igrand(0.008, 0.992) * WORLD_W,
      y: igrand(horizon + 24 * S, WORLD_H - 10 * S),
      s: igrand(0.7, 1.4) * S, rot: igrand(-24, 24),
    }));
    const iguazuMist = Array.from({ length: 6 }, () => ({
      x: igrand(0.06, 0.94) * WORLD_W,
      y: igrand(horizon + 30 * S, horizon + 420 * S),
      rx: igrand(180, 420) * S, ry: igrand(24, 52) * S,
      o: igrand(0.12, 0.22),
    }));
    return {
      clouds, birds, hills, patches, speckles, streaks, blotches, tufts, dots, distant,
      cottages, boats, pebbles,
      washPatches, washStreaks, speckles2, pebbles2, tuftsDense, flowers,
      flowerBeds, ponds, slabs, boardwalks, wetSand, shells, mats, straw, grain,
      lisbonCobbles, lisbonTracks, moherWalls, edinburghSetts, pragueCobbles, pragueFans, budapestProm,
      dubSetts, terraces, riceShoots, petBeds, petStones, marinaPavers, marinaPlanters, snowPatches, rocks,
      lagoonPuddles, lagoonRocks, fjordBoulders, fjordWildflowers,
      snowDrifts, snowSparkles, cobbles, hallstattPools, hallstattSparkles,
      seasonParticles,
      tajLawnStripes, tajCypress, gwRocks, gwTufts, kyoPetals, kyoStones,
      baliTerraces, baliFrangipani, angMoss, angTufts,
      tigersnestRocks, tigersnestBlooms, sigiriyaPools, sigiriyaLeaves,
      baganTufts, baganRubble, maraTufts, maraEarth,
      iguazuBoardwalks, iguazuFerns, iguazuMist,
      eiffelRings, alpineRocks, tulipBeds, santoriniPots,
      colosseumRubble, colosseumMosaic, pyramidsDunes, pyramidsStones,
      machuTerraces, sandRipples, jungleStones, leafLitter, dunes, alpsSnowDrifts, alpsSnowSparkles,
      petraRocks, petraDrifts, cappadociaStubs, cappadociaChips,
      tableTufts, tableStones,
      sagradaMosaic, banffShore, banffRocks, palaceGold, palaceLawns,
      halongWater, halongRipples, palacePetals, palaceStones,
      milfordFerns, milfordPools,
      sunX: rand(0.08, 0.26) * WORLD_W, sunY: rand(0.06, 0.11) * WORLD_H,
    };
  }, [scene.dateKey, horizon, S]);
  return { t, horizon, S, bg };
}

/** Far layer: clouds, birds, rolling hills and the distant band
    (tree line / skyline / sea / rooftops). Painted ABOVE the ground
    layer and shifted slightly against the pan (parallax — see the
    wrapper in OttoGameInner), so the distance lags the foreground.
    The haze rect lives here, last, so it washes the band itself. */
function SceneFarLayer({ scene }: { scene: OttoScene }) {
  const { t, horizon, S, bg } = useOttoBackground(scene);
  return (
    <svg
      className="pointer-events-none absolute left-0 top-0"
      width={WORLD_W}
      height={WORLD_H}
      viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
      aria-hidden="true"
    >
      <defs>
        {/* strengthened haze: far elements read clearly paler */}
        <linearGradient id="otto-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.skyBottom} stopOpacity="0" />
          <stop offset="100%" stopColor={t.skyBottom} stopOpacity="0.68" />
        </linearGradient>
        <linearGradient id="otto-water-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.water} />
          <stop offset="100%" stopColor={t.waterDark} />
        </linearGradient>
      </defs>

      {/* clouds — white puffs with a soft shaded underside, drifting
          very slowly across the sky; each journey starts off-screen
          left and ends off-screen right, so the loop restart is
          invisible. The underside is a cool blue-grey (shade) and
          the top-left edge catches a warm peach light from the sun. */}
      {bg.clouds.map((c, i) => (
        <g
          key={i}
          className="otto-amb-drift"
          style={{
            animationDuration: `${c.dur.toFixed(2)}s`,
            animationDelay: `${c.delay.toFixed(2)}s`,
            "--otto-amb-from": `${-(c.x + 140)}px`,
            "--otto-amb-to": `${WORLD_W - c.x + 140}px`,
          } as React.CSSProperties}
        >
        <g transform={`translate(${c.x} ${c.y}) scale(${c.s})`} opacity={c.o}>
          <g fill="#C2D2E4" opacity="0.85">
            <ellipse cx="2" cy="5" rx="34" ry="12" />
            <ellipse cx="26" cy="8" rx="22" ry="9" />
            <ellipse cx="-22" cy="8" rx="19" ry="8" />
          </g>
          <g fill="#FFFFFF" opacity="0.9">
            <ellipse cx="0" cy="0" rx="34" ry="13" />
            <ellipse cx="24" cy="3" rx="24" ry="10" />
            <ellipse cx="-24" cy="4" rx="20" ry="9" />
            <ellipse cx="6" cy="-8" rx="18" ry="10" />
            {/* wispy edges */}
            <ellipse cx="-44" cy="7" rx="12" ry="5" opacity="0.35" />
            <ellipse cx="44" cy="6" rx="13" ry="5" opacity="0.35" />
          </g>
          {/* warm sunlit edge on the sun side (top-left) */}
          <g fill="#FFE9C9" opacity="0.55">
            <ellipse cx="-14" cy="-6" rx="16" ry="7" />
            <ellipse cx="2" cy="-11" rx="12" ry="6" />
          </g>
        </g>
        </g>
      ))}
      {/* birds — small detailed silhouettes (three wing shapes, with
          a body and tail) flying slowly across the sky band, fading
          in and out at the edges (opacity lives on the wrapper, so
          with motion off the birds sit static at 0.35, as before) */}
      {bg.birds.map((b, i) => {
        const wing =
          i % 3 === 0
            ? "M0 0 Q6 -7 12 0 Q18 -7 24 0" // gull: twin arcs
            : i % 3 === 1
              ? "M0 1 Q5 -5 11 -1 Q12 -2 13 -1 Q19 -5 24 1" // swift: swept-back wings
              : "M0 -2 Q6 -8 12 -1 Q18 -8 24 -2"; // glider: long shallow wings
        return (
        <g
          key={i}
          className="otto-amb-fly"
          opacity="0.35"
          style={{
            animationDuration: `${b.dur.toFixed(2)}s`,
            animationDelay: `${b.delay.toFixed(2)}s`,
            "--otto-amb-from": `${-(b.x + 80)}px`,
            "--otto-amb-to": `${WORLD_W - b.x + 80}px`,
          } as React.CSSProperties}
        >
          <g transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <path
              d={wing}
              fill="none"
              stroke="#0B2233"
              strokeWidth={1.6 * S}
              strokeLinecap="round"
            />
            {/* body + tail, so the bird reads as a bird, not a squiggle */}
            <ellipse cx="12" cy="0" rx="2.4" ry="1.5" fill="#0B2233" />
            <path d="M12 1 L10 4 M12 1 L14 4" stroke="#0B2233" strokeWidth={1.1 * S} strokeLinecap="round" />
          </g>
        </g>
        );
      })}

      {/* seasonal particles — blossom petals (spring), falling
          leaves (autumn) or snowflakes (winter) drifting slowly
          down through the sky; summer gets none. Ambient background
          only, behind the decor and the crowd. Each fall starts
          above the sky and ends below the ground, so the loop
          restart is invisible; negative delays put every particle
          mid-fall when the scene loads. */}
      {bg.seasonParticles.map((p, i) => (
        <g
          key={i}
          className="otto-amb-fall"
          opacity={p.o}
          style={{
            animationDuration: `${p.dur.toFixed(2)}s`,
            animationDelay: `${p.delay.toFixed(2)}s`,
            "--otto-amb-from": `${-(p.y + 60)}px`,
            "--otto-amb-to": `${WORLD_H - p.y + 60}px`,
          } as React.CSSProperties}
        >
          <g transform={`translate(${p.x} ${p.y}) scale(${p.s}) rotate(${p.rot})`}>
            {scene.season === "spring" ? (
              <path
                d="M0 -5 C3.5 -1.5 3.5 2 0 5.5 C-3.5 2 -3.5 -1.5 0 -5 Z"
                fill={["#F7C6D4", "#F2A0B5", "#FBE3EA"][p.shade]}
              />
            ) : scene.season === "autumn" ? (
              <g>
                <path
                  d="M0 -5 C3.5 -1.5 3.5 2 0 5.5 C-3.5 2 -3.5 -1.5 0 -5 Z"
                  fill={["#D97B2E", "#E8A83C", "#C96A2B"][p.shade]}
                />
                <path d="M0 -3.5 L0 4" stroke="#8A4A1E" strokeWidth="0.7" opacity="0.6" />
              </g>
            ) : (
              <g stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round">
                <path d="M0 -4.5 L0 4.5 M-4 -2.2 L4 2.2 M4 -2.2 L-4 2.2" fill="none" />
                <circle cx="0" cy="0" r="1" fill="#FFFFFF" stroke="none" />
              </g>
            )}
          </g>
        </g>
      ))}

      {/* rolling hills at the horizon (land themes only) */}
      {t.id !== "harbour" && (
        <g>
          {bg.hills.filter((h) => h.back).map((h, i) => (
            <ellipse key={`b${i}`} cx={h.cx} cy={h.cy} rx={h.rx} ry={h.ry} fill={t.hillDark} opacity="0.55" />
          ))}
          {bg.hills.filter((h) => !h.back).map((h, i) => (
            <g key={`f${i}`}>
              <ellipse cx={h.cx} cy={h.cy + 14 * S} rx={h.rx} ry={h.ry} fill={t.hill} opacity="0.75" />
              {/* sunlit crown on the sun side (top-left) */}
              <ellipse cx={h.cx - h.rx * 0.15} cy={h.cy + 14 * S - h.ry * 0.35} rx={h.rx * 0.55} ry={h.ry * 0.45} fill={t.groundLight} opacity="0.3" />
            </g>
          ))}
        </g>
      )}

      {/* ---- distant band, per theme ---- */}
      {t.id === "park" && (
        <g>
          {/* NYC skyline behind the tree line — grey towers rising
              over Central Park, with a water tower on one roof and
              the Empire State Building's spire at the centre */}
          {bg.distant.map((d, i) => {
            const bw = d.w * 1.05;
            const bh = d.h * (1.5 + (i % 3) * 0.35);
            const bx = d.x - bw / 2;
            const by = horizon - bh;
            const cols = Math.max(1, Math.floor(bw / (26 * S)));
            const rows = Math.max(2, Math.floor(bh / (30 * S)));
            return (
              <g key={`sky${i}`} opacity="0.9">
                <rect x={bx} y={by} width={bw} height={bh} fill={i % 2 ? "#8A99A8" : "#7A8A99"} />
                {/* lit left edge (sun is top-left) */}
                <rect x={bx} y={by} width={5 * S} height={bh} fill="#FFFFFF" opacity="0.13" />
                {/* setback crown on the taller towers */}
                {i % 3 === 0 && (
                  <rect x={bx + bw * 0.2} y={by - 14 * S} width={bw * 0.6} height={14 * S} fill={i % 2 ? "#7A8A99" : "#6E7E8C"} />
                )}
                {/* water tower on one roof */}
                {i === 5 && (
                  <g>
                    <rect x={bx + bw * 0.3} y={by - 34 * S} width={4 * S} height={34 * S} fill="#6E7E8C" />
                    <rect x={bx + bw * 0.62} y={by - 34 * S} width={4 * S} height={34 * S} fill="#6E7E8C" />
                    <ellipse cx={bx + bw * 0.5} cy={by - 34 * S} rx={16 * S} ry={12 * S} fill="#8A99A8" />
                    <path d={`M${bx + bw * 0.5 - 16 * S} ${by - 34 * S} A16 ${16} 0 0 1 ${bx + bw * 0.5 + 16 * S} ${by - 34 * S} Z`} fill="#6E7E8C" />
                  </g>
                )}
                {/* lit windows, scattered */}
                {Array.from({ length: cols }, (_, c) =>
                  Array.from({ length: rows }, (_, rw) =>
                    (c * 3 + rw * 5 + i) % 4 === 0 ? (
                      <rect
                        key={`${c}-${rw}`}
                        x={bx + 8 * S + c * 26 * S}
                        y={by + 12 * S + rw * 30 * S}
                        width={9 * S}
                        height={12 * S}
                        fill="#FFE082"
                        opacity={0.5}
                      />
                    ) : null
                  )
                )}
              </g>
            );
          })}
          {/* Empire State Building — the tallest tower, centre, with
              its stepped crown and spire */}
          <g opacity="0.95">
            <rect x={WORLD_W / 2 - 52 * S} y={horizon - 300 * S} width={104 * S} height={300 * S} fill="#7A8A99" />
            <rect x={WORLD_W / 2 - 52 * S} y={horizon - 300 * S} width={5 * S} height={300 * S} fill="#FFFFFF" opacity="0.13" />
            <rect x={WORLD_W / 2 - 40 * S} y={horizon - 322 * S} width={80 * S} height={22 * S} fill="#6E7E8C" />
            <rect x={WORLD_W / 2 - 28 * S} y={horizon - 340 * S} width={56 * S} height={18 * S} fill="#7A8A99" />
            <rect x={WORLD_W / 2 - 16 * S} y={horizon - 354 * S} width={32 * S} height={14 * S} fill="#6E7E8C" />
            <line x1={WORLD_W / 2} y1={horizon - 354 * S} x2={WORLD_W / 2} y2={horizon - 386 * S} stroke="#6E7E8C" strokeWidth={3 * S} />
            <circle cx={WORLD_W / 2} cy={horizon - 386 * S} r={3.5 * S} fill="#FFE082" opacity="0.9" />
          </g>
          {/* far tree line */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x + 4 * S} cy={horizon - 2} rx={d.w * 0.4} ry={6 * S} fill="#0B2233" opacity="0.12" />
              <rect x={d.x - 4 * S} y={horizon - d.h * 0.42} width={8 * S} height={d.h * 0.42} fill={t.farDark} />
              <circle cx={d.x} cy={horizon - d.h * 0.62} r={d.w * 0.32} fill={i % 2 ? t.far : t.farDark} />
              <circle cx={d.x - d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill={t.far} />
              <circle cx={d.x + d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill={i % 2 ? t.farDark : t.far} />
              <circle cx={d.x - d.w * 0.08} cy={horizon - d.h * 0.7} r={d.w * 0.1} fill="#FFFFFF" opacity="0.22" />
            </g>
          ))}
          {/* near row of bigger trees, overlapping the far line */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`n${i}`} opacity="0.95">
              <ellipse cx={d.x + 64 * S} cy={horizon - 2} rx={d.w * 0.42} ry={6 * S} fill="#0B2233" opacity="0.1" />
              <rect x={d.x + 60 * S - 5 * S} y={horizon - d.h * 0.5} width={10 * S} height={d.h * 0.5} fill={t.farDark} />
              <circle cx={d.x + 60 * S} cy={horizon - d.h * 0.75} r={d.w * 0.4} fill={t.far} />
              <circle cx={d.x + 60 * S - d.w * 0.25} cy={horizon - d.h * 0.55} r={d.w * 0.27} fill={t.farDark} />
              <circle cx={d.x + 60 * S + d.w * 0.25} cy={horizon - d.h * 0.55} r={d.w * 0.27} fill={t.far} />
              {/* sunlit canopy edge on the sun side (top-left) */}
              <circle cx={d.x + 60 * S - d.w * 0.12} cy={horizon - d.h * 0.82} r={d.w * 0.12} fill="#FFFFFF" opacity="0.16" />
            </g>
          ))}
          {/* little cottages tucked into the tree line */}
          {bg.cottages.map((c, i) => (
            <g key={`c${i}`} transform={`translate(${c.x} ${horizon}) scale(${c.s})`}>
              <ellipse cx="4" cy="1" rx="38" ry="5" fill="#0B2233" opacity="0.12" />
              <rect x="-34" y="-52" width="68" height="52" fill={t.wall} />
              {/* lit left wall edge + sunlit roof slope (sun is top-left) */}
              <rect x="-34" y="-52" width="6" height="52" fill="#FFFFFF" opacity="0.18" />
              <path d="M-40 -52 L0 -82 L40 -52 Z" fill={t.roof} />
              <path d="M-40 -52 L0 -82" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.25" />
              <rect x="24" y="-74" width="9" height="20" fill={t.farDark} />
              {/* chimney smoke: soft puffs rising + fading */}
              <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${(-(i * 1.3)).toFixed(2)}s`, "--otto-amb-rise": "-26px" } as React.CSSProperties}>
                <circle cx="28" cy="-78" r="4" fill="#FFFFFF" />
              </g>
              <g className="otto-amb-smoke" opacity="0.4" style={{ animationDelay: `${(-(1.4 + i * 1.3)).toFixed(2)}s`, "--otto-amb-rise": "-26px" } as React.CSSProperties}>
                <circle cx="30" cy="-80" r="3" fill="#FFFFFF" />
              </g>
              <rect x="-6" y="-30" width="12" height="30" rx="2" fill="#8B5A2B" />
              <rect x="-26" y="-40" width="12" height="12" rx="1" fill="#FFE082" />
              <rect x="14" y="-40" width="12" height="12" rx="1" fill="#FFE082" />
              <path d="M-20 -40 L-20 -28 M-26 -34 L-14 -34 M20 -40 L20 -28 M14 -34 L26 -34" stroke="#8B5A2B" strokeWidth="1" />
            </g>
          ))}
        </g>
      )}
      {t.id === "eiffel" && (
        <g>
          {/* Parisian rooftops — grey-blue Haussmann blocks with
              mansard roofs, chimneys and dormer windows */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* mansard roof: steep lower slope, flat top */}
                <path
                  d={`M${d.x - 3 * S} ${y} L${d.x + d.w * 0.18} ${y - 22 * S} L${d.x + d.w * 0.82} ${y - 22 * S} L${d.x + d.w + 3 * S} ${y} Z`}
                  fill={t.farDark}
                  opacity="0.9"
                />
                <rect x={d.x + d.w * 0.18} y={y - 26 * S} width={d.w * 0.64} height={4 * S} fill={t.farDark} />
                {/* chimney pots */}
                {i % 2 === 0 && (
                  <g fill={t.farDark}>
                    <rect x={d.x + d.w * 0.24} y={y - 38 * S} width={7 * S} height={16 * S} />
                    <rect x={d.x + d.w * 0.68} y={y - 38 * S} width={7 * S} height={16 * S} />
                  </g>
                )}
                {/* dormer windows in the roof + lit windows below */}
                <g fill="#FFE082" opacity="0.55">
                  <rect x={d.x + d.w * 0.28} y={y - 18 * S} width={9 * S} height={11 * S} rx={1 * S} />
                  <rect x={d.x + d.w * 0.6} y={y - 18 * S} width={9 * S} height={11 * S} rx={1 * S} />
                </g>
                <g fill="#FFFFFF" opacity="0.4">
                  <rect x={d.x + 12 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} />
                  <rect x={d.x + d.w - 24 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} />
                </g>
                <rect x={d.x + 12 * S} y={y + 38 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity="0.5" />
              </g>
            );
          })}
          {/* the Eiffel Tower — iron lattice silhouette rising over
              the rooftops, two decks, spire and beacon */}
          {(() => {
            const tx = 0.68 * WORLD_W;
            return (
              <g opacity="0.95">
                <ellipse cx={tx + 8 * S} cy={horizon - 2} rx={110 * S} ry={7 * S} fill="#0B2233" opacity="0.12" />
                <path
                  d={`M${tx - 78 * S} ${horizon} Q${tx - 60 * S} ${horizon - 170 * S} ${tx - 16 * S} ${horizon - 290 * S} L${tx - 6 * S} ${horizon - 290 * S} Q${tx - 34 * S} ${horizon - 170 * S} ${tx - 52 * S} ${horizon} Z`}
                  fill={t.farDark}
                />
                <path
                  d={`M${tx + 78 * S} ${horizon} Q${tx + 60 * S} ${horizon - 170 * S} ${tx + 16 * S} ${horizon - 290 * S} L${tx + 6 * S} ${horizon - 290 * S} Q${tx + 34 * S} ${horizon - 170 * S} ${tx + 52 * S} ${horizon} Z`}
                  fill={t.farDark}
                />
                {/* lit left edge of the left leg */}
                <path
                  d={`M${tx - 78 * S} ${horizon} Q${tx - 60 * S} ${horizon - 170 * S} ${tx - 16 * S} ${horizon - 290 * S}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={3 * S}
                  opacity="0.16"
                />
                {/* lattice strokes on the legs */}
                <g stroke="#FFFFFF" strokeWidth={1.6 * S} opacity="0.14">
                  <path d={`M${tx - 70 * S} ${horizon - 30 * S} L${tx - 58 * S} ${horizon - 70 * S} M${tx - 62 * S} ${horizon - 110 * S} L${tx - 48 * S} ${horizon - 150 * S} M${tx - 48 * S} ${horizon - 190 * S} L${tx - 36 * S} ${horizon - 230 * S}`} />
                  <path d={`M${tx + 70 * S} ${horizon - 30 * S} L${tx + 58 * S} ${horizon - 70 * S} M${tx + 62 * S} ${horizon - 110 * S} L${tx + 48 * S} ${horizon - 150 * S} M${tx + 48 * S} ${horizon - 190 * S} L${tx + 36 * S} ${horizon - 230 * S}`} />
                </g>
                {/* the arch between the legs */}
                <path
                  d={`M${tx - 52 * S} ${horizon} Q${tx} ${horizon - 80 * S} ${tx + 52 * S} ${horizon}`}
                  fill="none"
                  stroke={t.farDark}
                  strokeWidth={7 * S}
                />
                {/* two observation decks */}
                <rect x={tx - 56 * S} y={horizon - 196 * S} width={112 * S} height={10 * S} rx={2 * S} fill={t.farDark} />
                <rect x={tx - 30 * S} y={horizon - 264 * S} width={60 * S} height={8 * S} rx={2 * S} fill={t.farDark} />
                {/* tapering shaft + spire + beacon */}
                <path
                  d={`M${tx - 16 * S} ${horizon - 290 * S} L${tx + 16 * S} ${horizon - 290 * S} L${tx + 4 * S} ${horizon - 350 * S} L${tx - 4 * S} ${horizon - 350 * S} Z`}
                  fill={t.farDark}
                />
                <line x1={tx} y1={horizon - 350 * S} x2={tx} y2={horizon - 368 * S} stroke={t.farDark} strokeWidth={3 * S} />
                <circle cx={tx} cy={horizon - 368 * S} r={4 * S} fill="#FFE082" opacity="0.9" />
              </g>
            );
          })()}
        </g>
      )}
      {t.id === "bigben" && (
        <g>
          {/* the Thames — a water band along the horizon */}
          <rect y={horizon - 44 * S} width={WORLD_W} height={44 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 44 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 22 * S} rx={0.26 * WORLD_W} ry={18 * S} fill="#FFE9B0" opacity="0.16" />
          {bg.distant.map((d, i) => (
            <path
              key={`w${i}`}
              d={`M${d.x} ${horizon - 32 * S + (i % 3) * 10 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* Westminster skyline — grey stone blocks with pitched
              roofs, chimneys and lit windows */}
          {bg.distant.map((d, i) => {
            const y = horizon - 44 * S - d.h;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 20 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={t.farDark}
                  opacity="0.9"
                />
                {i % 2 === 0 && (
                  <rect x={d.x + d.w * 0.68} y={y - 28 * S} width={9 * S} height={16 * S} fill={t.farDark} />
                )}
                <rect x={d.x + 12 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.4" />
                <rect x={d.x + d.w - 24 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity="0.55" />
              </g>
            );
          })}
          {/* a low arched bridge over the Thames */}
          <g stroke={t.farDark} strokeWidth={8 * S} fill="none" opacity="0.9">
            <path d={`M${0.06 * WORLD_W} ${horizon} Q${0.16 * WORLD_W} ${horizon - 64 * S} ${0.26 * WORLD_W} ${horizon}`} />
          </g>
          <g stroke={t.farDark} strokeWidth={3 * S} opacity="0.9">
            <line x1={0.11 * WORLD_W} y1={horizon - 22 * S} x2={0.11 * WORLD_W} y2={horizon} />
            <line x1={0.16 * WORLD_W} y1={horizon - 32 * S} x2={0.16 * WORLD_W} y2={horizon} />
            <line x1={0.21 * WORLD_W} y1={horizon - 22 * S} x2={0.21 * WORLD_W} y2={horizon} />
          </g>
          {/* Big Ben — the clock tower, right of centre, with its
              spire and glowing clock face */}
          <g opacity="0.95">
            <ellipse cx={0.76 * WORLD_W + 8 * S} cy={horizon - 2} rx={64 * S} ry={7 * S} fill="#0B2233" opacity="0.12" />
            <rect x={0.76 * WORLD_W - 35 * S} y={horizon - 44 * S - 216 * S} width={70 * S} height={216 * S} fill={t.farDark} />
            <rect x={0.76 * WORLD_W - 35 * S} y={horizon - 44 * S - 216 * S} width={5 * S} height={216 * S} fill="#FFFFFF" opacity="0.14" />
            <path
              d={`M${0.76 * WORLD_W - 40 * S} ${horizon - 44 * S - 216 * S} L${0.76 * WORLD_W} ${horizon - 44 * S - 258 * S} L${0.76 * WORLD_W + 40 * S} ${horizon - 44 * S - 216 * S} Z`}
              fill={t.far}
            />
            <line x1={0.76 * WORLD_W} y1={horizon - 44 * S - 258 * S} x2={0.76 * WORLD_W} y2={horizon - 44 * S - 274 * S} stroke={t.farDark} strokeWidth={3 * S} />
            <circle cx={0.76 * WORLD_W} cy={horizon - 44 * S - 186 * S} r={18 * S} fill="#FFF8E1" opacity="0.95" />
            <circle cx={0.76 * WORLD_W} cy={horizon - 44 * S - 186 * S} r={18 * S} fill="none" stroke={t.farDark} strokeWidth={2.5 * S} />
            <path
              d={`M${0.76 * WORLD_W} ${horizon - 44 * S - 186 * S} L${0.76 * WORLD_W} ${horizon - 44 * S - 197 * S} M${0.76 * WORLD_W} ${horizon - 44 * S - 186 * S} L${0.76 * WORLD_W + 9 * S} ${horizon - 44 * S - 182 * S}`}
              stroke={t.farDark}
              strokeWidth={2.5 * S}
              strokeLinecap="round"
            />
            <rect x={0.76 * WORLD_W - 8 * S} y={horizon - 44 * S - 40 * S} width={16 * S} height={40 * S} rx={2 * S} fill={t.far} />
          </g>
        </g>
      )}
      {t.id === "neuschwanstein" && (
        <g>
          {/* Alpine peaks behind — blue-grey, with snow caps */}
          <g>
            <path d={`M${0.02 * WORLD_W} ${horizon} L${0.2 * WORLD_W} ${horizon - 260 * S} L${0.38 * WORLD_W} ${horizon} Z`} fill={t.farDark} opacity="0.85" />
            <path d={`M${0.14 * WORLD_W} ${horizon - 192 * S} L${0.2 * WORLD_W} ${horizon - 260 * S} L${0.26 * WORLD_W} ${horizon - 192 * S} L${0.22 * WORLD_W} ${horizon - 208 * S} L${0.2 * WORLD_W} ${horizon - 196 * S} L${0.18 * WORLD_W} ${horizon - 208 * S} Z`} fill="#FFFFFF" opacity="0.9" />
            <path d={`M${0.3 * WORLD_W} ${horizon} L${0.5 * WORLD_W} ${horizon - 300 * S} L${0.7 * WORLD_W} ${horizon} Z`} fill={t.far} opacity="0.9" />
            <path d={`M${0.44 * WORLD_W} ${horizon - 228 * S} L${0.5 * WORLD_W} ${horizon - 300 * S} L${0.56 * WORLD_W} ${horizon - 228 * S} L${0.52 * WORLD_W} ${horizon - 246 * S} L${0.5 * WORLD_W} ${horizon - 232 * S} L${0.48 * WORLD_W} ${horizon - 246 * S} Z`} fill="#FFFFFF" opacity="0.9" />
            <path d={`M${0.62 * WORLD_W} ${horizon} L${0.82 * WORLD_W} ${horizon - 240 * S} L${1 * WORLD_W} ${horizon} Z`} fill={t.farDark} opacity="0.85" />
            <path d={`M${0.77 * WORLD_W} ${horizon - 180 * S} L${0.82 * WORLD_W} ${horizon - 240 * S} L${0.87 * WORLD_W} ${horizon - 180 * S} L${0.84 * WORLD_W} ${horizon - 194 * S} L${0.82 * WORLD_W} ${horizon - 184 * S} L${0.8 * WORLD_W} ${horizon - 194 * S} Z`} fill="#FFFFFF" opacity="0.9" />
          </g>
          {/* the lake at the foot of the mountains */}
          <rect y={horizon - 36 * S} width={WORLD_W} height={36 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 36 * S} width={WORLD_W} height={4 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.2 * WORLD_W} cy={horizon - 18 * S} rx={0.2 * WORLD_W} ry={14 * S} fill="#FFE9B0" opacity="0.16" />
          {/* pine tree line along the lake shore */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <rect x={d.x - 3 * S} y={horizon - d.h * 0.3} width={6 * S} height={d.h * 0.3} fill={t.farDark} />
              <path
                d={`M${d.x} ${horizon - d.h} L${d.x - d.w * 0.3} ${horizon - d.h * 0.42} L${d.x - d.w * 0.14} ${horizon - d.h * 0.42} L${d.x - d.w * 0.36} ${horizon - d.h * 0.16} L${d.x + d.w * 0.36} ${horizon - d.h * 0.16} L${d.x + d.w * 0.14} ${horizon - d.h * 0.42} L${d.x + d.w * 0.3} ${horizon - d.h * 0.42} Z`}
                fill={i % 2 ? t.far : t.farDark}
              />
              <path
                d={`M${d.x} ${horizon - d.h} L${d.x - d.w * 0.3} ${horizon - d.h * 0.42} L${d.x - d.w * 0.14} ${horizon - d.h * 0.42} L${d.x} ${horizon - d.h * 0.55} Z`}
                fill="#FFFFFF"
                opacity="0.12"
              />
            </g>
          ))}
          {/* the castle on its hill — white keep, blue cone roofs */}
          <g>
            <ellipse cx={0.62 * WORLD_W} cy={horizon - 8 * S} rx={0.24 * WORLD_W} ry={64 * S} fill={t.hillDark} opacity="0.9" />
            <ellipse cx={0.58 * WORLD_W} cy={horizon - 26 * S} rx={0.13 * WORLD_W} ry={30 * S} fill={t.hill} opacity="0.8" />
            <g transform={`translate(${0.62 * WORLD_W} ${horizon - 62 * S}) scale(${S})`}>
              <ellipse cx="4" cy="1" rx="90" ry="6" fill="#0B2233" opacity="0.12" />
              {/* turrets */}
              <rect x="-78" y="-58" width="26" height="58" fill="#F5EDD8" />
              <rect x="52" y="-58" width="26" height="58" fill="#F5EDD8" />
              <path d="M-80 -58 L-65 -88 L-50 -58 Z" fill={t.roof} />
              <path d="M50 -58 L65 -88 L80 -58 Z" fill={t.roof} />
              <path d="M-65 -88 L-50 -58 L-58 -58 L-65 -74 Z" fill="#2C5F87" opacity="0.5" />
              <path d="M65 -88 L80 -58 L72 -58 L65 -74 Z" fill="#2C5F87" opacity="0.5" />
              {/* keep + tall tower */}
              <rect x="-42" y="-76" width="84" height="76" fill="#F5EDD8" />
              <rect x="36" y="-76" width="6" height="76" fill="#D9C49A" opacity="0.7" />
              <rect x="-42" y="-76" width="4" height="76" fill="#FFFFFF" opacity="0.25" />
              <rect x="-16" y="-108" width="32" height="32" fill="#F5EDD8" />
              <path d="M-20 -108 L0 -140 L20 -108 Z" fill={t.roof} />
              <path d="M0 -140 L20 -108 L10 -108 L0 -124 Z" fill="#2C5F87" opacity="0.5" />
              <circle cx="0" cy="-140" r="3" fill="#E8B93C" />
              {/* battlements + warm windows */}
              <g fill="#F5EDD8">
                <rect x="-42" y="-82" width="8" height="6" />
                <rect x="-28" y="-82" width="8" height="6" />
                <rect x="-14" y="-82" width="8" height="6" />
                <rect x="0" y="-82" width="8" height="6" />
                <rect x="14" y="-82" width="8" height="6" />
                <rect x="28" y="-82" width="8" height="6" />
              </g>
              <g fill="#FFE082">
                <rect x="-72" y="-44" width="8" height="12" rx="1" />
                <rect x="64" y="-44" width="8" height="12" rx="1" />
                <rect x="-30" y="-60" width="9" height="13" rx="1" />
                <rect x="-4" y="-60" width="9" height="13" rx="1" />
                <rect x="21" y="-60" width="9" height="13" rx="1" />
                <rect x="-30" y="-34" width="9" height="13" rx="1" />
                <rect x="21" y="-34" width="9" height="13" rx="1" />
              </g>
              <path d="M-7 0 L-7 -20 Q-7 -27 0 -27 Q7 -27 7 -20 L7 0 Z" fill="#8B5A2B" />
            </g>
          </g>
        </g>
      )}
      {t.id === "amsterdam" && (
        <g>
          {/* the canal — a water band along the horizon */}
          <rect y={horizon - 30 * S} width={WORLD_W} height={30 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 30 * S} width={WORLD_W} height={4 * S} fill="#FFFFFF" opacity="0.25" />
          {bg.distant.map((d, i) => (
            <path
              key={`w${i}`}
              d={`M${d.x} ${horizon - 20 * S + (i % 2) * 8 * S} q${10 * S} ${-3 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={1.8 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.4 + (i % 4) * 0.6, -(i * 0.8))}
            />
          ))}
          {/* canal houses — narrow gabled fronts in a row, each a
              different height, with stepped gables and lit windows */}
          {bg.distant.map((d, i) => {
            const y = horizon - 30 * S - d.h;
            const hw = d.w * 0.78;
            const hx = d.x - hw / 2 + d.w * 0.1;
            return (
              <g key={i}>
                <rect x={hx} y={y} width={hw} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={hx} y={y} width={4 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* stepped gable */}
                <rect x={hx + hw * 0.14} y={y - 12 * S} width={hw * 0.72} height={12 * S} fill={i % 2 ? t.far : t.farDark} />
                <rect x={hx + hw * 0.28} y={y - 22 * S} width={hw * 0.44} height={10 * S} fill={i % 2 ? t.far : t.farDark} />
                <rect x={hx + hw * 0.4} y={y - 30 * S} width={hw * 0.2} height={8 * S} fill={t.accent} opacity="0.85" />
                {/* windows, some warm-lit */}
                <rect x={hx + hw * 0.16} y={y + 12 * S} width={hw * 0.24} height={16 * S} rx={1 * S} fill="#FFE082" opacity="0.55" />
                <rect x={hx + hw * 0.6} y={y + 12 * S} width={hw * 0.24} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.4" />
                <rect x={hx + hw * 0.16} y={y + 36 * S} width={hw * 0.24} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.4" />
                <rect x={hx + hw * 0.6} y={y + 36 * S} width={hw * 0.24} height={16 * S} rx={1 * S} fill="#FFE082" opacity="0.55" />
                <rect x={hx + hw * 0.38} y={horizon - 30 * S - 26 * S} width={hw * 0.24} height={26 * S} rx={1 * S} fill={t.farDark} />
              </g>
            );
          })}
          {/* two windmills on the far bank, sails turning slowly */}
          {[0.12, 0.88].map((xf, wi) => {
            const wx = xf * WORLD_W;
            const hubY = horizon - 150 * S;
            return (
              <g key={wi} opacity="0.95">
                <ellipse cx={wx + 6 * S} cy={horizon - 2} rx={60 * S} ry={6 * S} fill="#0B2233" opacity="0.12" />
                <path
                  d={`M${wx - 42 * S} ${horizon} L${wx - 26 * S} ${horizon - 118 * S} L${wx + 26 * S} ${horizon - 118 * S} L${wx + 42 * S} ${horizon} Z`}
                  fill={t.farDark}
                />
                <path d={`M${wx - 26 * S} ${horizon - 118 * S} L${wx} ${horizon - 140 * S} L${wx + 26 * S} ${horizon - 118 * S} Z`} fill={t.far} />
                <g className="otto-amb-spin-slow" style={animStyle(26 + wi * 5, -(wi * 9))}>
                  <g stroke={t.farDark} strokeWidth={3 * S}>
                    <line x1={wx} y1={hubY} x2={wx} y2={hubY - 56 * S} />
                    <line x1={wx} y1={hubY} x2={wx + 56 * S} y2={hubY} />
                    <line x1={wx} y1={hubY} x2={wx} y2={hubY + 56 * S} />
                    <line x1={wx} y1={hubY} x2={wx - 56 * S} y2={hubY} />
                  </g>
                  <g fill="#FFFFFF" opacity="0.85">
                    <rect x={wx + 2 * S} y={hubY - 52 * S} width={12 * S} height={46 * S} rx={2 * S} />
                    <rect x={wx + 6 * S} y={hubY + 2 * S} width={46 * S} height={12 * S} rx={2 * S} />
                    <rect x={wx - 14 * S} y={hubY + 6 * S} width={12 * S} height={46 * S} rx={2 * S} />
                    <rect x={wx - 52 * S} y={hubY - 14 * S} width={46 * S} height={12 * S} rx={2 * S} />
                  </g>
                </g>
                <circle cx={wx} cy={hubY} r={6 * S} fill={t.farDark} />
              </g>
            );
          })}
          {/* a small arched bridge over the canal */}
          <g stroke={t.farDark} strokeWidth={7 * S} fill="none" opacity="0.9">
            <path d={`M${0.44 * WORLD_W} ${horizon} Q${0.5 * WORLD_W} ${horizon - 44 * S} ${0.56 * WORLD_W} ${horizon}`} />
          </g>
          <g stroke={t.farDark} strokeWidth={2.5 * S} opacity="0.9">
            <line x1={0.47 * WORLD_W} y1={horizon - 14 * S} x2={0.47 * WORLD_W} y2={horizon} />
            <line x1={0.5 * WORLD_W} y1={horizon - 20 * S} x2={0.5 * WORLD_W} y2={horizon} />
            <line x1={0.53 * WORLD_W} y1={horizon - 14 * S} x2={0.53 * WORLD_W} y2={horizon} />
          </g>
        </g>
      )}
      {t.id === "santorini" && (
        <g>
          {/* the Aegean — a wide sea band along the horizon */}
          <rect y={horizon - 70 * S} width={WORLD_W} height={70 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 70 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.2 * WORLD_W} cy={horizon - 34 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.18" />
          {bg.distant.map((d, i) => (
            <path
              key={`w${i}`}
              d={`M${d.x} ${horizon - 54 * S + (i % 3) * 16 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* the cliff — warm stone rising from the sea on the right */}
          <path
            d={`M${0.52 * WORLD_W} ${horizon} L${0.6 * WORLD_W} ${horizon - 110 * S} L${WORLD_W} ${horizon - 140 * S} L${WORLD_W} ${horizon} Z`}
            fill="#D9CDB4"
            opacity="0.95"
          />
          <path
            d={`M${0.52 * WORLD_W} ${horizon} L${0.6 * WORLD_W} ${horizon - 110 * S} L${0.66 * WORLD_W} ${horizon - 112 * S} L${0.58 * WORLD_W} ${horizon} Z`}
            fill="#FFFFFF"
            opacity="0.14"
          />
          <ellipse cx={0.2 * WORLD_W} cy={horizon - 6 * S} rx={0.24 * WORLD_W} ry={40 * S} fill="#D9CDB4" opacity="0.8" />
          {/* white clifftop village — cubes stepping up the cliff,
              blue domes and bougainvillaea among them */}
          {bg.distant.map((d, i) => {
            const cliffTop =
              d.x < 0.52 * WORLD_W
                ? horizon - 30 * S
                : horizon - 110 * S - ((d.x - 0.52 * WORLD_W) / (0.48 * WORLD_W)) * 30 * S;
            const y = cliffTop - d.h * 0.8;
            const domed = i % 3 === 0;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w * 0.8} height={d.h * 0.8} fill="#FFFFFF" opacity="0.95" />
                <rect x={d.x} y={y} width={4 * S} height={d.h * 0.8} fill="#FFFFFF" opacity="0.4" />
                <rect x={d.x + d.w * 0.8 - 5 * S} y={y} width={5 * S} height={d.h * 0.8} fill="#D9DEE3" opacity="0.7" />
                {domed && (
                  <g>
                    <rect x={d.x + d.w * 0.24} y={y - 12 * S} width={d.w * 0.32} height={12 * S} fill="#FFFFFF" opacity="0.95" />
                    <path
                      d={`M${d.x + d.w * 0.2} ${y - 12 * S} A${d.w * 0.2} ${d.w * 0.2} 0 0 1 ${d.x + d.w * 0.6} ${y - 12 * S} Z`}
                      fill={t.accent}
                    />
                    <line x1={d.x + d.w * 0.4} y1={y - 12 * S - d.w * 0.2} x2={d.x + d.w * 0.4} y2={y - 12 * S - d.w * 0.2 - 10 * S} stroke="#37474F" strokeWidth={1.6 * S} />
                    <line x1={d.x + d.w * 0.4 - 5 * S} y1={y - 12 * S - d.w * 0.2 - 5 * S} x2={d.x + d.w * 0.4 + 5 * S} y2={y - 12 * S - d.w * 0.2 - 5 * S} stroke="#37474F" strokeWidth={1.6 * S} />
                  </g>
                )}
                <rect x={d.x + d.w * 0.14} y={y + 12 * S} width={10 * S} height={14 * S} rx={1 * S} fill="#2E6FB4" opacity="0.8" />
                <rect x={d.x + d.w * 0.52} y={y + 12 * S} width={10 * S} height={14 * S} rx={1 * S} fill="#2E6FB4" opacity="0.8" />
                {i % 4 === 1 && (
                  <g fill="#E87AA0" opacity="0.9">
                    <circle cx={d.x + d.w * 0.3} cy={y + d.h * 0.7} r={4 * S} />
                    <circle cx={d.x + d.w * 0.45} cy={y + d.h * 0.75} r={3.4 * S} />
                    <circle cx={d.x + d.w * 0.6} cy={y + d.h * 0.68} r={3.8 * S} />
                  </g>
                )}
              </g>
            );
          })}
          {/* the big blue-domed church, centre-left on the cliff */}
          <g opacity="0.98">
            <rect x={0.3 * WORLD_W - 60 * S} y={horizon - 30 * S - 70 * S} width={120 * S} height={70 * S} fill="#FFFFFF" />
            <rect x={0.3 * WORLD_W + 52 * S} y={horizon - 30 * S - 70 * S} width={8 * S} height={70 * S} fill="#D9DEE3" opacity="0.7" />
            <rect x={0.3 * WORLD_W - 26 * S} y={horizon - 30 * S - 92 * S} width={52 * S} height={22 * S} fill="#FFFFFF" />
            <path
              d={`M${0.3 * WORLD_W - 34 * S} ${horizon - 30 * S - 92 * S} A34 ${34} 0 0 1 ${0.3 * WORLD_W + 34 * S} ${horizon - 30 * S - 92 * S} Z`}
              fill={t.accent}
            />
            <ellipse cx={0.3 * WORLD_W - 14 * S} cy={horizon - 30 * S - 112 * S} rx={12 * S} ry={7 * S} fill="#FFFFFF" opacity="0.35" transform={`rotate(-30 ${0.3 * WORLD_W - 14 * S} ${horizon - 30 * S - 112 * S})`} />
            <path
              d={`M${0.3 * WORLD_W} ${horizon - 30 * S - 126 * S} L${0.3 * WORLD_W} ${horizon - 30 * S - 144 * S} M${0.3 * WORLD_W - 8 * S} ${horizon - 30 * S - 138 * S} L${0.3 * WORLD_W + 8 * S} ${horizon - 30 * S - 138 * S}`}
              stroke="#37474F"
              strokeWidth={2.5 * S}
              strokeLinecap="round"
            />
            <rect x={0.3 * WORLD_W - 40 * S} y={horizon - 30 * S - 54 * S} width={14 * S} height={18 * S} rx={1 * S} fill="#2E6FB4" opacity="0.85" />
            <rect x={0.3 * WORLD_W + 26 * S} y={horizon - 30 * S - 54 * S} width={14 * S} height={18 * S} rx={1 * S} fill="#2E6FB4" opacity="0.85" />
            <path
              d={`M${0.3 * WORLD_W - 10 * S} ${horizon - 30 * S} L${0.3 * WORLD_W - 10 * S} ${horizon - 30 * S - 26 * S} Q${0.3 * WORLD_W} ${horizon - 30 * S - 34 * S} ${0.3 * WORLD_W + 10 * S} ${horizon - 30 * S - 26 * S} L${0.3 * WORLD_W + 10 * S} ${horizon - 30 * S} Z`}
              fill="#2E6FB4"
            />
          </g>
        </g>
      )}
      {t.id === "square" && (
        <g>
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            const cols = Math.max(1, Math.floor(d.w / (30 * S)));
            const rows = Math.max(1, Math.floor(d.h / (38 * S)));
            const roofKind = i % 3;
            return (
              <g key={i}>
                {/* soft shadow at the base, offset down-right */}
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* roof: gable / flat parapet / dome */}
                {roofKind === 0 && (
                  <path
                    d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 18 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                    fill={i % 3 === 0 ? t.accent : t.farDark}
                    opacity="0.85"
                  />
                )}
                {roofKind === 1 && (
                  <rect x={d.x - 3 * S} y={y - 8 * S} width={d.w + 6 * S} height={8 * S} fill={t.farDark} />
                )}
                {roofKind === 2 && (
                  /* colourful onion dome (Red Square) — bulb + ribs + spire */
                  <g>
                    <path
                      d={`M${d.x + d.w * 0.05} ${y} Q${d.x - d.w * 0.02} ${y - d.w * 0.24} ${d.x + d.w * 0.22} ${y - d.w * 0.38} Q${d.x + d.w * 0.4} ${y - d.w * 0.5} ${d.x + d.w / 2} ${y - d.w * 0.62} Q${d.x + d.w * 0.6} ${y - d.w * 0.5} ${d.x + d.w * 0.78} ${y - d.w * 0.38} Q${d.x + d.w * 1.02} ${y - d.w * 0.24} ${d.x + d.w * 0.95} ${y} Z`}
                      fill={["#C0392B", "#2E7FC2", "#3E9B4F", "#E8B93C", "#8B6BAE"][i % 5]}
                      opacity="0.95"
                    />
                    {/* ribs + sunlit left edge of the bulb */}
                    <path
                      d={`M${d.x + d.w / 2} ${y - d.w * 0.62} Q${d.x + d.w * 0.3} ${y - d.w * 0.34} ${d.x + d.w * 0.24} ${y} M${d.x + d.w / 2} ${y - d.w * 0.62} Q${d.x + d.w * 0.7} ${y - d.w * 0.34} ${d.x + d.w * 0.76} ${y}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={1.6 * S}
                      opacity="0.3"
                    />
                    <path
                      d={`M${d.x + d.w * 0.05} ${y} Q${d.x - d.w * 0.02} ${y - d.w * 0.24} ${d.x + d.w * 0.22} ${y - d.w * 0.38}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={2 * S}
                      strokeLinecap="round"
                      opacity="0.25"
                    />
                    {/* spire + golden ball */}
                    <line x1={d.x + d.w / 2} y1={y - d.w * 0.62} x2={d.x + d.w / 2} y2={y - d.w * 0.72} stroke={t.farDark} strokeWidth={1.6 * S} />
                    <circle cx={d.x + d.w / 2} cy={y - d.w * 0.74} r={2.6 * S} fill="#E8B93C" />
                  </g>
                )}
                {/* chimney */}
                {i % 2 === 0 && (
                  <rect x={d.x + d.w * 0.68} y={y - 26 * S} width={10 * S} height={26 * S} fill={t.farDark} />
                )}
                {Array.from({ length: cols }, (_, c) =>
                  Array.from({ length: rows }, (_, rw) => (
                    <rect
                      key={`${c}-${rw}`}
                      x={d.x + 10 * S + c * 30 * S}
                      y={y + 14 * S + rw * 38 * S}
                      width={12 * S}
                      height={16 * S}
                      rx={1 * S}
                      fill={(c + rw + i) % 4 === 0 ? "#FFE082" : "#FFFFFF"}
                      opacity={0.35 + ((c + rw + i) % 3) * 0.12}
                    />
                  ))
                )}
                {/* shopfront awning at street level */}
                <rect x={d.x + 8 * S} y={horizon - 30 * S} width={d.w - 16 * S} height={12 * S} rx={2 * S} fill={i % 2 ? t.accent : "#FFFFFF"} opacity="0.8" />
              </g>
            );
          })}
          {/* Kremlin wall — crenellated red wall along the square,
              in front of the facades behind it */}
          <g>
            <rect x={0} y={horizon - 44 * S} width={WORLD_W} height={44 * S} fill="#8F3A2E" />
            {/* lit top edge (sun is top-left) */}
            <rect x={0} y={horizon - 44 * S} width={WORLD_W} height={3 * S} fill="#FFFFFF" opacity="0.12" />
            {/* swallow-tail merlons along the top */}
            {Array.from({ length: 20 }, (_, i) => {
              const mx = i * (WORLD_W / 20);
              const mw = WORLD_W / 20;
              return (
                <path
                  key={i}
                  d={`M${mx} ${horizon - 44 * S} L${mx} ${horizon - 54 * S} L${mx + mw * 0.3} ${horizon - 54 * S} L${mx + mw * 0.5} ${horizon - 47 * S} L${mx + mw * 0.7} ${horizon - 54 * S} L${mx + mw} ${horizon - 54 * S} L${mx + mw} ${horizon - 44 * S} Z`}
                  fill="#8F3A2E"
                />
              );
            })}
            {/* white stone trim band + loopholes */}
            <rect x={0} y={horizon - 30 * S} width={WORLD_W} height={2.5 * S} fill="#F2E3BE" opacity="0.45" />
            {Array.from({ length: 26 }, (_, i) => (
              <rect key={i} x={0.02 * WORLD_W + i * 0.037 * WORLD_W} y={horizon - 22 * S} width={5 * S} height={10 * S} rx={2 * S} fill="#5E2A20" opacity="0.7" />
            ))}
            {/* two small wall towers with green pyramid roofs */}
            {[0.36, 0.72].map((xf) => (
              <g key={xf}>
                <rect x={xf * WORLD_W - 26 * S} y={horizon - 96 * S} width={52 * S} height={96 * S} fill="#A83A2E" />
                <rect x={xf * WORLD_W - 26 * S} y={horizon - 96 * S} width={5 * S} height={96 * S} fill="#FFFFFF" opacity="0.14" />
                <path d={`M${xf * WORLD_W - 30 * S} ${horizon - 96 * S} L${xf * WORLD_W} ${horizon - 122 * S} L${xf * WORLD_W + 30 * S} ${horizon - 96 * S} Z`} fill="#2E6B4F" />
                <rect x={xf * WORLD_W - 6 * S} y={horizon - 78 * S} width={12 * S} height={14 * S} rx={2 * S} fill="#5E2A20" opacity="0.8" />
                <rect x={xf * WORLD_W - 4 * S} y={horizon - 40 * S} width={8 * S} height={40 * S} fill="#5E2A20" opacity="0.55" />
              </g>
            ))}
          </g>
          {/* St Basil's Cathedral — a cluster of colourful onion
              domes on white towers, left of the square */}
          <g>
            {/* white base block with red trim + arched windows */}
            <rect x={0.095 * WORLD_W} y={horizon - 64 * S} width={0.165 * WORLD_W} height={64 * S} fill="#F2E3BE" />
            <rect x={0.095 * WORLD_W} y={horizon - 64 * S} width={0.165 * WORLD_W} height={4 * S} fill="#C0392B" opacity="0.8" />
            <rect x={0.095 * WORLD_W} y={horizon - 64 * S} width={5 * S} height={64 * S} fill="#FFFFFF" opacity="0.18" />
            {[0.115, 0.15, 0.185, 0.22, 0.245].map((xf) => (
              <path
                key={xf}
                d={`M${xf * WORLD_W - 8 * S} ${horizon - 8 * S} L${xf * WORLD_W - 8 * S} ${horizon - 30 * S} Q${xf * WORLD_W} ${horizon - 40 * S} ${xf * WORLD_W + 8 * S} ${horizon - 30 * S} L${xf * WORLD_W + 8 * S} ${horizon - 8 * S} Z`}
                fill="#8F3A2E"
                opacity="0.75"
              />
            ))}
            {([
              { x: 0.115, top: 96, w: 64, c: "#C0392B" },
              { x: 0.145, top: 118, w: 72, c: "#2E7FC2" },
              { x: 0.18, top: 150, w: 84, c: "#E8B93C" },
              { x: 0.215, top: 112, w: 70, c: "#3E9B4F" },
              { x: 0.245, top: 92, w: 60, c: "#8B6BAE" },
            ] as const).map((dm) => {
              const cx = dm.x * WORLD_W;
              const hd = dm.w * 0.95; // dome height, in S units
              const tipY = horizon - dm.top * S;
              const baseY = tipY + hd * S;
              const hw = (dm.w * S) / 2;
              return (
                <g key={dm.x}>
                  {/* tower under the dome */}
                  <rect x={cx - hw * 0.55} y={baseY} width={hw * 1.1} height={horizon - baseY} fill="#F2E3BE" />
                  <rect x={cx - hw * 0.55} y={baseY} width={4 * S} height={horizon - baseY} fill="#FFFFFF" opacity="0.18" />
                  <rect x={cx - hw * 0.7} y={baseY - 8 * S} width={hw * 1.4} height={8 * S} fill="#C0392B" opacity="0.85" />
                  {/* onion bulb */}
                  <path
                    d={`M${cx - hw} ${baseY} Q${cx - hw * 1.24} ${baseY - hd * S * 0.42} ${cx - hw * 0.56} ${baseY - hd * S * 0.68} Q${cx - hw * 0.2} ${baseY - hd * S * 0.88} ${cx} ${tipY} Q${cx + hw * 0.2} ${baseY - hd * S * 0.88} ${cx + hw * 0.56} ${baseY - hd * S * 0.68} Q${cx + hw * 1.24} ${baseY - hd * S * 0.42} ${cx + hw} ${baseY} Z`}
                    fill={dm.c}
                  />
                  {/* ribs + sunlit left edge */}
                  <path
                    d={`M${cx} ${tipY} Q${cx - hw * 0.6} ${baseY - hd * S * 0.34} ${cx - hw * 0.5} ${baseY} M${cx} ${tipY} Q${cx + hw * 0.6} ${baseY - hd * S * 0.34} ${cx + hw * 0.5} ${baseY}`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={1.6 * S}
                    opacity="0.3"
                  />
                  {/* little gold cross on top */}
                  <path
                    d={`M${cx} ${tipY - 14 * S} L${cx} ${tipY} M${cx - 5 * S} ${tipY - 10 * S} L${cx + 5 * S} ${tipY - 10 * S}`}
                    stroke="#E8B93C"
                    strokeWidth={1.8 * S}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>
          {/* Spasskaya Tower — the Kremlin clock tower, centre of
              the square: red brick, white trim, green spire, red star */}
          <g>
            <ellipse cx={WORLD_W / 2 + 8 * S} cy={horizon - 2} rx={70 * S} ry={7 * S} fill="#0B2233" opacity="0.12" />
            <rect x={WORLD_W / 2 - 52 * S} y={horizon - 168 * S} width={104 * S} height={168 * S} fill="#A83A2E" />
            {/* lit left edge (sun is top-left) */}
            <rect x={WORLD_W / 2 - 52 * S} y={horizon - 168 * S} width={6 * S} height={168 * S} fill="#FFFFFF" opacity="0.14" />
            {/* white stone trim bands + quoins */}
            <g fill="#F2E3BE" opacity="0.55">
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 108 * S} width={104 * S} height={4 * S} />
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 62 * S} width={104 * S} height={4 * S} />
            </g>
            <g fill="#F2E3BE" opacity="0.4">
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 160 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 140 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 96 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 - 52 * S} y={horizon - 76 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 + 44 * S} y={horizon - 160 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 + 44 * S} y={horizon - 140 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 + 44 * S} y={horizon - 96 * S} width={8 * S} height={6 * S} />
              <rect x={WORLD_W / 2 + 44 * S} y={horizon - 76 * S} width={8 * S} height={6 * S} />
            </g>
            {/* green pyramid spire roof */}
            <path d={`M${WORLD_W / 2 - 58 * S} ${horizon - 168 * S} L${WORLD_W / 2} ${horizon - 208 * S} L${WORLD_W / 2 + 58 * S} ${horizon - 168 * S} Z`} fill="#2E6B4F" />
            <path d={`M${WORLD_W / 2 - 58 * S} ${horizon - 168 * S} L${WORLD_W / 2} ${horizon - 208 * S}`} stroke="#FFFFFF" strokeWidth={2 * S} strokeLinecap="round" opacity="0.25" />
            {/* clock face */}
            <circle cx={WORLD_W / 2} cy={horizon - 132 * S} r={20 * S} fill="#FFFFFF" opacity="0.92" />
            <circle cx={WORLD_W / 2} cy={horizon - 132 * S} r={16 * S} fill="none" stroke={t.farDark} strokeWidth={2 * S} />
            <path d={`M${WORLD_W / 2} ${horizon - 132 * S} L${WORLD_W / 2} ${horizon - 144 * S} M${WORLD_W / 2} ${horizon - 132 * S} L${WORLD_W / 2 + 9 * S} ${horizon - 129 * S}`} stroke={t.farDark} strokeWidth={2 * S} strokeLinecap="round" />
            {/* arched gate at the base */}
            <path d={`M${WORLD_W / 2 - 14 * S} ${horizon} L${WORLD_W / 2 - 14 * S} ${horizon - 34 * S} Q${WORLD_W / 2} ${horizon - 48 * S} ${WORLD_W / 2 + 14 * S} ${horizon - 34 * S} L${WORLD_W / 2 + 14 * S} ${horizon} Z`} fill="#5E2A20" />
            {/* red star on the spire, glowing gently */}
            <g className="otto-amb-pulse-soft" style={animStyle(4.2, -1.1)}>
              <g transform={`translate(${WORLD_W / 2} ${horizon - 218 * S}) scale(${S})`}>
                <circle cx="0" cy="0" r="10" fill="#D64541" opacity="0.25" />
                <path d="M0 -9 L2.6 -2.8 L9 -2.8 L3.7 1 L5.6 7.3 L0 3.6 L-5.6 7.3 L-3.7 1 L-9 -2.8 L-2.6 -2.8 Z" fill="#D64541" stroke="#A92E2A" strokeWidth="0.8" />
                <circle cx="-2" cy="-3" r="1.2" fill="#FF8A7A" opacity="0.9" />
              </g>
            </g>
          </g>
          {/* string lights strung between the rooftops, twinkling
              gently — two sagging strings with warm + coloured bulbs */}
          {[0.05, 0.53].map((x0f, si) => {
            const x0 = x0f * WORLD_W;
            const x1 = x0 + 0.42 * WORLD_W;
            const y0 = horizon - 122 * S;
            const yc = horizon - 76 * S;
            const bulbCols = ["#FFE082", "#FF8A7A", "#8FD98F", "#7EC8E3"];
            const bulbs = Array.from({ length: 13 }, (_, i) => {
              const tt = (i + 0.5) / 13;
              const x = x0 + (x1 - x0) * tt;
              const y = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * yc + tt * tt * y0;
              return { x, y, c: bulbCols[i % bulbCols.length] };
            });
            return (
              <g key={si}>
                <path
                  d={`M${x0} ${y0} Q${(x0 + x1) / 2} ${yc} ${x1} ${y0}`}
                  fill="none"
                  stroke="#0B2233"
                  strokeWidth={1.4 * S}
                  opacity="0.35"
                />
                <g className="otto-amb-pulse-soft" style={animStyle(3.6 + si * 0.9, -si * 1.7)}>
                  {bulbs.map((b, i) => (
                    <g key={i}>
                      <circle cx={b.x} cy={b.y + 3 * S} r={5 * S} fill={b.c} opacity="0.25" />
                      <circle cx={b.x} cy={b.y + 3 * S} r={2.6 * S} fill={b.c} />
                      <circle cx={b.x - 0.8 * S} cy={b.y + 2.2 * S} r={0.9 * S} fill="#FFFFFF" opacity="0.9" />
                    </g>
                  ))}
                </g>
              </g>
            );
          })}
        </g>
      )}
      {t.id === "colosseum" && (
        <g>
          {/* distant ruins: broken columns, arch fragments, crumbled
              walls — seeded from the distant layout */}
          {bg.distant.map((d, i) => {
            const kind = i % 3;
            const y = horizon - d.h;
            return (
              <g key={i}>
                <ellipse cx={d.x + 4 * S} cy={horizon - 2} rx={d.w * 0.4} ry={6 * S} fill="#0B2233" opacity="0.1" />
                {kind === 0 && (
                  /* broken column on a plinth */
                  <g>
                    <rect x={d.x - 26 * S} y={horizon - 12 * S} width={52 * S} height={12 * S} fill={t.farDark} />
                    <path
                      d={`M${d.x - 14 * S} ${horizon - 12 * S} L${d.x - 14 * S} ${y + 8 * S} L${d.x - 6 * S} ${y} L${d.x + 2 * S} ${y + 6 * S} L${d.x + 10 * S} ${y} L${d.x + 14 * S} ${y + 8 * S} L${d.x + 14 * S} ${horizon - 12 * S} Z`}
                      fill={i % 2 ? t.far : t.farDark}
                    />
                    <rect x={d.x - 14 * S} y={y + 8 * S} width={4 * S} height={horizon - 12 * S - y - 8 * S} fill="#FFFFFF" opacity="0.12" />
                    <path d={`M${d.x - 7 * S} ${y + 14 * S} L${d.x - 7 * S} ${horizon - 16 * S} M${d.x + 7 * S} ${y + 14 * S} L${d.x + 7 * S} ${horizon - 16 * S}`} stroke={t.farDark} strokeWidth={1.4 * S} opacity="0.6" />
                  </g>
                )}
                {kind === 1 && (
                  /* arch fragment: a standing arch with a broken top */
                  <g>
                    <path
                      d={`M${d.x - d.w / 2} ${horizon} L${d.x - d.w / 2} ${y + 12 * S} L${d.x - d.w * 0.2} ${y} L${d.x + d.w * 0.1} ${y + 10 * S} L${d.x + d.w * 0.32} ${y + 2 * S} L${d.x + d.w / 2} ${y + 12 * S} L${d.x + d.w / 2} ${horizon} Z`}
                      fill={i % 2 ? t.far : t.farDark}
                    />
                    <path
                      d={`M${d.x - d.w * 0.18} ${horizon} L${d.x - d.w * 0.18} ${horizon - d.h * 0.5} Q${d.x} ${horizon - d.h * 0.72} ${d.x + d.w * 0.18} ${horizon - d.h * 0.5} L${d.x + d.w * 0.18} ${horizon} Z`}
                      fill={t.farDark}
                      opacity="0.75"
                    />
                    <rect x={d.x - d.w / 2} y={y + 12 * S} width={5 * S} height={horizon - y - 12 * S} fill="#FFFFFF" opacity="0.12" />
                  </g>
                )}
                {kind === 2 && (
                  /* crumbled wall with a jagged top */
                  <g>
                    <path
                      d={`M${d.x - d.w / 2} ${horizon} L${d.x - d.w / 2} ${horizon - d.h * 0.42} L${d.x - d.w * 0.25} ${horizon - d.h * 0.58} L${d.x} ${horizon - d.h * 0.4} L${d.x + d.w * 0.22} ${horizon - d.h * 0.62} L${d.x + d.w * 0.4} ${horizon - d.h * 0.46} L${d.x + d.w / 2} ${horizon - d.h * 0.55} L${d.x + d.w / 2} ${horizon} Z`}
                      fill={i % 2 ? t.far : t.farDark}
                    />
                    <rect x={d.x - d.w / 2} y={horizon - d.h * 0.42} width={5 * S} height={d.h * 0.42} fill="#FFFFFF" opacity="0.12" />
                  </g>
                )}
              </g>
            );
          })}
          {/* cypress trees — tall, thin, dark green sentinels */}
          {bg.distant.filter((_, i) => i % 2 === 1).map((d, i) => {
            const cx = d.x + 100 * S;
            const h = d.h * 1.25;
            return (
              <g key={`cy${i}`}>
                <ellipse cx={cx + 3 * S} cy={horizon - 2} rx={12 * S} ry={4 * S} fill="#0B2233" opacity="0.1" />
                <rect x={cx - 2 * S} y={horizon - h * 0.1} width={4 * S} height={h * 0.1} fill={t.farDark} />
                <path
                  d={`M${cx} ${horizon - h} Q${cx + 13 * S} ${horizon - h * 0.75} ${cx + 11 * S} ${horizon - h * 0.4} Q${cx + 9 * S} ${horizon - h * 0.12} ${cx} ${horizon - h * 0.08} Q${cx - 9 * S} ${horizon - h * 0.12} ${cx - 11 * S} ${horizon - h * 0.4} Q${cx - 13 * S} ${horizon - h * 0.75} ${cx} ${horizon - h} Z`}
                  fill={i % 2 ? t.leaf : t.leafDark}
                />
                <path
                  d={`M${cx} ${horizon - h} Q${cx - 10 * S} ${horizon - h * 0.6} ${cx - 9 * S} ${horizon - h * 0.25}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={1.6 * S}
                  opacity="0.18"
                />
              </g>
            );
          })}
          {/* a great dome on the skyline (St Peter's), right of centre */}
          <g transform={`translate(${0.8 * WORLD_W} ${horizon}) scale(${S})`}>
            <ellipse cx="4" cy="1" rx="90" ry="6" fill="#0B2233" opacity="0.1" />
            <rect x="-95" y="-34" width="190" height="34" fill={t.far} />
            <rect x="-95" y="-34" width="6" height="34" fill="#FFFFFF" opacity="0.14" />
            <rect x="-34" y="-62" width="68" height="28" fill={t.farDark} />
            <path d="M-40 -62 A40 40 0 0 1 40 -62 Z" fill={t.far} />
            <path d="M-40 -62 A40 40 0 0 1 40 -62" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.2" />
            <rect x="-6" y="-78" width="12" height="16" fill={t.farDark} />
            <circle cx="0" cy="-80" r="4" fill={t.far} />
            <line x1="0" y1="-84" x2="0" y2="-94" stroke={t.farDark} strokeWidth="1.6" />
          </g>
        </g>
      )}
      {t.id === "pyramids" && (
        <g>
          {/* desert dunes rolling to the horizon */}
          <ellipse cx={0.2 * WORLD_W} cy={horizon + 6 * S} rx={0.3 * WORLD_W} ry={34 * S} fill={t.far} opacity="0.55" />
          <ellipse cx={0.72 * WORLD_W} cy={horizon + 4 * S} rx={0.36 * WORLD_W} ry={28 * S} fill={t.farDark} opacity="0.5" />
          {/* the three pyramids — sunlit left face, shaded right face */}
          {([
            { x: 0.3, h: 240, w: 520 },
            { x: 0.56, h: 190, w: 400 },
            { x: 0.76, h: 140, w: 300 },
          ] as const).map((p) => {
            const cx = p.x * WORLD_W;
            const hw = (p.w * S) / 2;
            const top = horizon - p.h * S;
            return (
              <g key={p.x}>
                <polygon points={`${cx},${top} ${cx - hw},${horizon} ${cx},${horizon}`} fill="#E8C87E" />
                <polygon points={`${cx},${top} ${cx + hw},${horizon} ${cx},${horizon}`} fill={t.farDark} />
                {/* sunlit ridge highlight */}
                <path d={`M${cx} ${top} L${cx - hw} ${horizon}`} stroke="#F7E3A8" strokeWidth={2 * S} opacity="0.5" />
                {/* stone courses */}
                <g stroke="#A8844A" strokeWidth={1.2 * S} opacity="0.45">
                  <path d={`M${cx - hw * 0.72} ${horizon - p.h * S * 0.28} L${cx + hw * 0.72} ${horizon - p.h * S * 0.28}`} />
                  <path d={`M${cx - hw * 0.45} ${horizon - p.h * S * 0.55} L${cx + hw * 0.45} ${horizon - p.h * S * 0.55}`} />
                  <path d={`M${cx - hw * 0.2} ${horizon - p.h * S * 0.8} L${cx + hw * 0.2} ${horizon - p.h * S * 0.8}`} />
                </g>
                {/* gold capstone */}
                <polygon points={`${cx},${top} ${cx - hw * 0.07},${top + p.h * S * 0.09} ${cx + hw * 0.07},${top + p.h * S * 0.09}`} fill="#F0BE3C" />
              </g>
            );
          })}
          {/* palm silhouettes at the desert's edge */}
          {[0.08, 0.66, 0.9].map((xf, i) => {
            const px = xf * WORLD_W;
            const ph = (i % 2 === 0 ? 120 : 96) * S;
            return (
              <g key={xf}>
                <path d={`M${px} ${horizon} Q${px - 4 * S} ${horizon - ph * 0.5} ${px + 6 * S} ${horizon - ph}`} fill="none" stroke={t.farDark} strokeWidth={5 * S} strokeLinecap="round" />
                <g fill={t.farDark}>
                  <path d={`M${px + 6 * S} ${horizon - ph} Q${px - 34 * S} ${horizon - ph - 22 * S} ${px - 52 * S} ${horizon - ph + 6 * S} Q${px - 20 * S} ${horizon - ph + 2 * S} ${px + 6 * S} ${horizon - ph} Z`} />
                  <path d={`M${px + 6 * S} ${horizon - ph} Q${px - 10 * S} ${horizon - ph - 34 * S} ${px - 26 * S} ${horizon - ph - 30 * S} Q${px - 6 * S} ${horizon - ph - 12 * S} ${px + 6 * S} ${horizon - ph} Z`} />
                  <path d={`M${px + 6 * S} ${horizon - ph} Q${px + 30 * S} ${horizon - ph - 28 * S} ${px + 44 * S} ${horizon - ph - 20 * S} Q${px + 22 * S} ${horizon - ph - 4 * S} ${px + 6 * S} ${horizon - ph} Z`} />
                  <path d={`M${px + 6 * S} ${horizon - ph} Q${px + 40 * S} ${horizon - ph - 6 * S} ${px + 54 * S} ${horizon - ph + 14 * S} Q${px + 24 * S} ${horizon - ph + 8 * S} ${px + 6 * S} ${horizon - ph} Z`} />
                  <path d={`M${px + 6 * S} ${horizon - ph} Q${px + 8 * S} ${horizon - ph + 22 * S} ${px + 20 * S} ${horizon - ph + 26 * S} Q${px + 14 * S} ${horizon - ph + 6 * S} ${px + 6 * S} ${horizon - ph} Z`} />
                </g>
              </g>
            );
          })}
        </g>
      )}
      {t.id === "petra" && (
        <g>
          {/* canyon walls: rose cliffs framing the Siq gap in the
              middle, with layered strata */}
          <g>
            <path
              d={`M0 ${horizon} L0 ${horizon - 200 * S} L${0.06 * WORLD_W} ${horizon - 236 * S} L${0.12 * WORLD_W} ${horizon - 196 * S} L${0.18 * WORLD_W} ${horizon - 252 * S} L${0.24 * WORLD_W} ${horizon - 210 * S} L${0.3 * WORLD_W} ${horizon - 244 * S} L${0.34 * WORLD_W} ${horizon - 190 * S} L${0.34 * WORLD_W} ${horizon} Z`}
              fill={t.far}
            />
            {/* lit left edge (sun is top-left) */}
            <path d={`M0 ${horizon - 200 * S} L${0.06 * WORLD_W} ${horizon - 236 * S} L${0.12 * WORLD_W} ${horizon - 196 * S}`} fill="none" stroke="#FFFFFF" strokeWidth={2.5 * S} opacity="0.18" />
            {/* strata bands */}
            <g stroke={t.farDark} strokeWidth={2 * S} opacity="0.5" fill="none">
              <path d={`M0 ${horizon - 60 * S} Q${0.17 * WORLD_W} ${horizon - 74 * S} ${0.34 * WORLD_W} ${horizon - 58 * S}`} />
              <path d={`M0 ${horizon - 120 * S} Q${0.17 * WORLD_W} ${horizon - 106 * S} ${0.34 * WORLD_W} ${horizon - 124 * S}`} />
              <path d={`M0 ${horizon - 168 * S} Q${0.17 * WORLD_W} ${horizon - 180 * S} ${0.32 * WORLD_W} ${horizon - 164 * S}`} />
            </g>
            {/* shaded inner face by the gap */}
            <path d={`M${0.3 * WORLD_W} ${horizon - 244 * S} L${0.34 * WORLD_W} ${horizon - 190 * S} L${0.34 * WORLD_W} ${horizon} L${0.31 * WORLD_W} ${horizon} Z`} fill={t.farDark} opacity="0.7" />
          </g>
          <g>
            <path
              d={`M${WORLD_W} ${horizon} L${WORLD_W} ${horizon - 210 * S} L${0.94 * WORLD_W} ${horizon - 246 * S} L${0.88 * WORLD_W} ${horizon - 200 * S} L${0.82 * WORLD_W} ${horizon - 256 * S} L${0.76 * WORLD_W} ${horizon - 214 * S} L${0.7 * WORLD_W} ${horizon - 248 * S} L${0.66 * WORLD_W} ${horizon - 192 * S} L${0.66 * WORLD_W} ${horizon} Z`}
              fill={t.farDark}
            />
            <g stroke="#7A3A2E" strokeWidth={2 * S} opacity="0.5" fill="none">
              <path d={`M${WORLD_W} ${horizon - 66 * S} Q${0.83 * WORLD_W} ${horizon - 80 * S} ${0.66 * WORLD_W} ${horizon - 62 * S}`} />
              <path d={`M${WORLD_W} ${horizon - 126 * S} Q${0.83 * WORLD_W} ${horizon - 112 * S} ${0.66 * WORLD_W} ${horizon - 128 * S}`} />
              <path d={`M${WORLD_W} ${horizon - 176 * S} Q${0.83 * WORLD_W} ${horizon - 188 * S} ${0.68 * WORLD_W} ${horizon - 170 * S}`} />
            </g>
            {/* shaded inner face by the gap */}
            <path d={`M${0.7 * WORLD_W} ${horizon - 248 * S} L${0.66 * WORLD_W} ${horizon - 192 * S} L${0.66 * WORLD_W} ${horizon} L${0.69 * WORLD_W} ${horizon} Z`} fill="#7A3A2E" opacity="0.6" />
          </g>
          {/* a glimpse of the Treasury down the Siq gap */}
          <g transform={`translate(${WORLD_W / 2} ${horizon}) scale(${S})`} opacity="0.9">
            <rect x="-58" y="-92" width="116" height="92" fill="#C97A5A" />
            <rect x="-58" y="-92" width="6" height="92" fill="#FFFFFF" opacity="0.16" />
            <path d="M-58 -62 L0 -92 L58 -62 Z" fill="#D98A68" />
            <g fill="#DE9A76">
              <rect x="-46" y="-58" width="7" height="34" rx="1.5" />
              <rect x="-30" y="-58" width="7" height="34" rx="1.5" />
              <rect x="-14" y="-58" width="7" height="34" rx="1.5" />
              <rect x="7" y="-58" width="7" height="34" rx="1.5" />
              <rect x="23" y="-58" width="7" height="34" rx="1.5" />
              <rect x="39" y="-58" width="7" height="34" rx="1.5" />
            </g>
            <path d="M-10 0 L-10 -26 Q-10 -32 0 -32 Q10 -32 10 -26 L10 0 Z" fill="#5E2A20" />
            <circle cx="0" cy="-72" r="5" fill="#DE9A76" opacity="0.85" />
          </g>
        </g>
      )}
      {t.id === "cappadocia" && (
        <g>
          {/* fairy-chimney rocks along the horizon, seeded from the
              distant layout — cones with dark capstones */}
          {bg.distant.map((d, i) => {
            const cx = d.x;
            const h = d.h * (i % 2 === 0 ? 1.5 : 1.15);
            const hw = d.w * 0.32;
            return (
              <g key={i}>
                <ellipse cx={cx + 4 * S} cy={horizon - 2} rx={hw} ry={6 * S} fill="#0B2233" opacity="0.1" />
                <path
                  d={`M${cx - hw} ${horizon} Q${cx - hw * 0.7} ${horizon - h * 0.55} ${cx - hw * 0.34} ${horizon - h * 0.82} Q${cx} ${horizon - h} ${cx + hw * 0.34} ${horizon - h * 0.82} Q${cx + hw * 0.7} ${horizon - h * 0.55} ${cx + hw} ${horizon} Z`}
                  fill={i % 2 ? t.far : t.farDark}
                />
                {/* strata bands */}
                <path
                  d={`M${cx - hw * 0.82} ${horizon - h * 0.3} Q${cx} ${horizon - h * 0.36} ${cx + hw * 0.82} ${horizon - h * 0.3} M${cx - hw * 0.62} ${horizon - h * 0.58} Q${cx} ${horizon - h * 0.63} ${cx + hw * 0.62} ${horizon - h * 0.58}`}
                  fill="none"
                  stroke={t.farDark}
                  strokeWidth={1.6 * S}
                  opacity="0.6"
                />
                {/* lit left edge */}
                <path
                  d={`M${cx - hw} ${horizon} Q${cx - hw * 0.7} ${horizon - h * 0.55} ${cx - hw * 0.34} ${horizon - h * 0.82}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2 * S}
                  opacity="0.18"
                />
                {/* dark capstone */}
                <path
                  d={`M${cx - hw * 0.52} ${horizon - h * 0.78} Q${cx} ${horizon - h * 1.06} ${cx + hw * 0.52} ${horizon - h * 0.78} Q${cx} ${horizon - h * 0.68} ${cx - hw * 0.52} ${horizon - h * 0.78} Z`}
                  fill="#6E5638"
                />
                {/* cave windows */}
                <rect x={cx - hw * 0.28} y={horizon - h * 0.34} width={7 * S} height={10 * S} rx={2 * S} fill="#4A3520" opacity="0.8" />
                <rect x={cx + hw * 0.1} y={horizon - h * 0.48} width={6 * S} height={9 * S} rx={2 * S} fill="#4A3520" opacity="0.8" />
              </g>
            );
          })}
          {/* hot-air balloons drifting slowly across the sky —
              striped envelopes with little baskets */}
          {[1, 4, 7, 10].map((di, bi) => {
            const b = bg.distant[di];
            const bx = b.x;
            const by = horizon - (300 + (bi % 3) * 62) * S;
            const cols = [
              ["#D64541", "#F2E3BE"],
              ["#3E7FB4", "#F2E3BE"],
              ["#E8B93C", "#D64541"],
              ["#4B9660", "#F2E3BE"],
            ][bi % 4];
            const bs = (0.85 + (bi % 3) * 0.2) * S;
            return (
              <g
                key={bi}
                className="otto-amb-drift"
                style={{
                  animationDuration: `${(240 + bi * 30).toFixed(2)}s`,
                  animationDelay: `${(-(bi * 70)).toFixed(2)}s`,
                  "--otto-amb-from": `${-(bx + 120)}px`,
                  "--otto-amb-to": `${WORLD_W - bx + 120}px`,
                } as React.CSSProperties}
              >
                <g transform={`translate(${bx} ${by}) scale(${bs})`}>
                  {/* envelope: striped balloon */}
                  <path d="M0 -26 C14 -26 20 -14 20 -4 C20 10 11 18 0 18 C-11 18 -20 10 -20 -4 C-20 -14 -14 -26 0 -26 Z" fill={cols[0]} />
                  <path d="M0 -26 C5 -26 8 -14 8 -4 C8 8 5 18 0 18 C-5 18 -8 8 -8 -4 C-8 -14 -5 -26 0 -26 Z" fill={cols[1]} opacity="0.9" />
                  <path d="M-14 -20 C-18 -12 -18 -2 -14 8 M14 -20 C18 -12 18 -2 14 8" fill="none" stroke={cols[1]} strokeWidth="2.5" opacity="0.55" />
                  <ellipse cx="-8" cy="-14" rx="5" ry="7" fill="#FFFFFF" opacity="0.35" />
                  {/* ropes + basket */}
                  <path d="M-8 17 L-6 26 M8 17 L6 26 M0 18 L0 26" stroke="#6B4423" strokeWidth="1.4" />
                  <rect x="-8" y="26" width="16" height="10" rx="2" fill="#8B5A2B" />
                  <rect x="-8" y="26" width="16" height="3" rx="1.5" fill="#A9743F" />
                </g>
              </g>
            );
          })}
        </g>
      )}
      {t.id === "tablemountain" && (
        <g>
          {/* Table Mountain — the great flat-top massif, with its
              tablecloth cloud resting on the summit */}
          <g>
            <path
              d={`M${0.02 * WORLD_W} ${horizon} L${0.05 * WORLD_W} ${horizon - 200 * S} L${0.1 * WORLD_W} ${horizon - 252 * S} L${0.5 * WORLD_W} ${horizon - 252 * S} L${0.56 * WORLD_W} ${horizon - 200 * S} L${0.62 * WORLD_W} ${horizon} Z`}
              fill={t.farDark}
            />
            {/* sunlit flat top + lit left slope */}
            <rect x={0.1 * WORLD_W} y={horizon - 252 * S} width={0.4 * WORLD_W} height={8 * S} fill={t.far} opacity="0.9" />
            <path d={`M${0.05 * WORLD_W} ${horizon - 200 * S} L${0.1 * WORLD_W} ${horizon - 252 * S} L${0.14 * WORLD_W} ${horizon - 252 * S} L${0.1 * WORLD_W} ${horizon - 190 * S} Z`} fill="#FFFFFF" opacity="0.14" />
            {/* rock strata + gullies down the face */}
            <g stroke={t.far} strokeWidth={1.6 * S} opacity="0.5" fill="none">
              <path d={`M${0.08 * WORLD_W} ${horizon - 120 * S} L${0.55 * WORLD_W} ${horizon - 120 * S}`} />
              <path d={`M${0.07 * WORLD_W} ${horizon - 70 * S} L${0.58 * WORLD_W} ${horizon - 70 * S}`} />
            </g>
            <g stroke="#3F5A50" strokeWidth={2 * S} opacity="0.4" fill="none">
              <path d={`M${0.2 * WORLD_W} ${horizon - 244 * S} Q${0.21 * WORLD_W} ${horizon - 140 * S} ${0.19 * WORLD_W} ${horizon - 20 * S}`} />
              <path d={`M${0.36 * WORLD_W} ${horizon - 244 * S} Q${0.35 * WORLD_W} ${horizon - 150 * S} ${0.37 * WORLD_W} ${horizon - 24 * S}`} />
              <path d={`M${0.47 * WORLD_W} ${horizon - 244 * S} Q${0.48 * WORLD_W} ${horizon - 130 * S} ${0.46 * WORLD_W} ${horizon - 18 * S}`} />
            </g>
            {/* the tablecloth: a soft cloud spilling over the summit */}
            <g className="otto-amb-pulse-soft" style={animStyle(9, -2)}>
              <ellipse cx={0.3 * WORLD_W} cy={horizon - 252 * S} rx={0.24 * WORLD_W} ry={22 * S} fill="#FFFFFF" opacity="0.75" />
              <ellipse cx={0.18 * WORLD_W} cy={horizon - 258 * S} rx={0.1 * WORLD_W} ry={14 * S} fill="#FFFFFF" opacity="0.6" />
              <ellipse cx={0.44 * WORLD_W} cy={horizon - 256 * S} rx={0.09 * WORLD_W} ry={12 * S} fill="#FFFFFF" opacity="0.6" />
            </g>
          </g>
          {/* Lion's Head — the rounded peak beside the mountain */}
          <path
            d={`M${0.62 * WORLD_W} ${horizon} Q${0.66 * WORLD_W} ${horizon - 130 * S} ${0.7 * WORLD_W} ${horizon - 138 * S} Q${0.74 * WORLD_W} ${horizon - 130 * S} ${0.78 * WORLD_W} ${horizon} Z`}
            fill={t.far}
          />
          <path d={`M${0.66 * WORLD_W} ${horizon - 130 * S} Q${0.7 * WORLD_W} ${horizon - 138 * S} ${0.74 * WORLD_W} ${horizon - 130 * S}`} fill="none" stroke="#FFFFFF" strokeWidth={2 * S} opacity="0.2" />
          {/* the city below the mountain — little white blocks */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`ct${i}`}>
              <rect x={d.x} y={horizon - d.h * 0.45} width={d.w * 0.7} height={d.h * 0.45} fill={i % 2 ? "#F2EFE6" : "#E2DED2"} opacity="0.9" />
              <rect x={d.x} y={horizon - d.h * 0.45} width={4 * S} height={d.h * 0.45} fill="#FFFFFF" opacity="0.3" />
              <rect x={d.x + d.w * 0.2} y={horizon - d.h * 0.32} width={8 * S} height={10 * S} fill="#FFE082" opacity="0.6" />
            </g>
          ))}
          {/* the ocean on the right, with a sun-path shimmer */}
          <rect x={0.78 * WORLD_W} y={horizon - 46 * S} width={0.22 * WORLD_W} height={46 * S} fill="url(#otto-water-far)" />
          <rect x={0.78 * WORLD_W} y={horizon - 46 * S} width={0.22 * WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.88 * WORLD_W} cy={horizon - 22 * S} rx={0.08 * WORLD_W} ry={14 * S} fill="#FFE9B0" opacity="0.18" />
          <g stroke="#FFFFFF" strokeWidth={1.6 * S} strokeLinecap="round" opacity="0.35" className="otto-amb-pulse" style={animStyle(3.8, -0.9)}>
            <path d={`M${0.82 * WORLD_W} ${horizon - 30 * S} q${8 * S} ${-3 * S} ${16 * S} 0 t${16 * S} 0`} fill="none" />
            <path d={`M${0.9 * WORLD_W} ${horizon - 16 * S} q${8 * S} ${-3 * S} ${16 * S} 0 t${16 * S} 0`} fill="none" />
          </g>
          {/* the cableway: a line up the mountain face + a tiny car */}
          <path d={`M${0.3 * WORLD_W} ${horizon - 8 * S} L${0.3 * WORLD_W} ${horizon - 244 * S}`} stroke="#37474F" strokeWidth={1.4 * S} opacity="0.6" />
          <g className="otto-amb-bob-world" style={animStyle(5.2, -1.4)}>
            <rect x={0.3 * WORLD_W - 9 * S} y={horizon - 150 * S} width={18 * S} height={12 * S} rx={3 * S} fill="#C94F3D" />
            <rect x={0.3 * WORLD_W - 9 * S} y={horizon - 150 * S} width={18 * S} height={4 * S} rx={2 * S} fill="#FFFFFF" opacity="0.85" />
          </g>
        </g>
      )}
      {t.id === "harbour" && (
        <g>
          {/* Sydney Opera House on the far shore — white sail shells
              on a dark podium, seen across the water */}
          <g transform={`translate(${0.28 * WORLD_W} ${horizon - 58 * S}) scale(${S})`}>
            <ellipse cx="4" cy="2" rx="140" ry="6" fill={t.farDark} opacity="0.35" />
            {/* podium */}
            <rect x="-135" y="-16" width="270" height="16" fill="#5E7A8C" />
            <rect x="-135" y="-16" width="270" height="3" fill="#8FA8B8" opacity="0.7" />
            {/* sail shells: big centre shell, smaller flanking ones */}
            <path d="M-118 -16 Q-100 -72 -62 -80 Q-72 -42 -62 -16 Z" fill="#F2F6F9" />
            <path d="M-58 -16 Q-46 -108 6 -120 Q-6 -62 16 -16 Z" fill="#FFFFFF" />
            <path d="M12 -16 Q28 -82 74 -90 Q52 -46 64 -16 Z" fill="#E8EFF4" />
            <path d="M66 -16 Q82 -58 112 -62 Q96 -36 100 -16 Z" fill="#DCE9F2" />
            {/* shaded right edge + sunlit left edge of the big shell */}
            <path d="M6 -120 Q-6 -62 16 -16 L6 -16 Q-2 -62 6 -120 Z" fill="#C9D6E2" opacity="0.55" />
            <path d="M-58 -16 Q-46 -108 6 -120" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.6" />
          </g>
          {/* sea band */}
          <rect y={horizon - 62 * S} width={WORLD_W} height={62 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 62 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          {/* golden sun-path shimmer on the water (sun is top-left) */}
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 30 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.18" />
          {/* wave sparkles, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 48 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* distant sailboats, bobbing gently on the water */}
          {bg.boats.map((b, i) => (
            <g key={i} className="otto-amb-bob-world" style={animStyle(4.5 + (i % 3) * 0.9, -(i * 1.3))}>
            <g transform={`translate(${b.x} ${b.y}) scale(${b.flip ? -b.s : b.s})`}>
              <path d="M-26 14 L26 14 L18 26 L-18 26 Z" fill={t.farDark} />
              <line x1="0" y1="14" x2="0" y2="-22" stroke={t.farDark} strokeWidth="3" />
              <path d="M0 -20 L0 12 L20 12 Z" fill="#FFFFFF" opacity="0.95" />
              {/* far sail in shade: cool grey-blue, not flat white */}
              <path d="M-2 -16 L-2 12 L-16 12 Z" fill="#DCE9F2" opacity="0.9" />
              <path d="M-24 30 Q0 34 24 30" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.4" />
            </g>
            </g>
          ))}
          {/* pier posts along the waterline */}
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={0.06 * WORLD_W + i * 0.11 * WORLD_W} y={horizon - 18 * S} width={7 * S} height={18 * S} fill={t.farDark} opacity="0.8" />
          ))}
          {/* Sydney Harbour Bridge — steel arch over the water,
              pylons at each end reaching down to the far shore */}
          <g>
            {/* pylons */}
            <rect x={0.55 * WORLD_W - 16 * S} y={horizon - 152 * S} width={32 * S} height={90 * S} fill={t.farDark} />
            <rect x={0.98 * WORLD_W - 16 * S} y={horizon - 152 * S} width={32 * S} height={90 * S} fill={t.farDark} />
            <rect x={0.55 * WORLD_W - 16 * S} y={horizon - 152 * S} width={5 * S} height={90 * S} fill="#FFFFFF" opacity="0.15" />
            <rect x={0.98 * WORLD_W - 16 * S} y={horizon - 152 * S} width={5 * S} height={90 * S} fill="#FFFFFF" opacity="0.15" />
            {/* the arch + sunlit top edge */}
            <path d={`M${0.55 * WORLD_W} ${horizon - 96 * S} Q${0.765 * WORLD_W} ${horizon - 250 * S} ${0.98 * WORLD_W} ${horizon - 96 * S}`} fill="none" stroke={t.farDark} strokeWidth={9 * S} />
            <path d={`M${0.55 * WORLD_W} ${horizon - 101 * S} Q${0.765 * WORLD_W} ${horizon - 255 * S} ${0.98 * WORLD_W} ${horizon - 101 * S}`} fill="none" stroke="#FFFFFF" strokeWidth={2 * S} opacity="0.2" />
            {/* hangers dropping from the arch to the deck */}
            {[0.15, 0.3, 0.45, 0.55, 0.7, 0.85].map((tt) => {
              const hx = 0.55 * WORLD_W + 0.43 * WORLD_W * tt;
              const hy = (1 - tt) * (1 - tt) * (horizon - 96 * S) + 2 * (1 - tt) * tt * (horizon - 250 * S) + tt * tt * (horizon - 96 * S);
              return <line key={tt} x1={hx} y1={hy} x2={hx} y2={horizon - 96 * S} stroke={t.farDark} strokeWidth={3 * S} opacity="0.85" />;
            })}
            {/* the deck */}
            <rect x={0.55 * WORLD_W - 10 * S} y={horizon - 96 * S} width={0.43 * WORLD_W + 20 * S} height={8 * S} fill={t.farDark} />
            <rect x={0.55 * WORLD_W - 10 * S} y={horizon - 96 * S} width={0.43 * WORLD_W + 20 * S} height={2.5 * S} fill="#FFFFFF" opacity="0.18" />
          </g>
        </g>
      )}
      {t.id === "tajmahal" && (
        <g>
          {/* garden tree line, flanking the mausoleum */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x + 4 * S} cy={horizon - 2} rx={d.w * 0.4} ry={6 * S} fill="#0B2233" opacity="0.12" />
              <rect x={d.x - 4 * S} y={horizon - d.h * 0.42} width={8 * S} height={d.h * 0.42} fill={t.farDark} />
              <circle cx={d.x} cy={horizon - d.h * 0.62} r={d.w * 0.32} fill={i % 2 ? t.far : t.farDark} />
              <circle cx={d.x - d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill={t.far} />
              <circle cx={d.x + d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill={i % 2 ? t.farDark : t.far} />
              <circle cx={d.x - d.w * 0.08} cy={horizon - d.h * 0.7} r={d.w * 0.1} fill="#FFFFFF" opacity="0.22" />
            </g>
          ))}
          {/* cypress trees lining the reflecting pool */}
          {[0.42, 0.58].map((f, i) => (
            <g key={i}>
              <ellipse cx={f * WORLD_W} cy={horizon - 44 * S} rx={10 * S} ry={44 * S} fill={t.farDark} />
              <ellipse cx={f * WORLD_W - 3 * S} cy={horizon - 50 * S} rx={4 * S} ry={30 * S} fill={t.far} opacity="0.7" />
            </g>
          ))}
          {/* the mausoleum, centre — white dome + four minarets */}
          <g transform={`translate(${WORLD_W / 2} ${horizon}) scale(${S})`}>
            <ellipse cx="4" cy="1" rx="170" ry="6" fill="#0B2233" opacity="0.12" />
            {/* platform */}
            <rect x="-170" y="-26" width="340" height="26" fill="#E8E0CC" />
            <rect x="-170" y="-26" width="340" height="4" fill="#FFFDF4" opacity="0.6" />
            {/* minarets */}
            <rect x="-162" y="-128" width="10" height="102" fill="#F7F3E8" />
            <rect x="152" y="-128" width="10" height="102" fill="#EFE9D8" />
            <rect x="-162" y="-128" width="3" height="102" fill="#FFFFFF" opacity="0.5" />
            <circle cx="-157" cy="-132" r="8" fill="#F7F3E8" />
            <circle cx="157" cy="-132" r="8" fill="#EFE9D8" />
            <line x1="-157" y1="-140" x2="-157" y2="-148" stroke="#C9A227" strokeWidth="2" />
            <line x1="157" y1="-140" x2="157" y2="-148" stroke="#C9A227" strokeWidth="2" />
            {/* main hall + great arch */}
            <rect x="-82" y="-102" width="164" height="76" fill="#F7F3E8" />
            <rect x="-82" y="-102" width="7" height="76" fill="#FFFFFF" opacity="0.5" />
            <rect x="58" y="-102" width="24" height="76" fill="#D9D2C0" opacity="0.8" />
            <path d="M-22 -26 L-22 -66 Q0 -88 22 -66 L22 -26 Z" fill="#6B5E4A" />
            {/* drum + onion dome */}
            <rect x="-48" y="-116" width="96" height="14" fill="#EFE9D8" />
            <path d="M-48 -116 Q-54 -168 0 -196 Q54 -168 48 -116 Z" fill="#FBF8EF" />
            <path d="M0 -196 Q54 -168 48 -116 L0 -116 Z" fill="#DDD5BE" opacity="0.7" />
            <ellipse cx="-18" cy="-158" rx="10" ry="20" fill="#FFFFFF" opacity="0.45" transform="rotate(-12 -18 -158)" />
            <line x1="0" y1="-196" x2="0" y2="-214" stroke="#C9A227" strokeWidth="2.5" />
            <circle cx="0" cy="-218" r="4" fill="#C9A227" />
            {/* chhatri domes on the roofline */}
            <path d="M-70 -102 Q-60 -120 -50 -102 Z" fill="#EFE9D8" />
            <path d="M50 -102 Q60 -120 70 -102 Z" fill="#EFE9D8" />
          </g>
          {/* the reflecting pool, running from the mausoleum toward us */}
          <rect x={0.46 * WORLD_W} y={horizon - 18 * S} width={0.08 * WORLD_W} height={18 * S} fill={t.water} opacity="0.75" />
          <rect x={0.46 * WORLD_W} y={horizon - 18 * S} width={0.08 * WORLD_W} height={3 * S} fill="#FFFFFF" opacity="0.3" />
        </g>
      )}
      {t.id === "greatwall" && (
        <g>
          {/* pine silhouettes along the ridge */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <rect x={d.x - 3 * S} y={horizon - d.h * 0.3} width={6 * S} height={d.h * 0.3} fill={t.farDark} />
              <path d={`M${d.x} ${horizon - d.h} L${d.x + d.w * 0.28} ${horizon - d.h * 0.35} L${d.x - d.w * 0.28} ${horizon - d.h * 0.35} Z`} fill={i % 2 ? t.far : t.farDark} />
              <path d={`M${d.x} ${horizon - d.h * 0.82} L${d.x + d.w * 0.2} ${horizon - d.h * 0.3} L${d.x - d.w * 0.2} ${horizon - d.h * 0.3} Z`} fill={t.far} opacity="0.85" />
            </g>
          ))}
          {/* the wall snaking over the ridge — one shared ridge path,
              drawn as stone body, sunlit top edge and crenellations */}
          <path id="otto-greatwall-ridge" d={`M0 ${horizon - 110 * S} Q${0.12 * WORLD_W} ${horizon - 150 * S} ${0.25 * WORLD_W} ${horizon - 105 * S} T${0.5 * WORLD_W} ${horizon - 140 * S} T${0.75 * WORLD_W} ${horizon - 100 * S} T${WORLD_W} ${horizon - 135 * S}`} fill="none" />
          <use href="#otto-greatwall-ridge" stroke="#8A7A62" strokeWidth={12 * S} strokeLinecap="round" />
          <use href="#otto-greatwall-ridge" stroke="#C4B49A" strokeWidth={3 * S} transform={`translate(0 ${-6 * S})`} opacity="0.6" />
          <use href="#otto-greatwall-ridge" stroke="#8A7A62" strokeWidth={4 * S} strokeDasharray={`${10 * S} ${8 * S}`} transform={`translate(0 ${-8 * S})`} opacity="0.9" />
          {/* watchtowers standing on the wall (at the curve's
              endpoints, so they sit exactly on the ridge) */}
          {[
            { f: 0.25, y: 105 },
            { f: 0.5, y: 140 },
            { f: 0.75, y: 100 },
          ].map((tw, i) => (
            <g key={i} transform={`translate(${tw.f * WORLD_W} ${horizon - tw.y * S}) scale(${S})`}>
              <rect x="-26" y="-58" width="52" height="58" fill="#A89A80" />
              <rect x="-26" y="-58" width="6" height="58" fill="#D9CDB2" opacity="0.6" />
              <rect x="14" y="-58" width="12" height="58" fill="#8A7A62" opacity="0.7" />
              <rect x="-30" y="-66" width="60" height="8" fill="#8A7A62" />
              <rect x="-28" y="-74" width="8" height="8" fill="#8A7A62" />
              <rect x="-12" y="-74" width="8" height="8" fill="#8A7A62" />
              <rect x="4" y="-74" width="8" height="8" fill="#8A7A62" />
              <rect x="20" y="-74" width="8" height="8" fill="#8A7A62" />
              <path d="M-7 0 L-7 -22 Q0 -28 7 -22 L7 0 Z" fill="#5E5240" />
            </g>
          ))}
        </g>
      )}
      {t.id === "kyoto" && (
        <g>
          {/* cherry trees across the band — pink blossom on dark trunks */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x + 4 * S} cy={horizon - 2} rx={d.w * 0.4} ry={6 * S} fill="#0B2233" opacity="0.12" />
              <rect x={d.x - 4 * S} y={horizon - d.h * 0.42} width={8 * S} height={d.h * 0.42} fill="#5E4A3A" />
              <circle cx={d.x} cy={horizon - d.h * 0.62} r={d.w * 0.32} fill={i % 2 ? "#E89AB0" : "#F2A0B5"} />
              <circle cx={d.x - d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill="#F7C6D4" />
              <circle cx={d.x + d.w * 0.2} cy={horizon - d.h * 0.45} r={d.w * 0.22} fill={i % 2 ? "#F2A0B5" : "#E89AB0"} />
              <circle cx={d.x - d.w * 0.08} cy={horizon - d.h * 0.7} r={d.w * 0.1} fill="#FFFFFF" opacity="0.3" />
            </g>
          ))}
          {/* five-storey pagoda on the left — each storey's wall sits
              on the roof below, so the tiers stack without gaps */}
          <g transform={`translate(${0.16 * WORLD_W} ${horizon}) scale(${S})`}>
            <ellipse cx="4" cy="1" rx="80" ry="6" fill="#0B2233" opacity="0.12" />
            <rect x="-70" y="-12" width="140" height="12" fill="#9A8A72" />
            {[
              { w: 150, i: 0 },
              { w: 126, i: 1 },
              { w: 104, i: 2 },
              { w: 84, i: 3 },
              { w: 66, i: 4 },
            ].map((tier) => {
              const x0 = -tier.w / 2;
              const x1 = tier.w / 2;
              const wallTop = -26 - 40 * tier.i;
              const eaveY = -26 - 40 * tier.i;
              const peakY = -48 - 40 * tier.i;
              return (
                <g key={tier.i}>
                  <rect x={x0 + 14} y={wallTop} width={tier.w - 28} height={26} fill="#F0E2C0" />
                  <rect x={x0 + 14} y={wallTop} width={4} height={26} fill="#FFFFFF" opacity="0.4" />
                  <path d={`M${x0} ${eaveY - 8} Q${x0 + 10} ${eaveY + 8} ${x0 + 22} ${eaveY + 8} L${x1 - 22} ${eaveY + 8} Q${x1 - 10} ${eaveY + 8} ${x1} ${eaveY - 8} L${x1 - 14} ${peakY + 6} Q0 ${peakY} ${x0 + 14} ${peakY + 6} Z`} fill="#7A4A3A" />
                  <path d={`M${x0 + 14} ${peakY + 6} Q0 ${peakY} ${x1 - 14} ${peakY + 6}`} fill="none" stroke="#FFE9B0" strokeWidth="1.5" opacity="0.3" />
                </g>
              );
            })}
            <line x1="0" y1="-208" x2="0" y2="-230" stroke="#C9A227" strokeWidth="2" />
            <circle cx="0" cy="-212" r="5" fill="#C9A227" />
            <circle cx="0" cy="-228" r="3" fill="#C9A227" />
          </g>
          {/* vermilion torii gate on the right */}
          <g transform={`translate(${0.84 * WORLD_W} ${horizon}) scale(${S})`}>
            <ellipse cx="3" cy="1" rx="60" ry="5" fill="#0B2233" opacity="0.12" />
            <path d="M-52 0 L-48 -86 L-40 -86 L-42 0 Z" fill="#C94F3D" />
            <path d="M52 0 L48 -86 L40 -86 L42 0 Z" fill="#B03A2A" />
            <path d="M-70 -86 Q0 -100 70 -86 L70 -76 Q0 -90 -70 -76 Z" fill="#A92E2A" />
            <rect x="-58" y="-70" width="116" height="8" fill="#A92E2A" />
            <rect x="-10" y="-72" width="20" height="16" rx="1" fill="#2E2E2E" />
            <rect x="-38" y="-44" width="76" height="6" fill="#A92E2A" />
          </g>
        </g>
      )}
      {t.id === "bali" && (
        <g>
          {/* sea band along the far shore */}
          <rect y={horizon - 62 * S} width={WORLD_W} height={62 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 62 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 30 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.15" />
          {/* wave sparkles, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 48 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.3"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* tiered temple (meru) on the far shore */}
          <g transform={`translate(${0.24 * WORLD_W} ${horizon - 58 * S}) scale(${S})`}>
            <ellipse cx="4" cy="2" rx="80" ry="6" fill={t.farDark} opacity="0.35" />
            <rect x="-58" y="-18" width="116" height="18" fill="#8A7A62" />
            <rect x="-46" y="-44" width="92" height="26" fill="#9A8A72" />
            <rect x="-46" y="-44" width="6" height="26" fill="#D9CDB2" opacity="0.5" />
            {/* three thatched tiers, narrowing upward */}
            <path d="M-62 -44 L0 -70 L62 -44 L52 -36 L-52 -36 Z" fill="#6B5E4A" />
            <rect x="-34" y="-70" width="68" height="22" fill="#9A8A72" />
            <path d="M-46 -70 L0 -92 L46 -70 L38 -63 L-38 -63 Z" fill="#6B5E4A" />
            <rect x="-22" y="-92" width="44" height="18" fill="#9A8A72" />
            <path d="M-30 -92 L0 -110 L30 -92 L24 -86 L-24 -86 Z" fill="#6B5E4A" />
            <line x1="0" y1="-110" x2="0" y2="-122" stroke="#C9A227" strokeWidth="2" />
            <circle cx="0" cy="-125" r="3" fill="#C9A227" />
          </g>
          {/* palms along the far shore */}
          {[0.45, 0.68, 0.88].map((f, i) => (
            <g key={i} transform={`translate(${f * WORLD_W} ${horizon - 58 * S}) scale(${S})`}>
              <path d="M0 0 Q-4 -40 4 -78" fill="none" stroke={t.farDark} strokeWidth="5" strokeLinecap="round" />
              <g fill="none" stroke={t.farDark} strokeWidth="4" strokeLinecap="round">
                <path d="M4 -78 Q-14 -92 -34 -84" />
                <path d="M4 -78 Q22 -94 42 -86" />
                <path d="M4 -78 Q0 -96 -6 -100" />
                <path d="M4 -78 Q12 -96 20 -98" />
                <path d="M4 -78 Q-10 -74 -26 -66" />
                <path d="M4 -78 Q18 -74 34 -66" />
              </g>
            </g>
          ))}
        </g>
      )}
      {t.id === "angkor" && (
        <g>
          {/* jungle tree line */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x + 4 * S} cy={horizon - 2} rx={d.w * 0.4} ry={6 * S} fill="#0B2233" opacity="0.12" />
              <rect x={d.x - 4 * S} y={horizon - d.h * 0.42} width={8 * S} height={d.h * 0.42} fill={t.farDark} />
              <circle cx={d.x} cy={horizon - d.h * 0.62} r={d.w * 0.34} fill={i % 2 ? t.far : t.farDark} />
              <circle cx={d.x - d.w * 0.22} cy={horizon - d.h * 0.45} r={d.w * 0.24} fill={t.far} />
              <circle cx={d.x + d.w * 0.22} cy={horizon - d.h * 0.45} r={d.w * 0.24} fill={i % 2 ? t.farDark : t.far} />
              <circle cx={d.x - d.w * 0.08} cy={horizon - d.h * 0.72} r={d.w * 0.1} fill="#FFFFFF" opacity="0.18" />
            </g>
          ))}
          {/* the temple — five lotus towers on a stepped base */}
          <g transform={`translate(${WORLD_W / 2} ${horizon}) scale(${S})`}>
            <ellipse cx="4" cy="1" rx="220" ry="6" fill="#0B2233" opacity="0.12" />
            {/* stepped base */}
            <rect x="-230" y="-20" width="460" height="20" fill="#8A7A62" />
            <rect x="-190" y="-36" width="380" height="16" fill="#9A8A72" />
            <rect x="-150" y="-50" width="300" height="14" fill="#A89880" />
            <rect x="-230" y="-20" width="460" height="3" fill="#D9CDB2" opacity="0.4" />
            {/* five lotus towers: tall centre, shorter pairs flanking */}
            {[
              { x: -170, h: 96, w: 44 },
              { x: -88, h: 128, w: 52 },
              { x: 0, h: 176, w: 64 },
              { x: 88, h: 128, w: 52 },
              { x: 170, h: 96, w: 44 },
            ].map((tw, i) => (
              <g key={i}>
                <rect x={tw.x - tw.w / 2} y={-50 - tw.h * 0.45} width={tw.w} height={tw.h * 0.45} fill="#B8A888" />
                <rect x={tw.x - tw.w / 2} y={-50 - tw.h * 0.45} width={5} height={tw.h * 0.45} fill="#D9CDB2" opacity="0.5" />
                <path d={`M${tw.x - tw.w / 2} ${-50 - tw.h * 0.45} Q${tw.x} ${-50 - tw.h} ${tw.x + tw.w / 2} ${-50 - tw.h * 0.45} Z`} fill="#C4B49A" />
                <path d={`M${tw.x - tw.w / 4} ${-50 - tw.h * 0.45} Q${tw.x} ${-50 - tw.h * 0.82} ${tw.x + tw.w / 4} ${-50 - tw.h * 0.45} Z`} fill="#D9CDB2" />
                <ellipse cx={tw.x} cy={-50 - tw.h * 0.88} rx={tw.w * 0.09} ry={tw.h * 0.09} fill="#E8DCC2" />
              </g>
            ))}
            {/* causeway doorway arch */}
            <path d="M-14 -50 L-14 -72 Q0 -80 14 -72 L14 -50 Z" fill="#5E5240" />
          </g>
          {/* the moat, a still strip of water before the temple */}
          <rect y={horizon - 14 * S} width={WORLD_W} height={14 * S} fill={t.water} opacity="0.55" />
          <rect y={horizon - 14 * S} width={WORLD_W} height={3 * S} fill="#FFFFFF" opacity="0.25" />
        </g>
      )}
      {t.id === "market" && (
        <g>
          {/* Atlas mountains behind the city */}
          <path d={`M0 ${horizon - 60 * S} L${0.14 * WORLD_W} ${horizon - 190 * S} L${0.26 * WORLD_W} ${horizon - 90 * S} L${0.42 * WORLD_W} ${horizon - 220 * S} L${0.58 * WORLD_W} ${horizon - 100 * S} L${0.74 * WORLD_W} ${horizon - 200 * S} L${0.88 * WORLD_W} ${horizon - 80 * S} L${WORLD_W} ${horizon - 160 * S} L${WORLD_W} ${horizon - 60 * S} Z`} fill={t.hillDark} opacity="0.55" />
          {/* snow caps on the highest Atlas peaks */}
          <path d={`M${0.42 * WORLD_W} ${horizon - 220 * S} L${0.455 * WORLD_W} ${horizon - 178 * S} L${0.42 * WORLD_W} ${horizon - 192 * S} L${0.385 * WORLD_W} ${horizon - 178 * S} Z`} fill="#FFFFFF" opacity="0.5" />
          <path d={`M${0.74 * WORLD_W} ${horizon - 200 * S} L${0.77 * WORLD_W} ${horizon - 166 * S} L${0.74 * WORLD_W} ${horizon - 178 * S} L${0.71 * WORLD_W} ${horizon - 166 * S} Z`} fill="#FFFFFF" opacity="0.5" />
          {/* Koutoubia minaret rising over the rooftops */}
          <g>
            <rect x={0.68 * WORLD_W - 26 * S} y={horizon - 250 * S} width={52 * S} height={250 * S} fill={t.far} />
            {/* lit left edge (sun is top-left) */}
            <rect x={0.68 * WORLD_W - 26 * S} y={horizon - 250 * S} width={6 * S} height={250 * S} fill="#FFFFFF" opacity="0.14" />
            {/* arched windows up the tower */}
            <rect x={0.68 * WORLD_W - 7 * S} y={horizon - 225 * S} width={14 * S} height={20 * S} rx={7 * S} fill={t.farDark} opacity="0.8" />
            <rect x={0.68 * WORLD_W - 7 * S} y={horizon - 175 * S} width={14 * S} height={20 * S} rx={7 * S} fill={t.farDark} opacity="0.8" />
            <rect x={0.68 * WORLD_W - 7 * S} y={horizon - 125 * S} width={14 * S} height={20 * S} rx={7 * S} fill={t.farDark} opacity="0.8" />
            <rect x={0.68 * WORLD_W - 7 * S} y={horizon - 75 * S} width={14 * S} height={20 * S} rx={7 * S} fill={t.farDark} opacity="0.8" />
            {/* crenellated crown + lantern + finial */}
            <rect x={0.68 * WORLD_W - 30 * S} y={horizon - 262 * S} width={60 * S} height={12 * S} fill={t.farDark} />
            {Array.from({ length: 5 }, (_, c) => (
              <rect key={c} x={0.68 * WORLD_W - 28 * S + c * 12 * S} y={horizon - 268 * S} width={6 * S} height={6 * S} fill={t.farDark} />
            ))}
            <rect x={0.68 * WORLD_W - 12 * S} y={horizon - 292 * S} width={24 * S} height={24 * S} fill={t.far} />
            <path d={`M${0.68 * WORLD_W - 12 * S} ${horizon - 292 * S} A${12 * S} ${12 * S} 0 0 1 ${0.68 * WORLD_W + 12 * S} ${horizon - 292 * S} Z`} fill={t.accent} />
            <line x1={0.68 * WORLD_W} y1={horizon - 304 * S} x2={0.68 * WORLD_W} y2={horizon - 318 * S} stroke={t.farDark} strokeWidth={2 * S} />
            <circle cx={0.68 * WORLD_W} cy={horizon - 320 * S} r={3 * S} fill={t.accent} />
          </g>
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                {/* soft shadow at the base, offset down-right */}
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* flat souk parapet with crenellations */}
                <rect x={d.x - 3 * S} y={y - 8 * S} width={d.w + 6 * S} height={8 * S} fill={t.farDark} />
                {Array.from({ length: Math.max(2, Math.floor(d.w / (26 * S))) }, (_, c) => (
                  <rect key={c} x={d.x + 4 * S + c * 26 * S} y={y - 14 * S} width={10 * S} height={6 * S} fill={t.farDark} />
                ))}
                {/* a dome on every third rooftop */}
                {i % 3 === 0 && (
                  <path d={`M${d.x + d.w * 0.3} ${y - 8 * S} A${d.w * 0.2} ${d.w * 0.2} 0 0 1 ${d.x + d.w * 0.7} ${y - 8 * S} Z`} fill={t.accent} opacity="0.9" />
                )}
                {/* windows, some warm-lit */}
                <rect x={d.x + 12 * S} y={y + 14 * S} width={14 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity={0.4} />
                <rect x={d.x + d.w - 26 * S} y={y + 14 * S} width={14 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.55} />
                {/* shopfront awning */}
                <rect x={d.x + 8 * S} y={horizon - 34 * S} width={d.w - 16 * S} height={12 * S} rx={2 * S} fill={i % 2 ? t.accent : "#FFFFFF"} opacity="0.85" />
                <path d={`M${d.x + 16 * S} ${horizon - 34 * S} L${d.x + 16 * S} ${horizon - 22 * S} M${d.x + d.w - 16 * S} ${horizon - 34 * S} L${d.x + d.w - 16 * S} ${horizon - 22 * S}`} stroke="#0B2233" strokeWidth={1 * S} opacity="0.15" />
              </g>
            );
          })}
          {/* bunting strung across the rooftops */}
          <path d={`M${0.04 * WORLD_W} ${horizon - 115 * S} Q${WORLD_W / 2} ${horizon - 35 * S} ${0.96 * WORLD_W} ${horizon - 115 * S}`} fill="none" stroke="#0B2233" strokeWidth={1.5 * S} opacity="0.35" />
          {Array.from({ length: 18 }, (_, i) => {
            const x = 0.09 * WORLD_W + i * ((0.82 * WORLD_W) / 17);
            const tt = (x - 0.04 * WORLD_W) / (0.92 * WORLD_W);
            const y0 = horizon - 115 * S;
            const yc = horizon - 35 * S;
            const y = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * yc + tt * tt * y0;
            const cols = ["#D64541", "#E8B93C", "#3E9B4F", "#2E7FC2", "#E87AA0"];
            return (
              <g
                key={i}
                className="otto-amb-awning"
                style={animStyle(3.4 + (i % 5) * 0.5, -(i * 0.45))}
              >
                <path
                  d={`M${x - 8 * S} ${y} L${x + 8 * S} ${y} L${x} ${y + 16 * S} Z`}
                  fill={cols[i % cols.length]}
                  opacity="0.9"
                />
              </g>
            );
          })}
        </g>
      )}
      {t.id === "machu" && (
        <g>
          {/* misty Andean peaks, far and near */}
          <path d={`M0 ${horizon} L${0.18 * WORLD_W} ${horizon - 240 * S} L${0.36 * WORLD_W} ${horizon - 60 * S} L${0.55 * WORLD_W} ${horizon - 280 * S} L${0.72 * WORLD_W} ${horizon - 80 * S} L${0.88 * WORLD_W} ${horizon - 220 * S} L${WORLD_W} ${horizon - 40 * S} L${WORLD_W} ${horizon} Z`} fill={t.hill} opacity="0.7" />
          <path d={`M0 ${horizon} L${0.1 * WORLD_W} ${horizon - 150 * S} L${0.28 * WORLD_W} ${horizon - 40 * S} L${0.45 * WORLD_W} ${horizon - 180 * S} L${0.62 * WORLD_W} ${horizon - 50 * S} L${0.8 * WORLD_W} ${horizon - 160 * S} L${WORLD_W} ${horizon - 30 * S} L${WORLD_W} ${horizon} Z`} fill={t.farDark} opacity="0.8" />
          {/* drifting mist between the peaks */}
          <g className="otto-amb-pulse-soft" style={animStyle(6, -2)}>
            <ellipse cx={0.3 * WORLD_W} cy={horizon - 120 * S} rx={0.22 * WORLD_W} ry={26 * S} fill="#FFFFFF" opacity="0.28" />
            <ellipse cx={0.72 * WORLD_W} cy={horizon - 100 * S} rx={0.18 * WORLD_W} ry={22 * S} fill="#FFFFFF" opacity="0.24" />
          </g>
          {/* Inca ruins on the ridge — stone walls with trapezoid doors */}
          {[0.2, 0.5, 0.78].map((f, i) => (
            <g key={i} transform={`translate(${f * WORLD_W} ${horizon}) scale(${S})`}>
              <rect x="-34" y="-34" width="68" height="34" fill={t.far} />
              {/* lit left edge (sun is top-left) */}
              <rect x="-34" y="-34" width="6" height="34" fill="#FFFFFF" opacity="0.14" />
              <path d="M-6 0 L-4 -18 L4 -18 L6 0 Z" fill={t.farDark} />
              <rect x="24" y="-22" width="26" height="22" fill={t.farDark} opacity="0.9" />
              <path d="M-34 -12 L34 -12" stroke={t.farDark} strokeWidth="1" opacity="0.5" />
            </g>
          ))}
        </g>
      )}
      {t.id === "rio" && (
        <g>
          {/* sea band */}
          <rect y={horizon - 62 * S} width={WORLD_W} height={62 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 62 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          {/* Sugarloaf mountain, rising smooth from the sea */}
          <path d={`M${0.02 * WORLD_W} ${horizon} Q${0.16 * WORLD_W} ${horizon - 230 * S} ${0.3 * WORLD_W} ${horizon} Z`} fill={t.farDark} opacity="0.85" />
          <path d={`M${0.02 * WORLD_W} ${horizon} Q${0.13 * WORLD_W} ${horizon - 190 * S} ${0.2 * WORLD_W} ${horizon - 120 * S} L${0.02 * WORLD_W} ${horizon} Z`} fill="#FFFFFF" opacity="0.12" />
          {/* Corcovado peak with a tiny statue on top */}
          <path d={`M${0.66 * WORLD_W} ${horizon} L${0.8 * WORLD_W} ${horizon - 210 * S} L${0.94 * WORLD_W} ${horizon} Z`} fill={t.far} opacity="0.9" />
          <path d={`M${0.66 * WORLD_W} ${horizon} L${0.8 * WORLD_W} ${horizon - 210 * S} L${0.87 * WORLD_W} ${horizon - 105 * S} L${0.66 * WORLD_W} ${horizon} Z`} fill="#FFFFFF" opacity="0.1" />
          <g transform={`translate(${0.8 * WORLD_W} ${horizon - 210 * S}) scale(${S})`}>
            <path d="M-1.5 -2 L1.5 -2 L2.5 8 L-2.5 8 Z" fill={t.farDark} />
            <circle cx="0" cy="-5" r="2" fill={t.farDark} />
            <path d="M-8 -1 L8 -1" stroke={t.farDark} strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* pale beach strip along the waterline */}
          <rect y={horizon - 16 * S} width={WORLD_W} height={16 * S} fill="#F7ECC8" opacity="0.85" />
          {/* beachfront city towers */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h * 1.1;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={d.h * 1.1} fill={i % 2 ? t.far : t.farDark} opacity="0.9" />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h * 1.1} fill="#FFFFFF" opacity="0.14" />
                <rect x={d.x + d.w * 0.4} y={y - 10 * S} width={d.w * 0.2} height={10 * S} fill={t.farDark} opacity="0.9" />
                {/* lit windows */}
                <rect x={d.x + 10 * S} y={y + 12 * S} width={10 * S} height={12 * S} fill="#FFE082" opacity="0.5" />
                <rect x={d.x + d.w - 20 * S} y={y + 26 * S} width={10 * S} height={12 * S} fill="#FFFFFF" opacity="0.4" />
                <rect x={d.x + 10 * S} y={y + 44 * S} width={10 * S} height={12 * S} fill="#FFFFFF" opacity="0.35" />
              </g>
            );
          })}
          {/* wave sparkles, softly pulsing */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <path
              key={`w${i}`}
              d={`M${d.x} ${horizon - 44 * S + (i % 2) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
        </g>
      )}
      {t.id === "chichen" && (
        <g>
          {/* dense jungle canopy, far and near rows */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <rect x={d.x - 4 * S} y={horizon - d.h * 0.42} width={8 * S} height={d.h * 0.42} fill={t.farDark} />
              <circle cx={d.x} cy={horizon - d.h * 0.62} r={d.w * 0.36} fill={i % 2 ? t.far : t.farDark} />
              <circle cx={d.x - d.w * 0.22} cy={horizon - d.h * 0.45} r={d.w * 0.24} fill={t.far} />
              <circle cx={d.x + d.w * 0.22} cy={horizon - d.h * 0.45} r={d.w * 0.24} fill={i % 2 ? t.farDark : t.far} />
              <circle cx={d.x - d.w * 0.08} cy={horizon - d.h * 0.72} r={d.w * 0.1} fill="#FFFFFF" opacity="0.16" />
            </g>
          ))}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`n${i}`} opacity="0.95">
              <rect x={d.x + 60 * S - 5 * S} y={horizon - d.h * 0.5} width={10 * S} height={d.h * 0.5} fill={t.farDark} />
              <circle cx={d.x + 60 * S} cy={horizon - d.h * 0.75} r={d.w * 0.42} fill={t.far} />
              <circle cx={d.x + 60 * S - d.w * 0.26} cy={horizon - d.h * 0.55} r={d.w * 0.28} fill={t.farDark} />
              <circle cx={d.x + 60 * S + d.w * 0.26} cy={horizon - d.h * 0.55} r={d.w * 0.28} fill={t.far} />
            </g>
          ))}
          {/* step-pyramid ruins rising above the jungle */}
          {[0.3, 0.7].map((f, i) => (
            <g key={`p${i}`} transform={`translate(${f * WORLD_W} ${horizon}) scale(${S})`}>
              <rect x="-62" y="-46" width="124" height="46" fill={t.accent} opacity="0.9" />
              <rect x="-46" y="-76" width="92" height="30" fill={t.accent} opacity="0.95" />
              <rect x="-30" y="-104" width="60" height="28" fill={t.accent} />
              {/* shaded right side (sun is top-left) */}
              <rect x="44" y="-46" width="18" height="46" fill={t.farDark} opacity="0.45" />
              <rect x="28" y="-76" width="18" height="30" fill={t.farDark} opacity="0.45" />
              <rect x="14" y="-104" width="16" height="28" fill={t.farDark} opacity="0.45" />
              {/* sunlit top edge of each tier */}
              <rect x="-62" y="-46" width="124" height="3" fill="#FFFFFF" opacity="0.2" />
              <rect x="-46" y="-76" width="92" height="3" fill="#FFFFFF" opacity="0.2" />
              {/* temple on top */}
              <rect x="-18" y="-126" width="36" height="22" fill={t.accent} />
              <rect x="-22" y="-130" width="44" height="5" rx="1" fill={t.farDark} opacity="0.8" />
              <rect x="-5" y="-118" width="10" height="14" rx="1" fill={t.farDark} />
            </g>
          ))}
          {/* low jungle mist */}
          <g className="otto-amb-pulse-soft" style={animStyle(6, -3)}>
            <ellipse cx={0.25 * WORLD_W} cy={horizon - 30 * S} rx={0.2 * WORLD_W} ry={18 * S} fill="#FFFFFF" opacity="0.2" />
            <ellipse cx={0.75 * WORLD_W} cy={horizon - 26 * S} rx={0.18 * WORLD_W} ry={16 * S} fill="#FFFFFF" opacity="0.18" />
          </g>
        </g>
      )}
      {t.id === "burj" && (
        <g>
          {/* desert dune swell at the foot of the skyline */}
          <ellipse cx={0.5 * WORLD_W} cy={horizon + 10 * S} rx={0.62 * WORLD_W} ry={44 * S} fill={t.hill} opacity="0.6" />
          {/* modern glass skyline */}
          {bg.distant.map((d, i) => {
            const h = d.h * 1.7;
            const y = horizon - h;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={h} fill={i % 2 ? t.far : t.farDark} opacity="0.92" />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={h} fill="#FFFFFF" opacity="0.16" />
                {/* glass sheen stripe */}
                <rect x={d.x + d.w * 0.3} y={y + 8 * S} width={d.w * 0.18} height={h - 16 * S} fill="#FFFFFF" opacity="0.1" />
                {/* antenna on some towers */}
                {i % 3 === 0 && (
                  <line x1={d.x + d.w / 2} y1={y} x2={d.x + d.w / 2} y2={y - 22 * S} stroke={t.farDark} strokeWidth={2 * S} />
                )}
                {/* lit windows */}
                <rect x={d.x + 10 * S} y={y + 14 * S} width={10 * S} height={12 * S} fill="#FFE082" opacity="0.5" />
                <rect x={d.x + d.w - 20 * S} y={y + 30 * S} width={10 * S} height={12 * S} fill="#FFFFFF" opacity="0.4" />
                <rect x={d.x + 10 * S} y={y + 52 * S} width={10 * S} height={12 * S} fill="#FFFFFF" opacity="0.35" />
              </g>
            );
          })}
          {/* the Burj Khalifa itself, towering over the skyline */}
          <g transform={`translate(${0.5 * WORLD_W} ${horizon}) scale(${S})`}>
            <rect x="-34" y="-150" width="68" height="150" fill={t.far} />
            <rect x="-26" y="-220" width="52" height="70" fill={t.far} opacity="0.95" />
            <rect x="-18" y="-280" width="36" height="60" fill={t.far} opacity="0.9" />
            {/* shaded right side of every setback */}
            <rect x="22" y="-150" width="12" height="150" fill={t.farDark} opacity="0.5" />
            <rect x="14" y="-220" width="12" height="70" fill={t.farDark} opacity="0.5" />
            <rect x="8" y="-280" width="10" height="60" fill={t.farDark} opacity="0.5" />
            {/* lit left edge */}
            <rect x="-34" y="-150" width="5" height="150" fill="#FFFFFF" opacity="0.16" />
            <rect x="-26" y="-220" width="5" height="70" fill="#FFFFFF" opacity="0.16" />
            {/* needle spire */}
            <path d="M-6 -280 L0 -330 L6 -280 Z" fill={t.farDark} />
            <circle cx="0" cy="-332" r="3" fill="#FFE082" opacity="0.9" />
            {/* lit windows up the tower */}
            <g fill="#FFE082" opacity="0.55">
              <rect x="-22" y="-130" width="8" height="10" />
              <rect x="4" y="-100" width="8" height="10" />
              <rect x="-14" y="-200" width="8" height="10" />
              <rect x="-8" y="-260" width="8" height="10" />
            </g>
          </g>
        </g>
      )}
      {t.id === "alps" && (
        <g>
          {/* snowy peaks, far and near */}
          <path d={`M0 ${horizon} L${0.16 * WORLD_W} ${horizon - 260 * S} L${0.32 * WORLD_W} ${horizon - 70 * S} L${0.52 * WORLD_W} ${horizon - 300 * S} L${0.7 * WORLD_W} ${horizon - 90 * S} L${0.86 * WORLD_W} ${horizon - 240 * S} L${WORLD_W} ${horizon - 50 * S} L${WORLD_W} ${horizon} Z`} fill={t.hill} opacity="0.75" />
          {/* snow caps on the high peaks */}
          <path d={`M${0.16 * WORLD_W} ${horizon - 260 * S} L${0.205 * WORLD_W} ${horizon - 200 * S} L${0.16 * WORLD_W} ${horizon - 220 * S} L${0.115 * WORLD_W} ${horizon - 200 * S} Z`} fill="#FFFFFF" opacity="0.85" />
          <path d={`M${0.52 * WORLD_W} ${horizon - 300 * S} L${0.57 * WORLD_W} ${horizon - 232 * S} L${0.52 * WORLD_W} ${horizon - 254 * S} L${0.47 * WORLD_W} ${horizon - 232 * S} Z`} fill="#FFFFFF" opacity="0.85" />
          <path d={`M${0.86 * WORLD_W} ${horizon - 240 * S} L${0.9 * WORLD_W} ${horizon - 188 * S} L${0.86 * WORLD_W} ${horizon - 206 * S} L${0.82 * WORLD_W} ${horizon - 188 * S} Z`} fill="#FFFFFF" opacity="0.85" />
          {/* shaded right faces of the peaks */}
          <path d={`M${0.52 * WORLD_W} ${horizon - 300 * S} L${0.7 * WORLD_W} ${horizon - 90 * S} L${0.61 * WORLD_W} ${horizon - 90 * S} Z`} fill={t.hillDark} opacity="0.5" />
          <path d={`M${0.16 * WORLD_W} ${horizon - 260 * S} L${0.32 * WORLD_W} ${horizon - 70 * S} L${0.24 * WORLD_W} ${horizon - 70 * S} Z`} fill={t.hillDark} opacity="0.5" />
          {/* alpine lake band */}
          <rect y={horizon - 50 * S} width={WORLD_W} height={50 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 50 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.25" />
          {/* sparkles on the lake, softly pulsing */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <path
              key={`s${i}`}
              d={`M${d.x} ${horizon - 36 * S + (i % 2) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* pine forest along the shore */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <rect x={d.x - 3 * S} y={horizon - d.h * 0.2} width={6 * S} height={d.h * 0.2} fill={t.farDark} />
              <path d={`M${d.x} ${horizon - d.h} L${d.x + d.w * 0.3} ${horizon - d.h * 0.2} L${d.x - d.w * 0.3} ${horizon - d.h * 0.2} Z`} fill={i % 2 ? t.far : t.farDark} />
              <path d={`M${d.x} ${horizon - d.h} L${d.x + d.w * 0.3} ${horizon - d.h * 0.2} L${d.x + d.w * 0.1} ${horizon - d.h * 0.2} L${d.x} ${horizon - d.h * 0.7} Z`} fill={t.farDark} opacity="0.45" />
              {/* snow dusting on the sun side */}
              <path d={`M${d.x} ${horizon - d.h} L${d.x - d.w * 0.12} ${horizon - d.h * 0.72} L${d.x - d.w * 0.04} ${horizon - d.h * 0.72} Z`} fill="#FFFFFF" opacity="0.5" />
            </g>
          ))}
        </g>
      )}

      {t.id === "sagrada" && (
        <g>
          {/* Barcelona streets: pale apartment blocks with
              terracotta roofs along the horizon */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 16 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={t.accent}
                  opacity="0.85"
                />
                <rect x={d.x + 10 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity={0.4} />
                <rect x={d.x + d.w - 24 * S} y={y + 14 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.5} />
                <rect x={d.x + 8 * S} y={horizon - 28 * S} width={d.w - 16 * S} height={10 * S} rx={2 * S} fill={i % 2 ? t.accent : "#FFFFFF"} opacity="0.7" />
              </g>
            );
          })}
          {/* the Sagrada Familia itself: eight Gaudi spires rising
              over the rooftops, tallest at the centre */}
          <g transform={`translate(${WORLD_W / 2} ${horizon}) scale(${S})`}>
            <ellipse cx="8" cy="0" rx="210" ry="8" fill="#0B2233" opacity="0.1" />
            <rect x="-190" y="-96" width="380" height="96" fill="#C7B89A" opacity="0.95" />
            <rect x="-190" y="-96" width="10" height="96" fill="#FFFFFF" opacity="0.18" />
            <rect x="140" y="-96" width="50" height="96" fill="#8A7A5A" opacity="0.4" />
            <path d="M-190 -96 L-140 -118 L-90 -96 Z M-60 -96 L0 -128 L60 -96 Z M90 -96 L140 -118 L190 -96 Z" fill="#A89468" opacity="0.9" />
            {[[-165, -170], [-115, -196], [-60, -218], [-15, -236], [30, -228], [80, -204], [125, -182], [168, -158]].map(([x, top], i) => (
              <g key={i}>
                <path d={`M${x - 13} -96 L${x} ${top} L${x + 13} -96 Z`} fill="#C7B89A" stroke="#A89468" strokeWidth="1" />
                <path d={`M${x} ${top} L${x + 13} -96 L${x} -96 Z`} fill="#8A7A5A" opacity="0.4" />
                <circle cx={x} cy={top + 26} r="4" fill={["#2FA89A", "#D64541", "#E8B93C", "#3E7FB4"][i % 4]} opacity="0.85" />
                <circle cx={x} cy={top + 44} r="3" fill={["#E8B93C", "#2FA89A", "#E87AA0", "#D64541"][i % 4]} opacity="0.8" />
              </g>
            ))}
            <circle cx="0" cy="-64" r="14" fill="#7EC8E3" stroke="#5A8CA3" strokeWidth="2" />
            <circle cx="0" cy="-64" r="5" fill="#FFE082" />
          </g>
          {/* Mediterranean: a blue strip at the right edge + palms
              along the promenade */}
          <rect x={0.86 * WORLD_W} y={horizon - 40 * S} width={0.14 * WORLD_W} height={40 * S} fill={t.water} opacity="0.85" />
          <rect x={0.86 * WORLD_W} y={horizon - 40 * S} width={0.14 * WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.3" />
          {[0.06, 0.14, 0.76, 0.84].map((f, i) => (
            <g key={i} transform={`translate(${f * WORLD_W} ${horizon}) scale(${S})`}>
              <path d="M0 0 Q2 -26 0 -48" stroke="#6B4423" strokeWidth="4" fill="none" strokeLinecap="round" />
              <g stroke={t.leaf} strokeWidth="3" fill="none" strokeLinecap="round">
                <path d="M0 -48 Q-18 -58 -26 -46 M0 -48 Q-8 -64 -4 -68 M0 -48 Q10 -62 20 -52 M0 -48 Q18 -56 28 -44 M0 -48 Q0 -66 4 -70" />
              </g>
              <circle cx="-3" cy="-44" r="3" fill="#8B5A2B" />
              <circle cx="3" cy="-43" r="3" fill="#8B5A2B" />
            </g>
          ))}
        </g>
      )}
      {t.id === "banff" && (
        <g>
          {/* Rocky Mountains: big snowy peaks across the band */}
          {[
            { x: 0.02, w: 0.24, h: 210 },
            { x: 0.18, w: 0.3, h: 260 },
            { x: 0.42, w: 0.26, h: 230 },
            { x: 0.62, w: 0.3, h: 275 },
            { x: 0.84, w: 0.2, h: 200 },
          ].map((p, i) => {
            const x0 = p.x * WORLD_W;
            const w = p.w * WORLD_W;
            const top = horizon - p.h * S;
            const midX = x0 + w * (i % 2 === 0 ? 0.42 : 0.55);
            return (
              <g key={i}>
                <path
                  d={`M${x0} ${horizon} L${midX} ${top} L${x0 + w} ${horizon} Z`}
                  fill={i % 2 ? t.farDark : t.far}
                />
                <path
                  d={`M${midX} ${top} L${x0 + w} ${horizon} L${midX + w * 0.12} ${horizon} Z`}
                  fill={t.farDark}
                  opacity="0.55"
                />
                {/* snowcap: white peak with dripping edges */}
                <path
                  d={`M${midX} ${top} L${midX - w * 0.09} ${top + p.h * 0.24 * S} L${midX - w * 0.04} ${top + p.h * 0.17 * S} L${midX} ${top + p.h * 0.3 * S} L${midX + w * 0.05} ${top + p.h * 0.18 * S} L${midX + w * 0.1} ${top + p.h * 0.26 * S} Z`}
                  fill="#FFFFFF"
                  opacity="0.95"
                />
              </g>
            );
          })}
          {/* turquoise lake band + sunlit shimmer */}
          <rect y={horizon - 58 * S} width={WORLD_W} height={58 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 58 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.3" />
          <ellipse cx={0.2 * WORLD_W} cy={horizon - 28 * S} rx={0.24 * WORLD_W} ry={22 * S} fill="#FFFFFF" opacity="0.18" />
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 44 * S + (i % 3) * 13 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.4"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* pine forest along the far shore */}
          {bg.distant.map((d, i) => (
            <g key={`p${i}`} transform={`translate(${d.x + 40 * S} ${horizon - 56 * S}) scale(${S})`}>
              <path d={`M0 0 L${-10 - (i % 3) * 3} ${26 + (i % 3) * 6} L${10 + (i % 3) * 3} ${26 + (i % 3) * 6} Z`} fill={i % 2 ? t.far : t.farDark} />
              <path d={`M0 ${-18 - (i % 3) * 4} L${-8} 4 L8 4 Z`} fill={i % 2 ? t.farDark : t.far} />
            </g>
          ))}
          {/* a red canoe drifting on the lake, bobbing gently */}
          <g className="otto-amb-bob-world" style={animStyle(4.8, -1.2)}>
            <g transform={`translate(${0.62 * WORLD_W} ${horizon - 34 * S}) scale(${S})`}>
              <path d="M-30 0 Q-32 10 -20 10 L20 10 Q32 10 30 0 L24 -2 L-24 -2 Z" fill="#C94F3D" />
              <path d="M20 10 Q32 10 30 0 L24 -2 L20 -2 Z" fill="#8A2E22" opacity="0.5" />
              <circle cx="0" cy="-6" r="5" fill="#37474F" />
              <path d="M-6 -2 Q0 -10 6 -2 Z" fill="#E8B93C" />
            </g>
          </g>
        </g>
      )}
      {t.id === "grandpalace" && (
        <g>
          {/* golden temple roofs: tiered rooftops + chedi spires
              along the palace gardens */}
          <rect y={horizon - 26 * S} width={WORLD_W} height={26 * S} fill={t.far} opacity="0.5" />
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? "#F2E3BE" : "#E8D9B0"} opacity="0.95" />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.2" />
                {/* two golden roof tiers with upturned corners */}
                <path
                  d={`M${d.x - 6 * S} ${y} L${d.x + d.w / 2} ${y - 22 * S} L${d.x + d.w + 6 * S} ${y} Z`}
                  fill={t.accent}
                  opacity="0.95"
                />
                <path
                  d={`M${d.x + d.w * 0.2} ${y - 20 * S} L${d.x + d.w / 2} ${y - 36 * S} L${d.x + d.w * 0.8} ${y - 20 * S} Z`}
                  fill="#E8B93C"
                  opacity="0.95"
                />
                <path
                  d={`M${d.x + d.w / 2} ${y - 36 * S} L${d.x + d.w / 2} ${y - 52 * S}`}
                  stroke={t.accent}
                  strokeWidth={3 * S}
                  strokeLinecap="round"
                />
                <circle cx={d.x + d.w / 2} cy={y - 54 * S} r={4 * S} fill="#E8B93C" />
                <rect x={d.x + d.w * 0.42} y={horizon - 34 * S} width={d.w * 0.16} height={34 * S} rx={2 * S} fill="#37474F" opacity="0.85" />
                <rect x={d.x + 10 * S} y={y + 12 * S} width={10 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.6} />
                <rect x={d.x + d.w - 20 * S} y={y + 12 * S} width={10 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.6} />
              </g>
            );
          })}
          {/* the great golden chedi, centre of the palace */}
          <g transform={`translate(${WORLD_W / 2} ${horizon}) scale(${S})`}>
            <ellipse cx="6" cy="0" rx="70" ry="7" fill="#0B2233" opacity="0.1" />
            <rect x="-56" y="-26" width="112" height="26" rx="2" fill="#E8D9B0" />
            <rect x="-44" y="-40" width="88" height="14" rx="2" fill="#F2E3BE" />
            <path d="M-34 -40 Q-34 -78 0 -84 Q34 -78 34 -40 Z" fill={t.accent} />
            <path d="M0 -84 Q34 -78 34 -40 L0 -40 Z" fill="#8A6408" opacity="0.35" />
            <ellipse cx="-12" cy="-58" rx="6" ry="10" fill="#FFE082" opacity="0.5" transform="rotate(-12 -12 -58)" />
            <rect x="-8" y="-96" width="16" height="12" rx="2" fill="#C9962E" />
            <path d="M-4 -96 L0 -128 L4 -96 Z" fill="#E8B93C" />
            <circle cx="0" cy="-131" r="4" fill="#E8B93C" />
            <circle cx="0" cy="-136" r="2" fill="#FFF3C4" />
          </g>
          {/* garden trees between the temples */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`g${i}`}>
              <rect x={d.x + 60 * S - 4 * S} y={horizon - d.h * 0.4} width={8 * S} height={d.h * 0.4} fill={t.farDark} />
              <circle cx={d.x + 60 * S} cy={horizon - d.h * 0.6} r={d.w * 0.3} fill={t.leaf} opacity="0.9" />
              <circle cx={d.x + 60 * S - d.w * 0.12} cy={horizon - d.h * 0.68} r={d.w * 0.1} fill="#FFFFFF" opacity="0.18" />
            </g>
          ))}
        </g>
      )}
      {t.id === "halong" && (
        <g>
          {/* emerald sea band */}
          <rect y={horizon - 66 * S} width={WORLD_W} height={66 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 66 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.28" />
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 32 * S} rx={0.26 * WORLD_W} ry={24 * S} fill="#FFE9B0" opacity="0.15" />
          {/* limestone karst islands rising from the bay */}
          {[
            { x: 0.04, w: 0.13, h: 150 },
            { x: 0.16, w: 0.1, h: 210 },
            { x: 0.3, w: 0.15, h: 120 },
            { x: 0.47, w: 0.11, h: 240 },
            { x: 0.6, w: 0.14, h: 165 },
            { x: 0.76, w: 0.09, h: 195 },
            { x: 0.87, w: 0.12, h: 135 },
          ].map((k, i) => {
            const x0 = k.x * WORLD_W;
            const w = k.w * WORLD_W;
            const top = horizon - 60 * S - k.h * S;
            const midX = x0 + w / 2;
            return (
              <g key={i}>
                <path
                  d={`M${x0} ${horizon - 58 * S} Q${x0 - w * 0.06} ${top + k.h * 0.55 * S} ${midX - w * 0.28} ${top + k.h * 0.22 * S} Q${midX} ${top - k.h * 0.08 * S} ${midX + w * 0.28} ${top + k.h * 0.22 * S} Q${x0 + w + w * 0.06} ${top + k.h * 0.55 * S} ${x0 + w} ${horizon - 58 * S} Z`}
                  fill={i % 2 ? t.far : t.farDark}
                />
                <path
                  d={`M${midX} ${top - k.h * 0.08 * S} Q${midX + w * 0.28} ${top + k.h * 0.22 * S} Q${x0 + w + w * 0.06} ${top + k.h * 0.55 * S} ${x0 + w} ${horizon - 58 * S} L${midX + w * 0.1} ${horizon - 58 * S} Z`}
                  fill={t.farDark}
                  opacity="0.5"
                />
                {/* jungle cap on the summit */}
                <ellipse cx={midX} cy={top + k.h * 0.08 * S} rx={w * 0.3} ry={k.h * 0.1 * S} fill={t.leaf} opacity="0.9" />
                <circle cx={midX - w * 0.12} cy={top + k.h * 0.04 * S} r={w * 0.09} fill={t.leaf} opacity="0.9" />
                <circle cx={midX + w * 0.12} cy={top + k.h * 0.06 * S} r={w * 0.08} fill={t.leafDark} opacity="0.9" />
                {/* reflection in the water */}
                <ellipse cx={midX} cy={horizon - 40 * S} rx={w * 0.45} ry={10 * S} fill={t.farDark} opacity="0.25" />
              </g>
            );
          })}
          {/* wave sparkles, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 50 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* distant junks with battened sails, bobbing gently */}
          {bg.boats.slice(0, 3).map((b, i) => (
            <g key={i} className="otto-amb-bob-world" style={animStyle(4.5 + (i % 3) * 0.9, -(i * 1.3))}>
              <g transform={`translate(${b.x} ${b.y + 8 * S}) scale(${b.flip ? -b.s : b.s})`}>
                <path d="M-26 14 L26 14 L18 26 L-18 26 Z" fill="#8A4436" />
                <line x1="0" y1="14" x2="0" y2="-24" stroke="#7A5C3E" strokeWidth="3" />
                <path d="M0 -22 L0 12 L22 12 L22 -14 Q11 -20 0 -22 Z" fill="#E8D9B0" opacity="0.95" />
                <path d="M0 -14 L22 -14 M0 -6 L22 -6 M0 2 L22 2" stroke="#8A4436" strokeWidth="1.6" />
                <path d="M0 -18 L0 12 L-16 12 L-16 -8 Q-8 -14 0 -18 Z" fill="#D64541" opacity="0.9" />
                <path d="M0 -10 L-16 -10 M0 -2 L-16 -2" stroke="#A92E2A" strokeWidth="1.4" />
              </g>
            </g>
          ))}
        </g>
      )}
      {t.id === "gyeongbokgung" && (
        <g>
          {/* mountains behind the palace (Bugaksan ridge) */}
          {[
            { x: 0.0, w: 0.3, h: 150 },
            { x: 0.24, w: 0.34, h: 190 },
            { x: 0.52, w: 0.3, h: 165 },
            { x: 0.76, w: 0.26, h: 140 },
          ].map((p, i) => {
            const x0 = p.x * WORLD_W;
            const w = p.w * WORLD_W;
            const top = horizon - p.h * S;
            const midX = x0 + w * 0.5;
            return (
              <g key={i}>
                <path
                  d={`M${x0} ${horizon} L${midX} ${top} L${x0 + w} ${horizon} Z`}
                  fill={i % 2 ? t.farDark : t.far}
                  opacity="0.85"
                />
                <path
                  d={`M${midX} ${top} L${x0 + w} ${horizon} L${midX + w * 0.14} ${horizon} Z`}
                  fill={t.farDark}
                  opacity="0.5"
                />
              </g>
            );
          })}
          {/* palace roofline: wide curved roofs along the horizon */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? "#F2E3BE" : "#E8D9B0"} opacity="0.95" />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.18" />
                {/* red pillars */}
                <rect x={d.x + 8 * S} y={y + 10 * S} width={6 * S} height={d.h - 10 * S} fill="#A84A3A" opacity="0.9" />
                <rect x={d.x + d.w - 14 * S} y={y + 10 * S} width={6 * S} height={d.h - 10 * S} fill="#A84A3A" opacity="0.9" />
                {/* curved roof with upturned corners */}
                <path
                  d={`M${d.x - 8 * S} ${y} Q${d.x + d.w / 2} ${y - 30 * S} ${d.x + d.w + 8 * S} ${y} L${d.x + d.w + 2 * S} ${y + 8 * S} Q${d.x + d.w / 2} ${y - 16 * S} ${d.x - 2 * S} ${y + 8 * S} Z`}
                  fill={t.roof}
                  opacity="0.95"
                />
                <path
                  d={`M${d.x - 8 * S} ${y} Q${d.x + d.w / 2} ${y - 30 * S} ${d.x + d.w + 8 * S} ${y}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={1.4 * S}
                  opacity="0.2"
                />
                <path
                  d={`M${d.x - 8 * S} ${y} Q${d.x - 16 * S} ${y - 10 * S} ${d.x - 14 * S} ${y - 18 * S} M${d.x + d.w + 8 * S} ${y} Q${d.x + d.w + 16 * S} ${y - 10 * S} ${d.x + d.w + 14 * S} ${y - 18 * S}`}
                  fill="none"
                  stroke={t.roof}
                  strokeWidth={2.4 * S}
                  strokeLinecap="round"
                />
                <circle cx={d.x - 14 * S} cy={y - 19 * S} r={3 * S} fill="#D4A017" />
                <circle cx={d.x + d.w + 14 * S} cy={y - 19 * S} r={3 * S} fill="#D4A017" />
                <rect x={d.x + d.w / 2 - 10 * S} y={horizon - 30 * S} width={20 * S} height={30 * S} rx={2 * S} fill="#8B5A2B" opacity="0.85" />
              </g>
            );
          })}
          {/* cherry-blossom trees between the halls */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`c${i}`}>
              <path d={`M${d.x + 60 * S} ${horizon} Q${d.x + 62 * S} ${horizon - d.h * 0.3} ${d.x + 60 * S} ${horizon - d.h * 0.45}`} stroke="#6B4423" strokeWidth={5 * S} fill="none" strokeLinecap="round" />
              <circle cx={d.x + 60 * S} cy={horizon - d.h * 0.62} r={d.w * 0.32} fill={t.leaf} opacity="0.95" />
              <circle cx={d.x + 60 * S - d.w * 0.2} cy={horizon - d.h * 0.48} r={d.w * 0.22} fill="#F2A0B5" opacity="0.95" />
              <circle cx={d.x + 60 * S + d.w * 0.2} cy={horizon - d.h * 0.48} r={d.w * 0.22} fill="#F7C6D4" opacity="0.95" />
              <circle cx={d.x + 60 * S - d.w * 0.08} cy={horizon - d.h * 0.7} r={d.w * 0.1} fill="#FFFFFF" opacity="0.25" />
            </g>
          ))}
        </g>
      )}
      {t.id === "milford" && (
        <g>
          {/* fjord cliffs: steep dark walls left and right, water
              between them, waterfalls down both faces */}
          <rect y={horizon - 66 * S} width={WORLD_W} height={66 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 66 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          {/* left cliff */}
          <path
            d={`M0 ${horizon} L0 ${horizon - 240 * S} L${0.1 * WORLD_W} ${horizon - 280 * S} L${0.22 * WORLD_W} ${horizon - 190 * S} L${0.3 * WORLD_W} ${horizon - 66 * S} L${0.3 * WORLD_W} ${horizon} Z`}
            fill={t.farDark}
          />
          <path
            d={`M${0.1 * WORLD_W} ${horizon - 280 * S} L${0.22 * WORLD_W} ${horizon - 190 * S} L${0.3 * WORLD_W} ${horizon - 66 * S} L${0.3 * WORLD_W} ${horizon} L${0.18 * WORLD_W} ${horizon} Z`}
            fill={t.far}
            opacity="0.55"
          />
          {/* right cliff */}
          <path
            d={`M${WORLD_W} ${horizon} L${WORLD_W} ${horizon - 220 * S} L${0.9 * WORLD_W} ${horizon - 265 * S} L${0.78 * WORLD_W} ${horizon - 180 * S} L${0.7 * WORLD_W} ${horizon - 66 * S} L${0.7 * WORLD_W} ${horizon} Z`}
            fill={t.far}
          />
          <path
            d={`M${WORLD_W} ${horizon - 220 * S} L${0.9 * WORLD_W} ${horizon - 265 * S} L${0.78 * WORLD_W} ${horizon - 180 * S} L${0.82 * WORLD_W} ${horizon} L${WORLD_W} ${horizon} Z`}
            fill={t.farDark}
            opacity="0.55"
          />
          {/* Mitre Peak far down the fjord, centre */}
          <path
            d={`M${0.42 * WORLD_W} ${horizon - 60 * S} L${0.5 * WORLD_W} ${horizon - 230 * S} L${0.58 * WORLD_W} ${horizon - 60 * S} Z`}
            fill={t.farDark}
            opacity="0.9"
          />
          <path
            d={`M${0.5 * WORLD_W} ${horizon - 230 * S} L${0.58 * WORLD_W} ${horizon - 60 * S} L${0.52 * WORLD_W} ${horizon - 60 * S} Z`}
            fill={t.far}
            opacity="0.5"
          />
          {/* rainforest caps on the cliff tops */}
          <ellipse cx={0.1 * WORLD_W} cy={horizon - 272 * S} rx={0.1 * WORLD_W} ry={22 * S} fill={t.leaf} opacity="0.9" />
          <ellipse cx={0.9 * WORLD_W} cy={horizon - 256 * S} rx={0.09 * WORLD_W} ry={20 * S} fill={t.leaf} opacity="0.9" />
          {/* waterfalls down both cliffs, mist at their feet */}
          <g className="otto-amb-pulse-soft" style={animStyle(4.2, -0.8)}>
            <path d={`M${0.14 * WORLD_W} ${horizon - 200 * S} Q${0.13 * WORLD_W} ${horizon - 120 * S} ${0.15 * WORLD_W} ${horizon - 62 * S}`} fill="none" stroke="#FFFFFF" strokeWidth={7 * S} strokeLinecap="round" opacity="0.85" />
            <path d={`M${0.86 * WORLD_W} ${horizon - 190 * S} Q${0.87 * WORLD_W} ${horizon - 120 * S} ${0.85 * WORLD_W} ${horizon - 62 * S}`} fill="none" stroke="#FFFFFF" strokeWidth={6 * S} strokeLinecap="round" opacity="0.85" />
            <ellipse cx={0.15 * WORLD_W} cy={horizon - 58 * S} rx={36 * S} ry={10 * S} fill="#FFFFFF" opacity="0.45" />
            <ellipse cx={0.85 * WORLD_W} cy={horizon - 58 * S} rx={32 * S} ry={9 * S} fill="#FFFFFF" opacity="0.45" />
          </g>
          {/* rainforest band along the waterline + wave sparkles */}
          <ellipse cx={0.5 * WORLD_W} cy={horizon - 60 * S} rx={0.22 * WORLD_W} ry={16 * S} fill={t.leaf} opacity="0.7" />
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 48 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.3"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
        </g>
      )}

      {t.id === "tigersnest" && (
        <g>
          {/* snow-capped Himalayan peaks across the horizon */}
          {[
            { x: 0.1, w: 0.34, h: 250 },
            { x: 0.38, w: 0.4, h: 300 },
            { x: 0.68, w: 0.36, h: 230 },
          ].map((p, i) => {
            const px = p.x * WORLD_W;
            const pw = p.w * WORLD_W;
            const ph = p.h * S;
            return (
              <g key={i}>
                <path
                  d={`M${px} ${horizon} L${px + pw / 2} ${horizon - ph} L${px + pw} ${horizon} Z`}
                  fill={i % 2 ? t.hillDark : t.farDark}
                  opacity="0.85"
                />
                {/* lit left slope (sun is top-left) */}
                <path
                  d={`M${px} ${horizon} L${px + pw / 2} ${horizon - ph} L${px + pw * 0.42} ${horizon} Z`}
                  fill={t.hill}
                  opacity="0.5"
                />
                {/* snow cap with a jagged lower edge */}
                <path
                  d={`M${px + pw / 2 - pw * 0.13} ${horizon - ph * 0.72} L${px + pw / 2} ${horizon - ph} L${px + pw / 2 + pw * 0.13} ${horizon - ph * 0.72} L${px + pw / 2 + pw * 0.06} ${horizon - ph * 0.66} L${px + pw / 2} ${horizon - ph * 0.74} L${px + pw / 2 - pw * 0.06} ${horizon - ph * 0.66} Z`}
                  fill="#FFFFFF"
                  opacity="0.9"
                />
              </g>
            );
          })}
          {/* the monastery on its cliff, small in the distance */}
          <g transform={`translate(${0.74 * WORLD_W} ${horizon}) scale(${S})`}>
            <path d="M-40 0 L-30 -70 L-26 -96 L26 -96 L30 -70 L40 0 Z" fill={t.farDark} opacity="0.9" />
            <path d="M-40 0 L-30 -70 L-26 -96 L-10 -96 L-16 -70 L-22 0 Z" fill={t.far} opacity="0.7" />
            <rect x="-24" y="-126" width="48" height="30" fill="#F7F3E8" opacity="0.95" />
            <rect x="-24" y="-108" width="48" height="5" fill={t.accent} opacity="0.9" />
            <path d="M-28 -126 L0 -142 L28 -126 Z" fill="#D9A85F" opacity="0.95" />
            <rect x="-14" y="-122" width="6" height="7" fill="#37474F" opacity="0.8" />
            <rect x="-3" y="-122" width="6" height="7" fill="#37474F" opacity="0.8" />
            <rect x="8" y="-122" width="6" height="7" fill="#37474F" opacity="0.8" />
          </g>
          {/* pine forest band along the horizon */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <path
                d={`M${d.x - d.w * 0.28} ${horizon} L${d.x} ${horizon - d.h * 0.95} L${d.x + d.w * 0.28} ${horizon} Z`}
                fill={i % 2 ? t.far : t.farDark}
                opacity="0.9"
              />
              <path
                d={`M${d.x - d.w * 0.2} ${horizon} L${d.x} ${horizon - d.h * 0.75} L${d.x + d.w * 0.1} ${horizon} Z`}
                fill={t.farDark}
                opacity="0.5"
              />
              {/* snow dusting on the pine tips */}
              <path
                d={`M${d.x - d.w * 0.07} ${horizon - d.h * 0.8} L${d.x} ${horizon - d.h * 0.95} L${d.x + d.w * 0.07} ${horizon - d.h * 0.8} Z`}
                fill="#FFFFFF"
                opacity="0.35"
              />
            </g>
          ))}
        </g>
      )}
      {t.id === "sigiriya" && (
        <g>
          {/* the great rock monolith rising over the jungle */}
          <g>
            <path
              d={`M${0.3 * WORLD_W} ${horizon} L${0.34 * WORLD_W} ${horizon - 190 * S} L${0.38 * WORLD_W} ${horizon - 230 * S} L${0.58 * WORLD_W} ${horizon - 230 * S} L${0.62 * WORLD_W} ${horizon - 190 * S} L${0.66 * WORLD_W} ${horizon} Z`}
              fill={t.farDark}
              opacity="0.9"
            />
            {/* lit left face of the rock */}
            <path
              d={`M${0.3 * WORLD_W} ${horizon} L${0.34 * WORLD_W} ${horizon - 190 * S} L${0.38 * WORLD_W} ${horizon - 230 * S} L${0.44 * WORLD_W} ${horizon - 230 * S} L${0.42 * WORLD_W} ${horizon} Z`}
              fill={t.far}
              opacity="0.55"
            />
            {/* palace ruins on the flat summit */}
            <rect x={0.44 * WORLD_W} y={horizon - 252 * S} width={0.09 * WORLD_W} height={22 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.47 * WORLD_W} y={horizon - 262 * S} width={12 * S} height={12 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.5 * WORLD_W} y={horizon - 258 * S} width={10 * S} height={8 * S} fill={t.farDark} opacity="0.9" />
            {/* garden terraces stepping down from the rock */}
            <g stroke={t.far} strokeWidth={2 * S} opacity="0.6">
              <line x1={0.12 * WORLD_W} y1={horizon - 26 * S} x2={0.88 * WORLD_W} y2={horizon - 26 * S} />
              <line x1={0.16 * WORLD_W} y1={horizon - 14 * S} x2={0.84 * WORLD_W} y2={horizon - 14 * S} />
            </g>
          </g>
          {/* dense jungle canopy band along the horizon */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x} cy={horizon - d.h * 0.3} rx={d.w * 0.5} ry={d.h * 0.42} fill={i % 2 ? t.far : t.farDark} opacity="0.95" />
              <ellipse cx={d.x - d.w * 0.3} cy={horizon - d.h * 0.18} rx={d.w * 0.3} ry={d.h * 0.3} fill={t.farDark} opacity="0.9" />
              <ellipse cx={d.x + d.w * 0.3} cy={horizon - d.h * 0.2} rx={d.w * 0.28} ry={d.h * 0.28} fill={t.far} opacity="0.9" />
              {/* sunlit canopy tops on the sun side */}
              <ellipse cx={d.x - d.w * 0.12} cy={horizon - d.h * 0.52} rx={d.w * 0.16} ry={d.h * 0.12} fill="#FFFFFF" opacity="0.18" />
            </g>
          ))}
        </g>
      )}
      {t.id === "bagan" && (
        <g>
          {/* hundreds of temple spires across the plains — deterministic
              heights from the index, so the same day always shows the
              same skyline */}
          {Array.from({ length: 24 }, (_, i) => {
            const x = (i + 0.5) * (WORLD_W / 24) + (((i * 53) % 17) - 8) * S;
            const h = (58 + ((i * 37) % 5) * 24) * S;
            const w = (44 + ((i * 23) % 3) * 16) * S;
            const big = i === 11;
            const bh = big ? h * 1.7 : h;
            const bw = big ? w * 1.5 : w;
            return (
              <g key={i} opacity={big ? 1 : 0.88}>
                <rect x={x - bw / 2} y={horizon - bh * 0.45} width={bw} height={bh * 0.45} fill={i % 2 ? t.far : t.farDark} />
                <path
                  d={`M${x - bw * 0.36} ${horizon - bh * 0.45} L${x} ${horizon - bh} L${x + bw * 0.36} ${horizon - bh * 0.45} Z`}
                  fill={i % 2 ? t.farDark : t.far}
                />
                {/* lit left edge of the spire */}
                <path
                  d={`M${x - bw * 0.36} ${horizon - bh * 0.45} L${x} ${horizon - bh} L${x - bw * 0.08} ${horizon - bh * 0.45} Z`}
                  fill="#FFFFFF"
                  opacity="0.12"
                />
                <circle cx={x} cy={horizon - bh - 3 * S} r={3.4 * S} fill={t.accent} opacity="0.9" />
              </g>
            );
          })}
          {/* hot-air balloons drifting over the temples, bobbing gently */}
          {[
            { x: 0.16, y: 250, s: 1.15, c: "#D64541" },
            { x: 0.55, y: 310, s: 0.9, c: "#3E7FB4" },
            { x: 0.84, y: 230, s: 1.0, c: "#E8B93C" },
          ].map((b, i) => (
            <g key={i} className="otto-amb-bob-world" style={animStyle(5.5 + i * 1.1, -(i * 1.7))}>
              <g transform={`translate(${b.x * WORLD_W} ${horizon - b.y * S}) scale(${b.s * S})`}>
                <path d="M0 -26 C14 -26 20 -14 20 -4 C20 8 11 16 0 16 C-11 16 -20 8 -20 -4 C-20 -14 -14 -26 0 -26 Z" fill={b.c} opacity="0.92" />
                <path d="M0 -26 C6 -26 10 -14 10 -4 C10 8 5 16 0 16 Z" fill="#FFFFFF" opacity="0.35" />
                <path d="M-20 -4 L20 -4" stroke="#FFFFFF" strokeWidth="2" opacity="0.4" />
                <line x1="-8" y1="14" x2="-6" y2="24" stroke="#37474F" strokeWidth="1.6" />
                <line x1="8" y1="14" x2="6" y2="24" stroke="#37474F" strokeWidth="1.6" />
                <rect x="-7" y="24" width="14" height="9" rx="2" fill="#8B5A2B" />
              </g>
            </g>
          ))}
        </g>
      )}
      {t.id === "mara" && (
        <g>
          {/* flat-top acacias scattered across the savanna */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={i} opacity="0.92">
              <line x1={d.x} y1={horizon} x2={d.x} y2={horizon - d.h * 0.55} stroke={t.farDark} strokeWidth={6 * S} strokeLinecap="round" />
              <line x1={d.x} y1={horizon - d.h * 0.4} x2={d.x - d.w * 0.3} y2={horizon - d.h * 0.55} stroke={t.farDark} strokeWidth={4 * S} strokeLinecap="round" />
              <line x1={d.x} y1={horizon - d.h * 0.4} x2={d.x + d.w * 0.3} y2={horizon - d.h * 0.55} stroke={t.farDark} strokeWidth={4 * S} strokeLinecap="round" />
              <ellipse cx={d.x} cy={horizon - d.h * 0.62} rx={d.w * 0.55} ry={d.h * 0.14} fill={i % 2 ? t.far : t.farDark} />
              <ellipse cx={d.x - d.w * 0.15} cy={horizon - d.h * 0.66} rx={d.w * 0.3} ry={d.h * 0.08} fill="#FFFFFF" opacity="0.14" />
            </g>
          ))}
          {/* distant herds: tiny silhouettes on the plain */}
          {[
            { x: 0.12, kind: 0 }, { x: 0.2, kind: 2 }, { x: 0.47, kind: 1 },
            { x: 0.62, kind: 2 }, { x: 0.7, kind: 0 }, { x: 0.86, kind: 1 },
            { x: 0.93, kind: 2 },
          ].map((h, i) => (
            <g key={i} transform={`translate(${h.x * WORLD_W} ${horizon - 2 * S}) scale(${S})`} fill={t.farDark} opacity="0.65">
              {h.kind === 0 && (
                <g>
                  {/* giraffe: long neck + body + legs */}
                  <ellipse cx="0" cy="-14" rx="14" ry="8" />
                  <path d="M-8 -18 L-14 -38 L-9 -38 L-2 -20 Z" />
                  <circle cx="-13" cy="-40" r="4" />
                  <path d="M-8 -8 L-9 0 M2 -8 L2 0 M8 -8 L9 0" stroke={t.farDark} strokeWidth="2.4" strokeLinecap="round" />
                </g>
              )}
              {h.kind === 1 && (
                <g>
                  {/* elephant: big body + trunk + ears */}
                  <ellipse cx="0" cy="-12" rx="16" ry="10" />
                  <circle cx="-14" cy="-16" r="6" />
                  <path d="M-18 -12 Q-20 -2 -16 2" fill="none" stroke={t.farDark} strokeWidth="3.4" strokeLinecap="round" />
                  <ellipse cx="-11" cy="-15" rx="4" ry="6" />
                  <path d="M-10 -4 L-10 0 M8 -4 L8 0" stroke={t.farDark} strokeWidth="3" strokeLinecap="round" />
                </g>
              )}
              {h.kind === 2 && (
                <g>
                  {/* antelope: small body + horns + legs */}
                  <ellipse cx="0" cy="-10" rx="11" ry="6" />
                  <circle cx="10" cy="-15" r="3.6" />
                  <path d="M9 -18 L7 -26 M12 -18 L13 -26" stroke={t.farDark} strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M-7 -5 L-8 0 M5 -5 L6 0" stroke={t.farDark} strokeWidth="2" strokeLinecap="round" />
                </g>
              )}
            </g>
          ))}
        </g>
      )}
      {t.id === "iguazu" && (
        <g>
          {/* rainforest canopy crowning the falls */}
          {bg.distant.map((d, i) => (
            <g key={i}>
              <ellipse cx={d.x} cy={horizon - d.h * 0.72} rx={d.w * 0.55} ry={d.h * 0.4} fill={i % 2 ? t.far : t.farDark} opacity="0.95" />
              <ellipse cx={d.x + d.w * 0.3} cy={horizon - d.h * 0.55} rx={d.w * 0.32} ry={d.h * 0.3} fill={t.farDark} opacity="0.9" />
              <ellipse cx={d.x - d.w * 0.12} cy={horizon - d.h * 0.9} rx={d.w * 0.16} ry={d.h * 0.12} fill="#FFFFFF" opacity="0.16" />
            </g>
          ))}
          {/* the waterfall band: white curtains pouring over the rim */}
          <rect y={horizon - 52 * S} width={WORLD_W} height={52 * S} fill={t.waterDark} opacity="0.85" />
          {Array.from({ length: 16 }, (_, i) => {
            const x = (i + 0.5) * (WORLD_W / 16) + (((i * 41) % 13) - 6) * S;
            const w = (58 + ((i * 29) % 4) * 22) * S;
            return (
              <g key={i}>
                <path
                  d={`M${x - w / 2} ${horizon - 52 * S} L${x + w / 2} ${horizon - 52 * S} L${x + w / 2 - 4 * S} ${horizon} L${x - w / 2 + 4 * S} ${horizon} Z`}
                  fill="#FFFFFF"
                  opacity={0.75 + ((i * 17) % 3) * 0.08}
                />
                <line
                  x1={x}
                  y1={horizon - 48 * S}
                  x2={x}
                  y2={horizon - 4 * S}
                  stroke="#B8DCE8"
                  strokeWidth={1.6 * S}
                  opacity="0.6"
                />
              </g>
            );
          })}
          {/* mist rising off the falls, softly pulsing */}
          <g className="otto-amb-pulse-soft" style={animStyle(4.2, -1.2)}>
            {bg.distant.filter((_, i) => i % 3 === 0).map((d, i) => (
              <ellipse key={i} cx={d.x} cy={horizon - 8 * S} rx={d.w * 0.6} ry={14 * S} fill="#FFFFFF" opacity="0.5" />
            ))}
          </g>
          {/* faint rainbow over the falls */}
          <g fill="none" strokeLinecap="round" opacity="0.4">
            <path d={`M${0.3 * WORLD_W} ${horizon} A${0.2 * WORLD_W} ${150 * S} 0 0 1 ${0.7 * WORLD_W} ${horizon}`} stroke="#E8722A" strokeWidth={7 * S} />
            <path d={`M${0.32 * WORLD_W} ${horizon} A${0.18 * WORLD_W} ${132 * S} 0 0 1 ${0.68 * WORLD_W} ${horizon}`} stroke="#E8B93C" strokeWidth={6 * S} />
            <path d={`M${0.34 * WORLD_W} ${horizon} A${0.16 * WORLD_W} ${114 * S} 0 0 1 ${0.66 * WORLD_W} ${horizon}`} stroke="#3E9B4F" strokeWidth={5 * S} />
          </g>
        </g>
      )}

      {t.id === "bluelagoon" && (
        <g>
          {/* black volcanic rock ridge along the horizon */}
          <polygon
            points={`0,${horizon} 0,${horizon - 60 * S} ${0.1 * WORLD_W},${horizon - 110 * S} ${0.2 * WORLD_W},${horizon - 70 * S} ${0.32 * WORLD_W},${horizon - 130 * S} ${0.44 * WORLD_W},${horizon - 80 * S} ${0.55 * WORLD_W},${horizon - 120 * S} ${0.66 * WORLD_W},${horizon - 75 * S} ${0.78 * WORLD_W},${horizon - 125 * S} ${0.88 * WORLD_W},${horizon - 85 * S} ${WORLD_W},${horizon - 110 * S} ${WORLD_W},${horizon}`}
            fill={t.farDark}
            opacity="0.85"
          />
          {/* lit ridge crest on the sun side (top-left) */}
          <polygon
            points={`0,${horizon - 60 * S} ${0.1 * WORLD_W},${horizon - 110 * S} ${0.2 * WORLD_W},${horizon - 70 * S} ${0.32 * WORLD_W},${horizon - 130 * S} ${0.32 * WORLD_W},${horizon - 118 * S} ${0.2 * WORLD_W},${horizon - 62 * S} ${0.1 * WORLD_W},${horizon - 98 * S} 0,${horizon - 52 * S}`}
            fill={t.far}
            opacity="0.7"
          />
          {/* jagged rock stacks */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <polygon
              key={i}
              points={`${d.x - d.w * 0.4},${horizon} ${d.x - d.w * 0.28},${horizon - d.h * 0.9} ${d.x - d.w * 0.08},${horizon - d.h * 0.55} ${d.x + d.w * 0.06},${horizon - d.h * 1.05} ${d.x + d.w * 0.3},${horizon - d.h * 0.5} ${d.x + d.w * 0.4},${horizon}`}
              fill={i % 2 ? t.far : t.farDark}
              opacity="0.9"
            />
          ))}
          {/* a waterfall spilling off the tallest ridge peak */}
          <g className="otto-amb-pulse-soft" style={animStyle(4.2, -1.1)}>
            <path d={`M${0.32 * WORLD_W} ${horizon - 128 * S} L${0.32 * WORLD_W + 14 * S} ${horizon - 128 * S} L${0.32 * WORLD_W + 10 * S} ${horizon} L${0.32 * WORLD_W - 4 * S} ${horizon} Z`} fill="#FFFFFF" opacity="0.9" />
            <path d={`M${0.32 * WORLD_W + 3 * S} ${horizon - 124 * S} L${0.32 * WORLD_W + 2 * S} ${horizon - 6 * S}`} stroke="#BFE0EE" strokeWidth={1.4 * S} opacity="0.8" />
          </g>
          {/* mist drifting over the lagoon — soft white puffs */}
          <g className="otto-amb-pulse-soft" style={animStyle(5.1, -2.3)}>
            <ellipse cx={0.22 * WORLD_W} cy={horizon - 18 * S} rx={0.14 * WORLD_W} ry={16 * S} fill="#FFFFFF" opacity="0.3" />
            <ellipse cx={0.5 * WORLD_W} cy={horizon - 12 * S} rx={0.11 * WORLD_W} ry={12 * S} fill="#FFFFFF" opacity="0.25" />
            <ellipse cx={0.78 * WORLD_W} cy={horizon - 20 * S} rx={0.13 * WORLD_W} ry={15 * S} fill="#FFFFFF" opacity="0.28" />
          </g>
        </g>
      )}
      {t.id === "geiranger" && (
        <g>
          {/* steep fjord cliffs on both sides */}
          <polygon points={`0,${horizon} 0,${horizon - 150 * S} ${0.16 * WORLD_W},${horizon - 210 * S} ${0.3 * WORLD_W},${horizon - 90 * S} ${0.34 * WORLD_W},${horizon}`} fill={t.farDark} opacity="0.9" />
          <polygon points={`${WORLD_W},${horizon} ${WORLD_W},${horizon - 160 * S} ${0.84 * WORLD_W},${horizon - 220 * S} ${0.7 * WORLD_W},${horizon - 100 * S} ${0.66 * WORLD_W},${horizon}`} fill={t.farDark} opacity="0.9" />
          {/* lit cliff face on the sun side (top-left) */}
          <polygon points={`0,${horizon - 150 * S} ${0.16 * WORLD_W},${horizon - 210 * S} ${0.2 * WORLD_W},${horizon - 170 * S} ${0.06 * WORLD_W},${horizon - 130 * S}`} fill={t.far} opacity="0.75" />
          {/* green fjord water strip */}
          <rect y={horizon - 46 * S} width={WORLD_W} height={46 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 46 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.22" />
          {/* waterfalls down the cliffs */}
          <g className="otto-amb-pulse-soft" style={animStyle(4.5, -0.8)}>
            <path d={`M${0.13 * WORLD_W} ${horizon - 168 * S} L${0.13 * WORLD_W + 10 * S} ${horizon - 168 * S} L${0.13 * WORLD_W + 8 * S} ${horizon - 44 * S} L${0.13 * WORLD_W - 2 * S} ${horizon - 44 * S} Z`} fill="#FFFFFF" opacity="0.9" />
            <path d={`M${0.87 * WORLD_W} ${horizon - 176 * S} L${0.87 * WORLD_W + 9 * S} ${horizon - 176 * S} L${0.87 * WORLD_W + 7 * S} ${horizon - 44 * S} L${0.87 * WORLD_W - 2 * S} ${horizon - 44 * S} Z`} fill="#FFFFFF" opacity="0.85" />
          </g>
          {/* wave sparkles on the fjord */}
          {bg.distant.map((d, i) => (
            <path key={i} d={`M${d.x} ${horizon - 34 * S + (i % 2) * 12 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`} fill="none" stroke="#FFFFFF" strokeWidth={2 * S} strokeLinecap="round" opacity="0.3" className="otto-amb-pulse" style={animStyle(3.4 + (i % 4) * 0.7, -(i * 0.9))} />
          ))}
          {/* a little red-roofed farmhouse on the far shore */}
          <g transform={`translate(${0.5 * WORLD_W} ${horizon - 46 * S}) scale(${S})`}>
            <rect x="-22" y="-30" width="44" height="30" fill="#F2EDE0" />
            <path d="M-26 -30 L0 -48 L26 -30 Z" fill="#A84A3A" />
            <rect x="-4" y="-14" width="8" height="14" rx="1" fill="#8B5A2B" />
            <rect x="-17" y="-22" width="8" height="8" fill="#FFE082" />
            <rect x="9" y="-22" width="8" height="8" fill="#FFE082" />
          </g>
        </g>
      )}
      {t.id === "lapland" && (
        <g>
          {/* frozen lake strip at the horizon */}
          <rect y={horizon - 30 * S} width={WORLD_W} height={30 * S} fill={t.water} opacity="0.55" />
          <rect y={horizon - 30 * S} width={WORLD_W} height={4 * S} fill="#FFFFFF" opacity="0.4" />
          {/* snowy pine forest — back row, paler */}
          {bg.distant.map((d, i) => (
            <g key={i} opacity={i % 2 ? 0.75 : 0.95}>
              <polygon points={`${d.x - d.w * 0.3},${horizon - 28 * S} ${d.x},${horizon - 28 * S - d.h * 1.1} ${d.x + d.w * 0.3},${horizon - 28 * S}`} fill={i % 2 ? t.far : t.farDark} />
              {/* snow cap on the pine */}
              <polygon points={`${d.x - d.w * 0.12},${horizon - 28 * S - d.h * 0.72} ${d.x},${horizon - 28 * S - d.h * 1.1} ${d.x + d.w * 0.12},${horizon - 28 * S - d.h * 0.72}`} fill="#FFFFFF" opacity="0.9" />
              <polygon points={`${d.x - d.w * 0.22},${horizon - 28 * S - d.h * 0.4} ${d.x - d.w * 0.08},${horizon - 28 * S - d.h * 0.62} ${d.x + d.w * 0.06},${horizon - 28 * S - d.h * 0.4}`} fill="#FFFFFF" opacity="0.55" />
            </g>
          ))}
          {/* near row of bigger snow pines */}
          {bg.distant.filter((_, i) => i % 3 === 0).map((d, i) => (
            <g key={`n${i}`}>
              <polygon points={`${d.x + 70 * S - d.w * 0.36},${horizon} ${d.x + 70 * S},${horizon - d.h * 1.35} ${d.x + 70 * S + d.w * 0.36},${horizon}`} fill={t.farDark} />
              <polygon points={`${d.x + 70 * S - d.w * 0.14},${horizon - d.h * 0.88} ${d.x + 70 * S},${horizon - d.h * 1.35} ${d.x + 70 * S + d.w * 0.14},${horizon - d.h * 0.88}`} fill="#FFFFFF" opacity="0.95" />
              <polygon points={`${d.x + 70 * S - d.w * 0.26},${horizon - d.h * 0.5} ${d.x + 70 * S - d.w * 0.1},${horizon - d.h * 0.74} ${d.x + 70 * S + d.w * 0.08},${horizon - d.h * 0.5}`} fill="#FFFFFF" opacity="0.6" />
              {/* sunlit snow edge on the sun side */}
              <polygon points={`${d.x + 70 * S - d.w * 0.36},${horizon} ${d.x + 70 * S - d.w * 0.2},${horizon - d.h * 0.75} ${d.x + 70 * S - d.w * 0.28},${horizon - d.h * 0.5}`} fill="#FFFFFF" opacity="0.35" />
            </g>
          ))}
        </g>
      )}
      {t.id === "nyhavn" && (
        <g>
          {/* canal strip at the horizon */}
          <rect y={horizon - 48 * S} width={WORLD_W} height={48 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 48 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.22" />
          {/* colourful gabled harbour houses along the canal */}
          {bg.distant.map((d, i) => {
            const cols = ["#E8B93C", "#D64541", "#3E7FB4", "#E87AA0", "#4B9660", "#E8722A"];
            const c = cols[i % cols.length];
            const y = horizon - 48 * S - d.h;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={c} />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.18" />
                {/* steep gable roof */}
                <path d={`M${d.x - 3 * S} ${y} L${d.x + d.w / 2} ${y - 22 * S} L${d.x + d.w + 3 * S} ${y} Z`} fill={t.farDark} opacity="0.9" />
                {/* white-framed windows, one warm-lit */}
                <rect x={d.x + d.w * 0.18} y={y + 12 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.85" />
                <rect x={d.x + d.w * 0.55} y={y + 12 * S} width={12 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity="0.7" />
                <rect x={d.x + d.w * 0.18} y={y + d.h * 0.55} width={12 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.85" />
                <rect x={d.x + d.w * 0.55} y={y + d.h * 0.55} width={12 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity="0.85" />
                {/* door at street level */}
                <rect x={d.x + d.w * 0.38} y={horizon - 48 * S - 26 * S} width={16 * S} height={26 * S} rx={2 * S} fill={t.farDark} opacity="0.85" />
              </g>
            );
          })}
          {/* moored boats bobbing on the canal */}
          {bg.boats.map((b, i) => (
            <g key={i} className="otto-amb-bob-world" style={animStyle(4.5 + (i % 3) * 0.9, -(i * 1.3))}>
              <g transform={`translate(${b.x} ${horizon - 24 * S}) scale(${b.flip ? -b.s : b.s})`}>
                <path d="M-26 0 L26 0 L18 12 L-18 12 Z" fill={t.farDark} />
                <line x1="0" y1="0" x2="0" y2="-30" stroke={t.farDark} strokeWidth="3" />
                <path d="M0 -28 L0 -2 L18 -2 Z" fill="#FFFFFF" opacity="0.95" />
                <path d="M-2 -24 L-2 -2 L-15 -2 Z" fill="#DCE9F2" opacity="0.9" />
              </g>
            </g>
          ))}
          {/* sparkles on the canal */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <path key={`s${i}`} d={`M${d.x} ${horizon - 30 * S} q${8 * S} ${-3 * S} ${16 * S} 0 t${16 * S} 0`} fill="none" stroke="#FFFFFF" strokeWidth={1.8 * S} strokeLinecap="round" opacity="0.3" className="otto-amb-pulse" style={animStyle(3.2 + (i % 3) * 0.7, -(i * 1.1))} />
          ))}
        </g>
      )}
      {t.id === "hallstatt" && (
        <g>
          {/* lake strip at the horizon */}
          <rect y={horizon - 52 * S} width={WORLD_W} height={52 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 52 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.22" />
          {/* mountains behind the village, snow-capped */}
          <polygon points={`0,${horizon - 52 * S} ${0.12 * WORLD_W},${horizon - 200 * S} ${0.26 * WORLD_W},${horizon - 52 * S}`} fill={t.farDark} opacity="0.8" />
          <polygon points={`${0.2 * WORLD_W},${horizon - 52 * S} ${0.38 * WORLD_W},${horizon - 240 * S} ${0.56 * WORLD_W},${horizon - 52 * S}`} fill={t.far} opacity="0.85" />
          <polygon points={`${0.52 * WORLD_W},${horizon - 52 * S} ${0.68 * WORLD_W},${horizon - 210 * S} ${0.84 * WORLD_W},${horizon - 52 * S}`} fill={t.farDark} opacity="0.8" />
          <polygon points={`${0.78 * WORLD_W},${horizon - 52 * S} ${0.92 * WORLD_W},${horizon - 180 * S} ${WORLD_W},${horizon - 52 * S}`} fill={t.far} opacity="0.85" />
          {/* snow caps */}
          <polygon points={`${0.12 * WORLD_W},${horizon - 200 * S} ${0.09 * WORLD_W},${horizon - 168 * S} ${0.12 * WORLD_W},${horizon - 178 * S} ${0.15 * WORLD_W},${horizon - 168 * S}`} fill="#FFFFFF" opacity="0.85" />
          <polygon points={`${0.38 * WORLD_W},${horizon - 240 * S} ${0.345 * WORLD_W},${horizon - 202 * S} ${0.38 * WORLD_W},${horizon - 214 * S} ${0.415 * WORLD_W},${horizon - 202 * S}`} fill="#FFFFFF" opacity="0.85" />
          <polygon points={`${0.68 * WORLD_W},${horizon - 210 * S} ${0.65 * WORLD_W},${horizon - 178 * S} ${0.68 * WORLD_W},${horizon - 188 * S} ${0.71 * WORLD_W},${horizon - 178 * S}`} fill="#FFFFFF" opacity="0.85" />
          {/* lakeside village: small white houses with dark roofs */}
          {bg.distant.map((d, i) => {
            const y = horizon - 52 * S - d.h * 0.8;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w * 0.8} height={d.h * 0.8} fill={t.wall} opacity="0.95" />
                <rect x={d.x} y={y} width={4 * S} height={d.h * 0.8} fill="#FFFFFF" opacity="0.3" />
                <path d={`M${d.x - 3 * S} ${y} L${d.x + d.w * 0.4} ${y - 16 * S} L${d.x + d.w * 0.8 + 3 * S} ${y} Z`} fill={t.roof} opacity="0.9" />
                <rect x={d.x + d.w * 0.14} y={y + 10 * S} width={10 * S} height={12 * S} rx={1 * S} fill="#FFE082" opacity="0.7" />
                <rect x={d.x + d.w * 0.5} y={y + 10 * S} width={10 * S} height={12 * S} rx={1 * S} fill="#FFFFFF" opacity="0.8" />
              </g>
            );
          })}
          {/* church spire rising above the village, centre-left */}
          <g transform={`translate(${0.3 * WORLD_W} ${horizon - 52 * S}) scale(${S})`}>
            <rect x="-10" y="-72" width="20" height="72" fill={t.wall} />
            <path d="M-12 -72 L0 -108 L12 -72 Z" fill="#37474F" />
            <circle cx="0" cy="-108" r="2.5" fill="#E8B93C" />
            <circle cx="0" cy="-58" r="6" fill="#FFFFFF" opacity="0.9" />
            <path d="M0 -58 L0 -62 M0 -58 L3 -56" stroke="#37474F" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          {/* sparkles on the lake */}
          {bg.distant.filter((_, i) => i % 2 === 1).map((d, i) => (
            <path key={`s${i}`} d={`M${d.x} ${horizon - 34 * S} q${9 * S} ${-3 * S} ${18 * S} 0 t${18 * S} 0`} fill="none" stroke="#FFFFFF" strokeWidth={1.8 * S} strokeLinecap="round" opacity="0.3" className="otto-amb-pulse" style={animStyle(3.4 + (i % 3) * 0.7, -(i * 1.1))} />
          ))}
        </g>
      )}

      {t.id === "dubrovnik" && (
        <g>
          {/* distant island in the Adriatic */}
          <ellipse cx={0.1 * WORLD_W} cy={horizon - 34 * S} rx={0.16 * WORLD_W} ry={40 * S} fill={t.farDark} opacity="0.5" />
          {/* Adriatic sea band */}
          <rect y={horizon - 62 * S} width={WORLD_W} height={62 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 62 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          {/* golden sun-path shimmer on the water (sun is top-left) */}
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 30 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.18" />
          {/* wave sparkles, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 48 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* terracotta rooftops of the old town, rising from the sea */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* terracotta roof */}
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 22 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={t.accent}
                  opacity="0.9"
                />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 22 * S}`}
                  stroke="#FFFFFF"
                  strokeWidth={2 * S}
                  strokeLinecap="round"
                  opacity="0.25"
                />
                {/* small windows */}
                <rect x={d.x + 14 * S} y={y + 16 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.5} />
                <rect x={d.x + d.w - 26 * S} y={y + 16 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFFFFF" opacity={0.4} />
              </g>
            );
          })}
          {/* the great city wall along the waterline, crenellated */}
          <rect x={0} y={horizon - 18 * S} width={WORLD_W} height={18 * S} fill={t.farDark} />
          <rect x={0} y={horizon - 18 * S} width={WORLD_W} height={4 * S} fill="#FFFFFF" opacity="0.12" />
          {Array.from({ length: 40 }, (_, i) => (
            <rect key={i} x={i * (WORLD_W / 40) + 6 * S} y={horizon - 26 * S} width={14 * S} height={8 * S} fill={t.farDark} />
          ))}
          {/* round tower guarding the harbour mouth */}
          <g transform={`translate(${0.88 * WORLD_W} ${horizon}) scale(${S})`}>
            <rect x="-26" y="-130" width="52" height="130" rx="6" fill={t.farDark} />
            <rect x="-26" y="-130" width="8" height="130" rx="4" fill="#FFFFFF" opacity="0.14" />
            <rect x="16" y="-130" width="10" height="130" rx="5" fill="#0B2233" opacity="0.18" />
            <rect x="-30" y="-138" width="60" height="10" rx="3" fill={t.farDark} />
            <path d="M-18 -108 L-18 -92 L-10 -92 L-10 -108 Z M10 -108 L10 -92 L18 -92 L18 -108 Z" fill="#0B2233" opacity="0.3" />
            <line x1="0" y1="-138" x2="0" y2="-156" stroke={t.farDark} strokeWidth="2" />
            <g className="otto-amb-flag">
              <path d="M0 -156 L20 -151 L0 -146 Z" fill={t.accent} />
            </g>
          </g>
        </g>
      )}
      {t.id === "banaue" && (
        <g>
          {/* terraced mountain: stacked curved bands in alternating greens */}
          {[0, 1, 2, 3].map((i) => {
            const base = horizon - i * 34 * S;
            const lift = (34 + i * 10) * S;
            return (
              <g key={i}>
                <path
                  d={`M-20 ${base} Q${WORLD_W * 0.3} ${base - lift} ${WORLD_W * 0.55} ${base - lift * 0.4} T${WORLD_W + 20} ${base} L${WORLD_W + 20} ${horizon} L-20 ${horizon} Z`}
                  fill={i % 2 === 0 ? t.far : t.farDark}
                  opacity={0.85 - i * 0.08}
                />
                {/* darker retaining edge along the band's upper lip */}
                <path
                  d={`M-20 ${base} Q${WORLD_W * 0.3} ${base - lift} ${WORLD_W * 0.55} ${base - lift * 0.4} T${WORLD_W + 20} ${base}`}
                  fill="none"
                  stroke={t.farDark}
                  strokeWidth={3 * S}
                  opacity="0.5"
                />
                {/* golden rice sheen on the sunlit side */}
                <path
                  d={`M${0.08 * WORLD_W} ${base - lift * 0.5} Q${0.22 * WORLD_W} ${base - lift * 0.72} ${0.36 * WORLD_W} ${base - lift * 0.45}`}
                  fill="none"
                  stroke={t.accent}
                  strokeWidth={3 * S}
                  strokeLinecap="round"
                  opacity="0.35"
                />
              </g>
            );
          })}
          {/* little huts perched on the terraces */}
          {[
            { x: 0.24 * WORLD_W, y: horizon - 96 * S },
            { x: 0.72 * WORLD_W, y: horizon - 130 * S },
          ].map((h, i) => (
            <g key={i} transform={`translate(${h.x} ${h.y}) scale(${S})`}>
              <rect x="-16" y="-22" width="32" height="22" fill={t.farDark} />
              <rect x="-16" y="-22" width="4" height="22" fill="#FFFFFF" opacity="0.14" />
              <path d="M-22 -22 L0 -44 L22 -22 Z" fill={t.roof} opacity="0.95" />
              <path d="M-22 -22 L0 -44" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.25" />
              <rect x="-4" y="-12" width="8" height="12" fill="#0B2233" opacity="0.35" />
            </g>
          ))}
        </g>
      )}
      {t.id === "petronas" && (
        <g>
          {/* Kuala Lumpur skyline */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                {/* lit left edge (sun is top-left) */}
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                {/* flat roofline with a small antenna on some towers */}
                <rect x={d.x - 2 * S} y={y - 6 * S} width={d.w + 4 * S} height={6 * S} fill={t.farDark} />
                {i % 3 === 0 && (
                  <line x1={d.x + d.w / 2} y1={y - 6 * S} x2={d.x + d.w / 2} y2={y - 22 * S} stroke={t.farDark} strokeWidth={2 * S} />
                )}
                {/* lit windows */}
                <rect x={d.x + 12 * S} y={y + 14 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.45} />
                <rect x={d.x + d.w - 24 * S} y={y + 14 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFFFFF" opacity={0.35} />
                <rect x={d.x + 12 * S} y={y + 38 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFFFFF" opacity={0.3} />
                <rect x={d.x + d.w - 24 * S} y={y + 38 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.4} />
              </g>
            );
          })}
          {/* the twin towers, silver in the haze, with the skybridge */}
          {[0.44, 0.56].map((fx, i) => (
            <g key={i} transform={`translate(${fx * WORLD_W} ${horizon}) scale(${S})`}>
              <rect x="-34" y="-290" width="68" height="290" fill="#C9D6DF" />
              {/* stepped crown */}
              <rect x="-26" y="-310" width="52" height="20" fill="#DCE6EC" />
              <rect x="-16" y="-326" width="32" height="16" fill="#DCE6EC" />
              <path d="M0 -326 L-5 -352 L5 -352 Z" fill="#9AA5AD" />
              {/* lit left edge + shaded right side */}
              <rect x="-34" y="-290" width="7" height="290" fill="#FFFFFF" opacity="0.45" />
              <rect x="22" y="-290" width="12" height="290" fill={t.farDark} opacity="0.4" />
              {/* vertical ribs */}
              <g stroke="#9AA5AD" strokeWidth="1.4" opacity="0.7">
                <line x1="-16" y1="-286" x2="-16" y2="-6" />
                <line x1="0" y1="-286" x2="0" y2="-6" />
                <line x1="16" y1="-286" x2="16" y2="-6" />
              </g>
              {/* window dots */}
              <g fill="#7FB0C6" opacity="0.7">
                <rect x="-26" y="-260" width="8" height="8" />
                <rect x="-4" y="-260" width="8" height="8" />
                <rect x="18" y="-260" width="8" height="8" />
                <rect x="-26" y="-200" width="8" height="8" />
                <rect x="-4" y="-200" width="8" height="8" />
                <rect x="18" y="-200" width="8" height="8" />
                <rect x="-26" y="-140" width="8" height="8" />
                <rect x="-4" y="-140" width="8" height="8" />
                <rect x="18" y="-140" width="8" height="8" />
              </g>
            </g>
          ))}
          {/* skybridge between the towers */}
          <rect x={0.44 * WORLD_W + 34 * S} y={horizon - 150 * S} width={0.12 * WORLD_W - 68 * S} height={16 * S} fill="#DCE6EC" />
          <rect x={0.44 * WORLD_W + 34 * S} y={horizon - 150 * S} width={0.12 * WORLD_W - 68 * S} height={4 * S} fill="#FFFFFF" opacity="0.5" />
          <path d={`M${0.44 * WORLD_W + 34 * S} ${horizon - 134 * S} L${WORLD_W / 2} ${horizon - 120 * S} L${0.56 * WORLD_W - 34 * S} ${horizon - 134 * S}`} fill="none" stroke="#9AA5AD" strokeWidth={2 * S} />
          {/* tropical garden row at the base of the towers */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => (
            <g key={`g${i}`}>
              <circle cx={d.x + 60 * S} cy={horizon - 12 * S} r={d.w * 0.24} fill={t.farDark} opacity="0.85" />
              <circle cx={d.x + 60 * S - d.w * 0.14} cy={horizon - 6 * S} r={d.w * 0.16} fill={t.far} opacity="0.9" />
            </g>
          ))}
        </g>
      )}
      {t.id === "marinabay" && (
        <g>
          {/* Marina Bay water band */}
          <rect y={horizon - 62 * S} width={WORLD_W} height={62 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 62 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          {/* golden sun-path shimmer on the bay (sun is top-left) */}
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 30 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.18" />
          {/* wave sparkles, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 48 * S + (i % 3) * 14 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* city skyline at the edges of the bay */}
          {bg.distant.filter((_, i) => i % 3 === 0).map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                <rect x={d.x - 2 * S} y={y - 6 * S} width={d.w + 4 * S} height={6 * S} fill={t.farDark} />
                <rect x={d.x + 12 * S} y={y + 14 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFE082" opacity={0.45} />
                <rect x={d.x + d.w - 24 * S} y={y + 14 * S} width={12 * S} height={14 * S} rx={1 * S} fill="#FFFFFF" opacity={0.35} />
              </g>
            );
          })}
          {/* supertree silhouettes in the gardens, left of the bay */}
          {[0.12, 0.2, 0.27].map((fx, i) => (
            <g key={i} transform={`translate(${fx * WORLD_W} ${horizon}) scale(${S})`}>
              <rect x="-5" y={-120 - i * 14} width="10" height={120 + i * 14} fill={t.farDark} />
              <ellipse cx="0" cy={-124 - i * 14} rx="42" ry="12" fill={t.farDark} />
              <ellipse cx="0" cy={-127 - i * 14} rx="34" ry="9" fill={t.far} opacity="0.9" />
            </g>
          ))}
          {/* Marina Bay Sands: three towers under the boat roof */}
          <g transform={`translate(${0.66 * WORLD_W} ${horizon}) scale(${S})`}>
            <ellipse cx="6" cy="1" rx="200" ry="7" fill="#0B2233" opacity="0.12" />
            {[-120, -40, 40].map((tx, i) => (
              <g key={i}>
                <rect x={tx} y="-220" width="68" height="220" fill={t.far} />
                <rect x={tx} y="-220" width="8" height="220" fill="#FFFFFF" opacity="0.16" />
                <rect x={tx + 58} y="-220" width="10" height="220" fill={t.farDark} opacity="0.55" />
                <g fill="#FFE082" opacity="0.5">
                  <rect x={tx + 14} y="-180" width="10" height="12" />
                  <rect x={tx + 44} y="-180" width="10" height="12" />
                  <rect x={tx + 14} y="-120" width="10" height="12" />
                  <rect x={tx + 44} y="-120" width="10" height="12" />
                  <rect x={tx + 14} y="-60" width="10" height="12" />
                  <rect x={tx + 44} y="-60" width="10" height="12" />
                </g>
              </g>
            ))}
            {/* the boat roof spanning all three towers, bow to the right */}
            <path d="M-160 -250 L200 -262 L186 -228 Q10 -216 -148 -228 Z" fill="#E8EEF2" />
            <path d="M-160 -250 L200 -262 L186 -228 Q10 -216 -148 -228 Z" fill="none" stroke={t.farDark} strokeWidth="2" opacity="0.6" />
            <path d="M-148 -228 Q10 -216 186 -228" fill="none" stroke={t.farDark} strokeWidth="3" opacity="0.5" />
            <path d="M-140 -246 L170 -256" stroke={t.farDark} strokeWidth="1.5" opacity="0.4" />
            <path d="M-100 -242 Q0 -240 120 -248" fill="none" stroke={t.water} strokeWidth="3" opacity="0.7" />
          </g>
        </g>
      )}
      {t.id === "everest" && (
        <g>
          {/* the great snow peaks — Everest tallest, at the centre */}
          {[
            { cx: 0.2 * WORLD_W, h: 200 * S, w: 0.3 * WORLD_W },
            { cx: 0.5 * WORLD_W, h: 260 * S, w: 0.36 * WORLD_W },
            { cx: 0.8 * WORLD_W, h: 220 * S, w: 0.32 * WORLD_W },
          ].map((p, i) => (
            <g key={i}>
              {/* rock mass, shaded on the right (light from top-left) */}
              <path
                d={`M${p.cx - p.w / 2} ${horizon} L${p.cx} ${horizon - p.h} L${p.cx + p.w / 2} ${horizon} Z`}
                fill={i === 1 ? t.farDark : t.far}
              />
              <path
                d={`M${p.cx} ${horizon - p.h} L${p.cx + p.w / 2} ${horizon} L${p.cx + p.w * 0.1} ${horizon} Z`}
                fill="#0B2233"
                opacity="0.22"
              />
              <path
                d={`M${p.cx - p.w / 2} ${horizon} L${p.cx} ${horizon - p.h} L${p.cx - p.w * 0.12} ${horizon - p.h * 0.55} Z`}
                fill="#FFFFFF"
                opacity="0.14"
              />
              {/* jagged snow cap */}
              <path
                d={`M${p.cx - p.w * 0.16} ${horizon - p.h * 0.68} L${p.cx - p.w * 0.07} ${horizon - p.h * 0.8} L${p.cx} ${horizon - p.h} L${p.cx + p.w * 0.07} ${horizon - p.h * 0.8} L${p.cx + p.w * 0.16} ${horizon - p.h * 0.68} L${p.cx + p.w * 0.1} ${horizon - p.h * 0.58} L${p.cx + p.w * 0.03} ${horizon - p.h * 0.66} L${p.cx - p.w * 0.03} ${horizon - p.h * 0.6} L${p.cx - p.w * 0.1} ${horizon - p.h * 0.66} Z`}
                fill="#FFFFFF"
                opacity="0.95"
              />
              {/* snow streaks running down the face */}
              <path
                d={`M${p.cx - p.w * 0.06} ${horizon - p.h * 0.6} L${p.cx - p.w * 0.1} ${horizon - p.h * 0.3} M${p.cx + p.w * 0.05} ${horizon - p.h * 0.62} L${p.cx + p.w * 0.1} ${horizon - p.h * 0.35}`}
                stroke="#FFFFFF"
                strokeWidth={3 * S}
                strokeLinecap="round"
                opacity="0.35"
              />
            </g>
          ))}
          {/* mountain village along the foot of the peaks */}
          {bg.distant.filter((_, i) => i % 2 === 0).map((d, i) => {
            const y = horizon - d.h * 0.55;
            return (
              <g key={i}>
                <rect x={d.x} y={y} width={d.w * 0.8} height={d.h * 0.55} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={4 * S} height={d.h * 0.55} fill="#FFFFFF" opacity="0.14" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w * 0.4} ${y - 16 * S} L${d.x + d.w * 0.8 + 4 * S} ${y} Z`}
                  fill={t.farDark}
                  opacity="0.9"
                />
                <rect x={d.x + 10 * S} y={y + 12 * S} width={10 * S} height={12 * S} rx={1 * S} fill="#FFE082" opacity={0.6} />
              </g>
            );
          })}
          {/* prayer flags strung across the valley, fluttering gently */}
          <path
            d={`M${0.3 * WORLD_W} ${horizon - 180 * S} Q${WORLD_W / 2} ${horizon - 130 * S} ${0.7 * WORLD_W} ${horizon - 180 * S}`}
            fill="none"
            stroke="#0B2233"
            strokeWidth={1.5 * S}
            opacity="0.4"
          />
          {Array.from({ length: 10 }, (_, i) => {
            const x = 0.33 * WORLD_W + i * ((0.34 * WORLD_W) / 9);
            const tt = (x - 0.3 * WORLD_W) / (0.4 * WORLD_W);
            const y0 = horizon - 180 * S;
            const yc = horizon - 130 * S;
            const y = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * yc + tt * tt * y0;
            const cols = ["#2E7FC2", "#F2F5F7", "#D64541", "#3E9B4F", "#E8B93C"];
            return (
              <g
                key={i}
                className="otto-amb-awning"
                style={animStyle(3.4 + (i % 5) * 0.5, -(i * 0.45))}
              >
                <path
                  d={`M${x - 7 * S} ${y} L${x + 7 * S} ${y} L${x + 7 * S} ${y + 13 * S} L${x - 7 * S} ${y + 13 * S} Z`}
                  fill={cols[i % cols.length]}
                  opacity="0.92"
                />
              </g>
            );
          })}
        </g>
      )}

      {t.id === "lisbon" && (
        <g>
          {/* hillside houses: pastel walls, terracotta roofs, blue
              tile bands — stepping up the hill toward the castle */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            const wallCols = ["#F2E3BE", "#F6D9B8", "#E8D9B8", "#FBEFC4"];
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={wallCols[i % wallCols.length]} opacity="0.92" />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.18" />
                {/* blue azulejo tile band under the roof */}
                <rect x={d.x} y={y + 10 * S} width={d.w} height={9 * S} fill="#2E6FA8" opacity="0.75" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 16 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={t.roof}
                  opacity="0.9"
                />
                <rect x={d.x + 12 * S} y={y + 30 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity={0.45} />
                <rect x={d.x + d.w - 25 * S} y={y + 30 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.55} />
                {i % 2 === 0 && (
                  <rect x={d.x + d.w * 0.68} y={y - 22 * S} width={9 * S} height={22 * S} fill={t.farDark} />
                )}
              </g>
            );
          })}
          {/* São Jorge castle silhouette on its hill, left of centre */}
          <g>
            <ellipse cx={0.2 * WORLD_W} cy={horizon - 96 * S} rx={0.2 * WORLD_W} ry={96 * S} fill={t.hillDark} opacity="0.7" />
            <rect x={0.2 * WORLD_W - 70 * S} y={horizon - 196 * S} width={140 * S} height={52 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.2 * WORLD_W - 70 * S} y={horizon - 196 * S} width={6 * S} height={52 * S} fill="#FFFFFF" opacity="0.14" />
            <g fill={t.farDark} opacity="0.9">
              <rect x={0.2 * WORLD_W - 62 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
              <rect x={0.2 * WORLD_W - 42 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
              <rect x={0.2 * WORLD_W - 22 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
              <rect x={0.2 * WORLD_W - 2 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
              <rect x={0.2 * WORLD_W + 18 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
              <rect x={0.2 * WORLD_W + 38 * S} y={horizon - 210 * S} width={10 * S} height={14 * S} />
            </g>
            <rect x={0.2 * WORLD_W - 92 * S} y={horizon - 178 * S} width={26 * S} height={60 * S} fill={t.farDark} opacity="0.9" />
            <path d={`M${0.2 * WORLD_W - 96 * S} ${horizon - 178 * S} L${0.2 * WORLD_W - 79 * S} ${horizon - 198 * S} L${0.2 * WORLD_W - 62 * S} ${horizon - 178 * S} Z`} fill={t.roof} opacity="0.9" />
            <rect x={0.2 * WORLD_W + 66 * S} y={horizon - 178 * S} width={26 * S} height={60 * S} fill={t.farDark} opacity="0.9" />
            <path d={`M${0.2 * WORLD_W + 62 * S} ${horizon - 178 * S} L${0.2 * WORLD_W + 79 * S} ${horizon - 198 * S} L${0.2 * WORLD_W + 96 * S} ${horizon - 178 * S} Z`} fill={t.roof} opacity="0.9" />
            <line x1={0.2 * WORLD_W} y1={horizon - 210 * S} x2={0.2 * WORLD_W} y2={horizon - 228 * S} stroke={t.farDark} strokeWidth={2 * S} />
            <g className="otto-amb-flag">
              <path d={`M${0.2 * WORLD_W} ${horizon - 228 * S} L${0.2 * WORLD_W + 20 * S} ${horizon - 223 * S} L${0.2 * WORLD_W} ${horizon - 218 * S} Z`} fill="#C94F3D" />
            </g>
          </g>
          {/* the Tagus: a bright band of water at the foot of the hill */}
          <rect y={horizon - 16 * S} width={WORLD_W} height={16 * S} fill="url(#otto-water-far)" opacity="0.85" />
          <ellipse cx={0.22 * WORLD_W} cy={horizon - 8 * S} rx={0.24 * WORLD_W} ry={6 * S} fill="#FFE9B0" opacity="0.25" />
          {bg.distant.slice(0, 5).map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 10 * S} q${10 * S} ${-3 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={1.6 * S}
              strokeLinecap="round"
              opacity="0.4"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
        </g>
      )}
      {t.id === "moher" && (
        <g>
          {/* the Atlantic: a wide sea band below the cliffs */}
          <rect y={horizon - 64 * S} width={WORLD_W} height={64 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 64 * S} width={WORLD_W} height={6 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.18 * WORLD_W} cy={horizon - 32 * S} rx={0.26 * WORLD_W} ry={26 * S} fill="#FFE9B0" opacity="0.15" />
          {/* whitecaps, softly pulsing */}
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 50 * S + (i % 3) * 15 * S} q${10 * S} ${-4 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* sea cliffs: tall layered rock rising out of the sea,
              grassy on top, at both ends of the bay */}
          <g>
            <polygon points={`${0.02 * WORLD_W},${horizon} ${0.02 * WORLD_W},${horizon - 210 * S} ${0.1 * WORLD_W},${horizon - 230 * S} ${0.2 * WORLD_W},${horizon - 190 * S} ${0.24 * WORLD_W},${horizon - 120 * S} ${0.22 * WORLD_W},${horizon}`} fill={t.farDark} opacity="0.92" />
            <path d={`M${0.03 * WORLD_W} ${horizon - 170 * S} L${0.2 * WORLD_W} ${horizon - 158 * S} M${0.03 * WORLD_W} ${horizon - 120 * S} L${0.22 * WORLD_W} ${horizon - 104 * S} M${0.03 * WORLD_W} ${horizon - 70 * S} L${0.22 * WORLD_W} ${horizon - 58 * S}`} stroke="#FFFFFF" strokeWidth={1.4 * S} opacity="0.16" />
            <path d={`M${0.02 * WORLD_W} ${horizon - 210 * S} L${0.1 * WORLD_W} ${horizon - 230 * S} L${0.2 * WORLD_W} ${horizon - 190 * S}`} fill="none" stroke={t.leaf} strokeWidth={5 * S} strokeLinecap="round" opacity="0.85" />
            {/* O'Brien's Tower silhouette on the tallest cliff */}
            <rect x={0.08 * WORLD_W} y={horizon - 268 * S} width={34 * S} height={44 * S} fill={t.farDark} opacity="0.95" />
            <g fill={t.farDark} opacity="0.95">
              <rect x={0.08 * WORLD_W} y={horizon - 276 * S} width={8 * S} height={8 * S} />
              <rect x={0.08 * WORLD_W + 13 * S} y={horizon - 276 * S} width={8 * S} height={8 * S} />
              <rect x={0.08 * WORLD_W + 26 * S} y={horizon - 276 * S} width={8 * S} height={8 * S} />
            </g>
            <line x1={0.08 * WORLD_W + 17 * S} y1={horizon - 276 * S} x2={0.08 * WORLD_W + 17 * S} y2={horizon - 290 * S} stroke={t.farDark} strokeWidth={2 * S} />
            <g className="otto-amb-flag">
              <path d={`M${0.08 * WORLD_W + 17 * S} ${horizon - 290 * S} L${0.08 * WORLD_W + 33 * S} ${horizon - 285 * S} L${0.08 * WORLD_W + 17 * S} ${horizon - 280 * S} Z`} fill="#3E7FB4" />
            </g>
          </g>
          <g>
            <polygon points={`${0.98 * WORLD_W},${horizon} ${0.98 * WORLD_W},${horizon - 180 * S} ${0.9 * WORLD_W},${horizon - 205 * S} ${0.8 * WORLD_W},${horizon - 165 * S} ${0.76 * WORLD_W},${horizon - 100 * S} ${0.78 * WORLD_W},${horizon}`} fill={t.farDark} opacity="0.9" />
            <path d={`M${0.97 * WORLD_W} ${horizon - 140 * S} L${0.8 * WORLD_W} ${horizon - 130 * S} M${0.97 * WORLD_W} ${horizon - 95 * S} L${0.78 * WORLD_W} ${horizon - 82 * S} M${0.97 * WORLD_W} ${horizon - 50 * S} L${0.78 * WORLD_W} ${horizon - 40 * S}`} stroke="#FFFFFF" strokeWidth={1.4 * S} opacity="0.16" />
            <path d={`M${0.98 * WORLD_W} ${horizon - 180 * S} L${0.9 * WORLD_W} ${horizon - 205 * S} L${0.8 * WORLD_W} ${horizon - 165 * S}`} fill="none" stroke={t.leaf} strokeWidth={5 * S} strokeLinecap="round" opacity="0.85" />
          </g>
          {/* a lone sea stack in the bay */}
          <g>
            <polygon points={`${0.46 * WORLD_W},${horizon - 40 * S} ${0.47 * WORLD_W},${horizon - 130 * S} ${0.5 * WORLD_W},${horizon - 138 * S} ${0.53 * WORLD_W},${horizon - 130 * S} ${0.54 * WORLD_W},${horizon - 40 * S}`} fill={t.farDark} opacity="0.9" />
            <ellipse cx={0.5 * WORLD_W} cy={horizon - 138 * S} rx={30 * S} ry={7 * S} fill={t.leaf} opacity="0.85" />
            <ellipse cx={0.5 * WORLD_W} cy={horizon - 40 * S} rx={52 * S} ry={7 * S} fill="#FFFFFF" opacity="0.3" />
          </g>
          {/* foam where the waves meet the cliffs */}
          <path d={`M${0.02 * WORLD_W} ${horizon - 6 * S} q${0.05 * WORLD_W} ${-8 * S} ${0.1 * WORLD_W} 0 t${0.1 * WORLD_W} 0`} fill="none" stroke="#FFFFFF" strokeWidth={2 * S} strokeLinecap="round" opacity="0.5" className="otto-amb-pulse-soft" style={animStyle(3.8, -1.2)} />
          <path d={`M${0.78 * WORLD_W} ${horizon - 6 * S} q${0.05 * WORLD_W} ${-8 * S} ${0.1 * WORLD_W} 0 t${0.1 * WORLD_W} 0`} fill="none" stroke="#FFFFFF" strokeWidth={2 * S} strokeLinecap="round" opacity="0.5" className="otto-amb-pulse-soft" style={animStyle(4.4, -2.6)} />
        </g>
      )}
      {t.id === "edinburgh" && (
        <g>
          {/* Arthur's Seat: a big smooth hill on the right */}
          <ellipse cx={0.86 * WORLD_W} cy={horizon - 10 * S} rx={0.24 * WORLD_W} ry={120 * S} fill={t.hill} opacity="0.8" />
          <ellipse cx={0.82 * WORLD_W} cy={horizon - 84 * S} rx={0.12 * WORLD_W} ry={40 * S} fill={t.groundLight} opacity="0.3" />
          {/* Royal Mile rooftops: grey stone, slate roofs, chimneys */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 18 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={i % 3 === 0 ? t.accent : t.farDark}
                  opacity="0.9"
                />
                <rect x={d.x + d.w * 0.62} y={y - 28 * S} width={10 * S} height={16 * S} fill={t.farDark} />
                <rect x={d.x + d.w * 0.18} y={y - 24 * S} width={8 * S} height={12 * S} fill={t.farDark} opacity="0.8" />
                <rect x={d.x + 12 * S} y={y + 14 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity={0.35} />
                <rect x={d.x + d.w - 25 * S} y={y + 14 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.5} />
                <rect x={d.x + 12 * S} y={y + 40 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.4} />
              </g>
            );
          })}
          {/* the castle on its rock, left of centre */}
          <g>
            <polygon points={`${0.08 * WORLD_W},${horizon} ${0.1 * WORLD_W},${horizon - 90 * S} ${0.16 * WORLD_W},${horizon - 130 * S} ${0.24 * WORLD_W},${horizon - 140 * S} ${0.3 * WORLD_W},${horizon - 110 * S} ${0.32 * WORLD_W},${horizon - 60 * S} ${0.34 * WORLD_W},${horizon}`} fill="#5A5348" opacity="0.95" />
            <path d={`M${0.12 * WORLD_W} ${horizon - 60 * S} L${0.16 * WORLD_W} ${horizon - 110 * S} M${0.22 * WORLD_W} ${horizon - 50 * S} L${0.26 * WORLD_W} ${horizon - 120 * S}`} stroke="#3E372E" strokeWidth={2 * S} opacity="0.5" />
            <path d={`M${0.1 * WORLD_W} ${horizon - 90 * S} L${0.16 * WORLD_W} ${horizon - 130 * S} L${0.24 * WORLD_W} ${horizon - 140 * S} L${0.3 * WORLD_W} ${horizon - 110 * S}`} fill="none" stroke={t.leaf} strokeWidth={4 * S} strokeLinecap="round" opacity="0.8" />
            {/* castle walls + drum towers on the rock */}
            <rect x={0.13 * WORLD_W} y={horizon - 196 * S} width={0.15 * WORLD_W} height={66 * S} fill={t.farDark} opacity="0.95" />
            <rect x={0.13 * WORLD_W} y={horizon - 196 * S} width={6 * S} height={66 * S} fill="#FFFFFF" opacity="0.14" />
            <g fill={t.farDark} opacity="0.95">
              <rect x={0.13 * WORLD_W} y={horizon - 210 * S} width={14 * S} height={14 * S} />
              <rect x={0.13 * WORLD_W + 34 * S} y={horizon - 210 * S} width={14 * S} height={14 * S} />
              <rect x={0.13 * WORLD_W + 68 * S} y={horizon - 210 * S} width={14 * S} height={14 * S} />
              <rect x={0.13 * WORLD_W + 102 * S} y={horizon - 210 * S} width={14 * S} height={14 * S} />
            </g>
            <rect x={0.125 * WORLD_W} y={horizon - 224 * S} width={40 * S} height={90 * S} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.125 * WORLD_W - 6 * S} ${horizon - 224 * S} L${0.125 * WORLD_W + 20 * S} ${horizon - 248 * S} L${0.125 * WORLD_W + 46 * S} ${horizon - 224 * S} Z`} fill={t.roof} opacity="0.95" />
            <rect x={0.26 * WORLD_W} y={horizon - 224 * S} width={40 * S} height={90 * S} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.26 * WORLD_W - 6 * S} ${horizon - 224 * S} L${0.26 * WORLD_W + 20 * S} ${horizon - 248 * S} L${0.26 * WORLD_W + 46 * S} ${horizon - 224 * S} Z`} fill={t.roof} opacity="0.95" />
            <rect x={0.19 * WORLD_W} y={horizon - 236 * S} width={60 * S} height={40 * S} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.19 * WORLD_W - 4 * S} ${horizon - 236 * S} L${0.19 * WORLD_W + 30 * S} ${horizon - 256 * S} L${0.19 * WORLD_W + 64 * S} ${horizon - 236 * S} Z`} fill={t.accent} opacity="0.9" />
            <rect x={0.19 * WORLD_W + 22 * S} y={horizon - 224 * S} width={16 * S} height={18 * S} rx={2 * S} fill="#FFE082" opacity="0.7" />
            <line x1={0.19 * WORLD_W + 30 * S} y1={horizon - 256 * S} x2={0.19 * WORLD_W + 30 * S} y2={horizon - 276 * S} stroke={t.farDark} strokeWidth={2 * S} />
            <g className="otto-amb-flag">
              <path d={`M${0.19 * WORLD_W + 30 * S} ${horizon - 276 * S} L${0.19 * WORLD_W + 52 * S} ${horizon - 270 * S} L${0.19 * WORLD_W + 30 * S} ${horizon - 264 * S} Z`} fill="#3E7FB4" />
            </g>
          </g>
        </g>
      )}
      {t.id === "prague" && (
        <g>
          {/* Prague Castle on its hill, left of centre */}
          <g>
            <ellipse cx={0.22 * WORLD_W} cy={horizon - 60 * S} rx={0.26 * WORLD_W} ry={110 * S} fill={t.hill} opacity="0.8" />
            <ellipse cx={0.18 * WORLD_W} cy={horizon - 130 * S} rx={0.14 * WORLD_W} ry={44 * S} fill={t.groundLight} opacity="0.3" />
            {/* castle wall + palace roofs */}
            <rect x={0.1 * WORLD_W} y={horizon - 176 * S} width={0.24 * WORLD_W} height={56 * S} fill={t.farDark} opacity="0.92" />
            <rect x={0.1 * WORLD_W} y={horizon - 176 * S} width={6 * S} height={56 * S} fill="#FFFFFF" opacity="0.14" />
            <path d={`M${0.1 * WORLD_W - 4 * S} ${horizon - 176 * S} L${0.22 * WORLD_W} ${horizon - 196 * S} L${0.34 * WORLD_W + 4 * S} ${horizon - 176 * S} Z`} fill={t.accent} opacity="0.9" />
            {/* St Vitus twin spires */}
            <rect x={0.19 * WORLD_W} y={horizon - 220 * S} width={0.06 * WORLD_W} height={50 * S} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.19 * WORLD_W - 4 * S} ${horizon - 220 * S} L${0.205 * WORLD_W} ${horizon - 262 * S} L${0.22 * WORLD_W + 4 * S} ${horizon - 220 * S} Z`} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.22 * WORLD_W - 4 * S} ${horizon - 220 * S} L${0.235 * WORLD_W} ${horizon - 262 * S} L${0.25 * WORLD_W + 4 * S} ${horizon - 220 * S} Z`} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.205 * WORLD_W} ${horizon - 262 * S} L${0.205 * WORLD_W} ${horizon - 272 * S} M${0.205 * WORLD_W - 6 * S} ${horizon - 267 * S} L${0.205 * WORLD_W + 6 * S} ${horizon - 267 * S} M${0.235 * WORLD_W} ${horizon - 262 * S} L${0.235 * WORLD_W} ${horizon - 272 * S} M${0.235 * WORLD_W - 6 * S} ${horizon - 267 * S} L${0.235 * WORLD_W + 6 * S} ${horizon - 267 * S}`} stroke={t.farDark} strokeWidth={2 * S} />
            {/* a domed tower on the right of the wall */}
            <rect x={0.3 * WORLD_W} y={horizon - 208 * S} width={30 * S} height={40 * S} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.3 * WORLD_W} ${horizon - 208 * S} A${15 * S} ${15 * S} 0 0 1 ${0.3 * WORLD_W + 30 * S} ${horizon - 208 * S} Z`} fill="#5E7A68" opacity="0.95" />
          </g>
          {/* Old Town rooftops: red gables, spires, chimneys */}
          {bg.distant.map((d, i) => {
            const y = horizon - d.h;
            return (
              <g key={i}>
                <rect x={d.x + 4 * S} y={horizon - 4 * S} width={d.w} height={6 * S} fill="#0B2233" opacity="0.08" />
                <rect x={d.x} y={y} width={d.w} height={d.h} fill={i % 2 ? t.far : t.farDark} />
                <rect x={d.x} y={y} width={5 * S} height={d.h} fill="#FFFFFF" opacity="0.14" />
                <path
                  d={`M${d.x - 4 * S} ${y} L${d.x + d.w / 2} ${y - 20 * S} L${d.x + d.w + 4 * S} ${y} Z`}
                  fill={i % 3 === 0 ? t.accent : t.farDark}
                  opacity="0.9"
                />
                {i % 4 === 1 && (
                  <path d={`M${d.x + d.w * 0.4} ${y - 20 * S} L${d.x + d.w * 0.5} ${y - 44 * S} L${d.x + d.w * 0.6} ${y - 20 * S} Z`} fill={t.farDark} opacity="0.9" />
                )}
                <rect x={d.x + d.w * 0.62} y={y - 28 * S} width={10 * S} height={16 * S} fill={t.farDark} />
                <rect x={d.x + 12 * S} y={y + 14 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFFFFF" opacity={0.35} />
                <rect x={d.x + d.w - 25 * S} y={y + 14 * S} width={13 * S} height={16 * S} rx={1 * S} fill="#FFE082" opacity={0.5} />
                <rect x={d.x + 8 * S} y={horizon - 30 * S} width={d.w - 16 * S} height={12 * S} rx={2 * S} fill={i % 2 ? t.accent : "#FFFFFF"} opacity="0.8" />
              </g>
            );
          })}
          {/* the Vltava at the foot of the town */}
          <rect y={horizon - 14 * S} width={WORLD_W} height={14 * S} fill="url(#otto-water-far)" opacity="0.85" />
          <ellipse cx={0.24 * WORLD_W} cy={horizon - 7 * S} rx={0.24 * WORLD_W} ry={5 * S} fill="#FFE9B0" opacity="0.25" />
          {bg.distant.slice(0, 5).map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 9 * S} q${10 * S} ${-3 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={1.6 * S}
              strokeLinecap="round"
              opacity="0.4"
              className="otto-amb-pulse"
              style={animStyle(3.4 + (i % 4) * 0.6, -(i * 1.1))}
            />
          ))}
        </g>
      )}
      {t.id === "budapest" && (
        <g>
          {/* Buda hills behind the river */}
          <ellipse cx={0.14 * WORLD_W} cy={horizon - 30 * S} rx={0.22 * WORLD_W} ry={100 * S} fill={t.hill} opacity="0.8" />
          <ellipse cx={0.1 * WORLD_W} cy={horizon - 100 * S} rx={0.11 * WORLD_W} ry={36 * S} fill={t.groundLight} opacity="0.3" />
          {/* the Danube: a wide band at the foot of the city */}
          <rect y={horizon - 58 * S} width={WORLD_W} height={58 * S} fill="url(#otto-water-far)" />
          <rect y={horizon - 58 * S} width={WORLD_W} height={5 * S} fill="#FFFFFF" opacity="0.25" />
          <ellipse cx={0.2 * WORLD_W} cy={horizon - 28 * S} rx={0.26 * WORLD_W} ry={22 * S} fill="#FFE9B0" opacity="0.16" />
          {bg.distant.map((d, i) => (
            <path
              key={i}
              d={`M${d.x} ${horizon - 46 * S + (i % 3) * 13 * S} q${10 * S} ${-3.5 * S} ${20 * S} 0 t${20 * S} 0`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={1.8 * S}
              strokeLinecap="round"
              opacity="0.35"
              className="otto-amb-pulse"
              style={animStyle(3.2 + (i % 4) * 0.7, -(i * 0.9))}
            />
          ))}
          {/* Parliament silhouette on the far bank, centre */}
          <g>
            <rect x={0.34 * WORLD_W} y={horizon - 150 * S} width={0.32 * WORLD_W} height={92 * S} fill={t.farDark} opacity="0.92" />
            <rect x={0.34 * WORLD_W} y={horizon - 150 * S} width={6 * S} height={92 * S} fill="#FFFFFF" opacity="0.14" />
            {/* central dome + spire */}
            <path d={`M${0.46 * WORLD_W} ${horizon - 150 * S} A${0.04 * WORLD_W} ${0.04 * WORLD_W} 0 0 1 ${0.54 * WORLD_W} ${horizon - 150 * S} Z`} fill={t.farDark} opacity="0.95" />
            <path d={`M${0.495 * WORLD_W} ${horizon - 214 * S} L${0.5 * WORLD_W} ${horizon - 248 * S} L${0.505 * WORLD_W} ${horizon - 214 * S} Z`} fill={t.farDark} opacity="0.95" />
            <line x1={0.5 * WORLD_W} y1={horizon - 248 * S} x2={0.5 * WORLD_W} y2={horizon - 264 * S} stroke={t.farDark} strokeWidth={2 * S} />
            <g className="otto-amb-flag">
              <path d={`M${0.5 * WORLD_W} ${horizon - 264 * S} L${0.5 * WORLD_W + 20 * S} ${horizon - 259 * S} L${0.5 * WORLD_W} ${horizon - 254 * S} Z`} fill="#C94F3D" />
            </g>
            {/* roofline spires along the wings */}
            <g fill={t.farDark} opacity="0.95">
              <path d={`M${0.355 * WORLD_W} ${horizon - 150 * S} L${0.365 * WORLD_W} ${horizon - 178 * S} L${0.375 * WORLD_W} ${horizon - 150 * S} Z`} />
              <path d={`M${0.405 * WORLD_W} ${horizon - 150 * S} L${0.415 * WORLD_W} ${horizon - 174 * S} L${0.425 * WORLD_W} ${horizon - 150 * S} Z`} />
              <path d={`M${0.575 * WORLD_W} ${horizon - 150 * S} L${0.585 * WORLD_W} ${horizon - 174 * S} L${0.595 * WORLD_W} ${horizon - 150 * S} Z`} />
              <path d={`M${0.625 * WORLD_W} ${horizon - 150 * S} L${0.635 * WORLD_W} ${horizon - 178 * S} L${0.645 * WORLD_W} ${horizon - 150 * S} Z`} />
            </g>
            {/* lit windows along the facade */}
            <g fill="#FFE082" opacity="0.55">
              <rect x={0.36 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
              <rect x={0.40 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
              <rect x={0.44 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
              <rect x={0.55 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
              <rect x={0.59 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
              <rect x={0.63 * WORLD_W} y={horizon - 110 * S} width={12 * S} height={18 * S} rx={2 * S} />
            </g>
          </g>
          {/* Chain Bridge silhouette crossing the Danube, left */}
          <g>
            <rect x={0.06 * WORLD_W} y={horizon - 108 * S} width={34 * S} height={56 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.06 * WORLD_W - 4 * S} y={horizon - 116 * S} width={42 * S} height={8 * S} rx={2 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.24 * WORLD_W} y={horizon - 108 * S} width={34 * S} height={56 * S} fill={t.farDark} opacity="0.9" />
            <rect x={0.24 * WORLD_W - 4 * S} y={horizon - 116 * S} width={42 * S} height={8 * S} rx={2 * S} fill={t.farDark} opacity="0.9" />
            <path d={`M${0.02 * WORLD_W} ${horizon - 88 * S} L${0.06 * WORLD_W + 17 * S} ${horizon - 116 * S} Q${0.155 * WORLD_W} ${horizon - 84 * S} ${0.24 * WORLD_W + 17 * S} ${horizon - 116 * S} L${0.3 * WORLD_W} ${horizon - 88 * S}`} fill="none" stroke={t.farDark} strokeWidth={2.4 * S} opacity="0.9" />
            <path d={`M${0.09 * WORLD_W} ${horizon - 102 * S} L${0.09 * WORLD_W} ${horizon - 58 * S} M${0.13 * WORLD_W} ${horizon - 92 * S} L${0.13 * WORLD_W} ${horizon - 58 * S} M${0.17 * WORLD_W} ${horizon - 90 * S} L${0.17 * WORLD_W} ${horizon - 58 * S} M${0.21 * WORLD_W} ${horizon - 94 * S} L${0.21 * WORLD_W} ${horizon - 58 * S}`} stroke={t.farDark} strokeWidth={1.6 * S} opacity="0.8" />
            <rect x={0.02 * WORLD_W} y={horizon - 58 * S} width={0.28 * WORLD_W} height={8 * S} rx={2 * S} fill={t.farDark} opacity="0.9" />
          </g>
          {/* Buda castle silhouette on the hill, far left */}
          <g opacity="0.9">
            <rect x={0.02 * WORLD_W} y={horizon - 168 * S} width={0.1 * WORLD_W} height={52 * S} fill={t.farDark} />
            <path d={`M${0.02 * WORLD_W - 3 * S} ${horizon - 168 * S} L${0.07 * WORLD_W} ${horizon - 184 * S} L${0.12 * WORLD_W + 3 * S} ${horizon - 168 * S} Z`} fill={t.accent} opacity="0.85" />
            <rect x={0.055 * WORLD_W} y={horizon - 196 * S} width={28 * S} height={34 * S} fill={t.farDark} />
            <path d={`M${0.055 * WORLD_W} ${horizon - 196 * S} A${14 * S} ${14 * S} 0 0 1 ${0.055 * WORLD_W + 28 * S} ${horizon - 196 * S} Z`} fill="#5E7A68" />
          </g>
        </g>
      )}

      {/* atmospheric haze fading the distant band into the sky —
          taller + stronger now, so far elements read clearly paler */}
      <rect y={horizon - 280 * S} width={WORLD_W} height={280 * S} fill="url(#otto-haze)" />
    </svg>
  );
}

/** Ground layer: sky, sun, rich per-theme ground plane, tapered
    paths with branch spurs, and ground texture. Painted BELOW the
    far layer; it never parallaxes, so figures and props stay
    planted on it. */
function SceneGroundLayer({ scene }: { scene: OttoScene }) {
  const { t, horizon, S, bg } = useOttoBackground(scene);
  // Winding dirt paths, supplied by the scene generator. Defensive:
  // when the field is absent, no path is drawn.
  const paths = scene.paths ?? [];
  // This theme's four related ground tones (see GROUND_TONES).
  const tones = GROUND_TONES[t.id] ?? [t.groundLight, t.groundDark, t.ground, t.mid];
  /* Branch paths: 1–2 short spurs that connect the main paths, so
     the path network reads as one connected system. Deterministic
     from the scene's own paths (no RNG): a point on one path joined
     to a point on another with a gentle sideways bend, drawn with
     the same tapered ribbon as the main paths, just narrower. */
  const branchPaths: { x: number; y: number }[][] = [];
  if (paths.length >= 2) {
    const groundY = (y: number) => Math.max(horizon + 24 * S, Math.min(WORLD_H - 24 * S, y));
    const pickOn = (p: { points: { x: number; y: number }[] }, frac: number) => {
      const pts = p.points.filter((pt) => pt.y > horizon + 24 * S);
      if (!pts.length) return null;
      return pts[Math.floor(frac * (pts.length - 1))];
    };
    const pairs: [number, number, number, number][] = [
      [0, 1, 0.35, 0.6],
      [1, 2, 0.55, 0.4],
    ];
    for (const [ai, bi, fa, fb] of pairs) {
      if (bi >= paths.length) continue;
      const a = pickOn(paths[ai], fa);
      const b = pickOn(paths[bi], fb);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 120 * S) continue; // paths already meet here — no spur needed
      const bend = Math.min(90, len * 0.18) * S;
      const mx = (a.x + b.x) / 2 - (dy / len) * bend;
      const my = (a.y + b.y) / 2 + (dx / len) * bend;
      branchPaths.push([a, { x: mx, y: groundY(my) }, b]);
    }
  }
  /* Soft shade where the scene's own trees, pines, houses, stalls
     and umbrellas stand — real shadows under real decor, offset
     down-right like the figure shadows (light from top-left).
     v46: the big fairground features shade the ground too. */
  const shadeDecor = scene.decor.filter(
    (d) =>
      (d.kind === "tree" ||
        d.kind === "pine" ||
        d.kind === "house" ||
        d.kind === "stall" ||
        d.kind === "umbrella" ||
        d.kind === "carousel" ||
        d.kind === "bandstand" ||
        d.kind === "ferriswheel" ||
        d.kind === "beachhuts" ||
        d.kind === "ship" ||
        d.kind === "statue" ||
        d.kind === "puppetbooth" ||
        d.kind === "fortunetent" ||
        d.kind === "incaruin" ||
        d.kind === "christstatue" ||
        d.kind === "steppyramid" ||
        d.kind === "burjkhalifa" ||
        d.kind === "alpschalet" ||
        d.kind === "riopalm" ||
        d.kind === "eiffeltower" ||
        d.kind === "bigben" ||
        d.kind === "fairycastle" ||
        d.kind === "dutchwindmill" ||
        d.kind === "canalhouse" ||
        d.kind === "bluedome" ||
        d.kind === "tajmahal" ||
        d.kind === "angkortower" ||
        d.kind === "kyotopagoda" ||
        d.kind === "watchtower" ||
        d.kind === "templegate" ||
        d.kind === "kyototorii" ||
        d.kind === "balipalm" ||
        d.kind === "jungleruin") &&
      d.y > horizon
  );
  /* Woven mats under the market stalls themselves, so the rugs sit
     where the stalls are (plus the seeded standalone mats). */
  const stallMats = scene.decor.filter(
    (d) => (d.kind === "stall" || d.kind === "sweetstall") && d.y > horizon
  );
  return (
    <svg
      className="pointer-events-none absolute left-0 top-0"
      width={WORLD_W}
      height={WORLD_H}
      viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="otto-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.skyTop} />
          <stop offset="100%" stopColor={t.skyBottom} />
        </linearGradient>
        <linearGradient id="otto-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.mid} stopOpacity="0.75" />
          <stop offset="100%" stopColor={t.mid} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="otto-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B2233" stopOpacity="0" />
          <stop offset="100%" stopColor="#0B2233" stopOpacity="0.09" />
        </linearGradient>
        <radialGradient id="otto-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFEFA8" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#FFEFA8" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFEFA8" stopOpacity="0" />
        </radialGradient>
        {/* wide golden glow around the sun — soft pink-orange light
            spilling into the blue sky */}
        <radialGradient id="otto-sunglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE9B0" stopOpacity="0.6" />
          <stop offset="45%" stopColor="#FFD9A0" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFD9A0" stopOpacity="0" />
        </radialGradient>
        {/* warm wash low in the sky: the horizon glows amber while
            the zenith stays deep blue */}
        <linearGradient id="otto-skywarm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFC98A" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFC98A" stopOpacity="0.38" />
        </linearGradient>
        {/* warm sunlight pooling on the ground, on the sun's side */}
        <radialGradient id="otto-groundglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE9A8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFE9A8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="otto-vignette" cx="50%" cy="42%" r="75%">
          <stop offset="70%" stopColor="#0B2233" stopOpacity="0" />
          <stop offset="100%" stopColor="#0B2233" stopOpacity="0.16" />
        </radialGradient>
      </defs>

      {/* sky — deep blue above, warming toward the horizon */}
      <rect width={WORLD_W} height={horizon} fill="url(#otto-sky)" />
      <rect y={horizon - 220 * S} width={WORLD_W} height={220 * S} fill="url(#otto-skywarm)" />
      {/* sun + wide golden glow + rays */}
      <ellipse cx={bg.sunX} cy={bg.sunY} rx={520 * S} ry={380 * S} fill="url(#otto-sunglow)" />
      <circle cx={bg.sunX} cy={bg.sunY} r={150 * S} fill="url(#otto-sun)" />
      <g stroke="#FFF3B0" strokeWidth={3 * S} strokeLinecap="round" opacity="0.3">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={bg.sunX + Math.cos(a) * 44 * S}
              y1={bg.sunY + Math.sin(a) * 44 * S}
              x2={bg.sunX + Math.cos(a) * 58 * S}
              y2={bg.sunY + Math.sin(a) * 58 * S}
            />
          );
        })}
      </g>
      <circle cx={bg.sunX} cy={bg.sunY} r={34 * S} fill="#FFF3B0" opacity="0.95" />

      {/* ---- ground plane ---- */}
      <rect y={horizon} width={WORLD_W} height={WORLD_H - horizon} fill={t.ground} />
      <rect y={horizon} width={WORLD_W} height={140 * S} fill="url(#otto-mid)" />
      {/* warm sunlight pooling on the ground, on the sun's side */}
      <ellipse cx={bg.sunX + 300 * S} cy={horizon + 480 * S} rx={800 * S} ry={300 * S} fill="url(#otto-groundglow)" />
      <ellipse cx={bg.sunX + 100 * S} cy={horizon + 1100 * S} rx={650 * S} ry={260 * S} fill="url(#otto-groundglow)" opacity="0.8" />
      {/* soft meadow / sunlit patches */}
      {bg.patches.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={p.light ? t.groundLight : t.groundDark} opacity={p.o * depthFadeAt(p.y)} />
      ))}
      {/* large soft washes in 3–4 related tones — the ground is never
          one flat colour (park greens / dusty plaza / sand / earth) */}
      {bg.washPatches.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={tones[p.tone]} opacity={p.o * depthFadeAt(p.y)} />
      ))}
      {/* large soft wash blotches */}
      {bg.blotches.map((b, i) => (
        <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill={b.dark ? t.groundDark : t.groundLight} opacity={b.o * depthFadeAt(b.y)} />
      ))}
      {/* soft elongated brush strokes */}
      {bg.streaks.map((s, i) => (
        <line
          key={i}
          x1={s.x - s.len / 2}
          y1={s.y}
          x2={s.x + s.len / 2}
          y2={s.y}
          stroke={s.dark ? t.groundDark : t.groundLight}
          strokeWidth={8.5 * S}
          strokeLinecap="round"
          opacity={s.o * depthFadeAt(s.y)}
          transform={`rotate(${s.rot} ${s.x} ${s.y})`}
        />
      ))}
      {/* extra brush strokes — stronger painted wash */}
      {bg.washStreaks.map((s, i) => (
        <line
          key={i}
          x1={s.x - s.len / 2}
          y1={s.y}
          x2={s.x + s.len / 2}
          y2={s.y}
          stroke={s.dark ? t.groundDark : t.groundLight}
          strokeWidth={7 * S}
          strokeLinecap="round"
          opacity={s.o * depthFadeAt(s.y)}
          transform={`rotate(${s.rot} ${s.x} ${s.y})`}
        />
      ))}
      {/* winding dirt paths (only when the scene supplies them) —
          perspective-tapered ribbons: narrow where they recede
          toward the horizon, wide in the foreground */}
      {paths.map((p, i) => {
        const widthAt = (y: number) => (30 + 54 * depthT(y)) * S; // 30*S at the horizon → 84*S in the foreground
        const bleed = taperedRibbon(p.points, (y) => widthAt(y) + 44 * S);
        const edge = taperedRibbon(p.points, (y) => widthAt(y) + 12 * S);
        const main = taperedRibbon(p.points, widthAt);
        const centre = taperedRibbon(p.points, (y) => widthAt(y) * 0.42);
        if (!main) return null;
        return (
          <g key={i}>
            {/* wet-paint bleed: path colour spilling past its edges */}
            <path d={bleed} fill={t.path} opacity="0.16" />
            {/* soft edge shadow */}
            <path d={edge} fill={t.groundDark} opacity="0.3" />
            {/* the path itself */}
            <path d={main} fill={t.path} opacity="0.95" />
            {/* sunlit centre */}
            <path d={centre} fill="#FFF3C4" opacity="0.2" />
          </g>
        );
      })}
      {/* branch paths: short spurs joining the main paths — same
          tapered ribbon style, narrower, so the network connects */}
      {branchPaths.map((points, i) => {
        const widthAt = (y: number) => (16 + 30 * depthT(y)) * S; // narrower than the main paths
        const bleed = taperedRibbon(points, (y) => widthAt(y) + 28 * S);
        const edge = taperedRibbon(points, (y) => widthAt(y) + 8 * S);
        const main = taperedRibbon(points, widthAt);
        const centre = taperedRibbon(points, (y) => widthAt(y) * 0.42);
        if (!main) return null;
        return (
          <g key={i}>
            <path d={bleed} fill={t.path} opacity="0.14" />
            <path d={edge} fill={t.groundDark} opacity="0.28" />
            <path d={main} fill={t.path} opacity="0.9" />
            <path d={centre} fill="#FFF3C4" opacity="0.18" />
          </g>
        );
      })}
      {/* footprints along the paths — little prints alternating left
          and right of the centreline, following each path's
          direction. Deterministic from the scene's own paths (no
          RNG), so the same day always walks the same way. */}
      {paths.map((p, pi) => {
        const samples = sampleSpline(p.points, 10);
        const prints: { x: number; y: number; rot: number; side: number }[] = [];
        let acc = 0;
        for (let i = 1; i < samples.length; i++) {
          const a = samples[i - 1];
          const b = samples[i];
          acc += Math.hypot(b.x - a.x, b.y - a.y);
          if (acc >= 110 * S) {
            acc = 0;
            const rot = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
            prints.push({ x: b.x, y: b.y, rot, side: prints.length % 2 === 0 ? -1 : 1 });
          }
        }
        return (
          <g key={pi}>
            {prints.map((f, i) => {
              // step sideways off the centreline, alternating feet
              const rad = ((f.rot - 90) * Math.PI) / 180;
              const off = 5.5 * S * f.side;
              const px = f.x - Math.sin(rad) * off;
              const py = f.y + Math.cos(rad) * off;
              return (
                <ellipse
                  key={i}
                  cx={px}
                  cy={py}
                  rx={2.6 * S}
                  ry={5 * S}
                  fill={t.groundDark}
                  opacity={0.3 * depthFadeAt(f.y)}
                  transform={`rotate(${f.rot} ${px} ${py})`}
                />
              );
            })}
          </g>
        );
      })}
      {/* square: paving slabs in a jittered grid — slabs grow toward
          the foreground, gaps read as soft grout lines, tones vary
          across the plaza's dusty palette */}
      {t.id === "square" && (
        <g>
          {bg.slabs.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={8 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
        </g>
      )}
      {/* colosseum: fallen rubble blocks + mosaic floor patches */}
      {t.id === "colosseum" && (
        <g>
          {bg.colosseumMosaic.map((m, i) => (
            <g key={i} transform={`translate(${m.x} ${m.y}) rotate(${m.rot})`} opacity={0.85 * depthFadeAt(m.y)}>
              <ellipse cx={0} cy={0} rx={m.rx} ry={m.ry} fill={tones[3]} opacity="0.55" />
              <ellipse cx={0} cy={0} rx={m.rx * 0.82} ry={m.ry * 0.78} fill="none" stroke={t.groundDark} strokeWidth={1.6 * S} opacity="0.5" />
              <ellipse cx={0} cy={0} rx={m.rx * 0.45} ry={m.ry * 0.42} fill={t.accent} opacity="0.28" />
              <path d={`M0 ${-m.ry * 0.42} L${m.rx * 0.3} 0 L0 ${m.ry * 0.42} L${-m.rx * 0.3} 0 Z`} fill={t.accent} opacity="0.3" />
            </g>
          ))}
          {bg.colosseumRubble.map((r, i) => (
            <g key={i} transform={`translate(${r.x} ${r.y}) rotate(${r.rot})`} opacity={r.o * depthFadeAt(r.y) * 2}>
              <rect x={-r.w / 2} y={-r.h / 2} width={r.w} height={r.h} rx={2 * S} fill="#C9B89A" />
              <rect x={-r.w / 2} y={-r.h / 2} width={r.w} height={r.h * 0.3} rx={2 * S} fill="#FFFFFF" opacity="0.25" />
              <rect x={r.w / 2 - r.w * 0.18} y={-r.h / 2} width={r.w * 0.18} height={r.h} fill="#A8946E" opacity="0.6" />
            </g>
          ))}
        </g>
      )}
      {/* pyramids: soft dune swells + scattered sandstone blocks */}
      {t.id === "pyramids" && (
        <g>
          {bg.pyramidsDunes.map((d, i) => (
            <ellipse
              key={i}
              cx={d.x}
              cy={d.y}
              rx={d.rx}
              ry={d.ry}
              fill={d.light ? t.groundLight : t.groundDark}
              opacity={d.o * depthFadeAt(d.y)}
            />
          ))}
          {bg.pyramidsStones.map((st, i) => (
            <g key={i} transform={`translate(${st.x} ${st.y}) rotate(${st.rot})`} opacity={st.o * depthFadeAt(st.y) * 2}>
              <rect x={-st.s} y={-st.s * 0.6} width={st.s * 2} height={st.s * 1.2} rx={2 * S} fill="#C4A05E" />
              <rect x={-st.s} y={-st.s * 0.6} width={st.s * 2} height={st.s * 0.4} rx={2 * S} fill="#E8D29A" opacity="0.7" />
            </g>
          ))}
        </g>
      )}
      {/* petra: canyon boulders + wind-blown sand drifts */}
      {t.id === "petra" && (
        <g>
          {bg.petraDrifts.map((d, i) => (
            <ellipse key={i} cx={d.x} cy={d.y} rx={d.rx} ry={d.ry} fill={t.groundLight} opacity={d.o * depthFadeAt(d.y)} />
          ))}
          {bg.petraRocks.map((r, i) => (
            <g key={i} transform={`translate(${r.x} ${r.y}) rotate(${r.rot})`} opacity={r.o * depthFadeAt(r.y) * 2}>
              <ellipse cx={0} cy={0} rx={r.rx} ry={r.ry} fill="#A86E52" />
              <ellipse cx={-r.rx * 0.3} cy={-r.ry * 0.35} rx={r.rx * 0.45} ry={r.ry * 0.4} fill="#DEAA86" opacity="0.8" />
            </g>
          ))}
        </g>
      )}
      {/* cappadocia: little chimney stubs + rock chips on the valley floor */}
      {t.id === "cappadocia" && (
        <g>
          {bg.cappadociaChips.map((c, i) => (
            <rect
              key={i}
              x={c.x - c.s}
              y={c.y - c.s * 0.6}
              width={c.s * 2}
              height={c.s * 1.2}
              rx={1.5 * S}
              fill={t.groundDark}
              opacity={c.o * depthFadeAt(c.y)}
              transform={`rotate(${c.rot} ${c.x} ${c.y})`}
            />
          ))}
          {bg.cappadociaStubs.map((st, i) => (
            <g key={i} transform={`translate(${st.x} ${st.y}) scale(${st.s})`} opacity={st.o * depthFadeAt(st.y)}>
              {/* mini cone + capstone, lit on the left */}
              <path d="M-14 0 Q-11 -22 -4 -34 Q0 -40 4 -34 Q11 -22 14 0 Z" fill={t.far} />
              <path d="M-14 0 Q-11 -22 -4 -34 Q0 -40 0 -40 L0 0 Z" fill={t.groundLight} opacity="0.5" />
              <path d="M-9 -32 Q0 -44 9 -32 Q0 -28 -9 -32 Z" fill="#6E5638" />
              <ellipse cx="3" cy="1" rx="15" ry="2.5" fill="#0B2233" opacity="0.12" />
            </g>
          ))}
        </g>
      )}
      {/* table mountain: fynbos tufts + tiny wildflowers + shore stones */}
      {t.id === "tablemountain" && (
        <g>
          <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.tableTufts.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
          </g>
          {bg.flowers.map((f, i) => (
            <circle key={`f${i}`} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
          {bg.tableStones.map((st, i) => (
            <ellipse key={i} cx={st.x} cy={st.y} rx={st.rx} ry={st.ry} fill={t.groundDark} opacity={st.o * depthFadeAt(st.y)} />
          ))}
        </g>
      )}
      {/* lisbon: rounded cobbles in perspective rows + tram tracks
          winding across the hilly streets */}
      {t.id === "lisbon" && (
        <g>
          {bg.lisbonCobbles.map((cb, i) => (
            <ellipse
              key={i}
              cx={cb.x}
              cy={cb.y}
              rx={cb.rx}
              ry={cb.ry}
              fill={tones[cb.tone]}
              opacity={cb.o * depthFadeAt(cb.y)}
            />
          ))}
          {bg.lisbonTracks.map((pts, ti) => {
            const d = `M${pts.map((p) => `${p.x} ${p.y}`).join(" L")}`;
            const railOff = 7 * S;
            const d2 = `M${pts.map((p) => `${p.x} ${p.y + railOff * 2}`).join(" L")}`;
            return (
              <g key={ti}>
                {/* track bed, darker than the cobbles */}
                <path d={d} fill="none" stroke={t.groundDark} strokeWidth={22 * S} strokeLinecap="round" opacity={0.28} />
                {/* steel rails */}
                <path d={d} fill="none" stroke="#8A949B" strokeWidth={2 * S} strokeLinecap="round" opacity={0.75} />
                <path d={d2} fill="none" stroke="#8A949B" strokeWidth={2 * S} strokeLinecap="round" opacity={0.75} />
                {/* ties between the rails */}
                <g stroke="#6B4423" strokeWidth={2.4 * S} opacity={0.55}>
                  {pts.map((p, j) => (
                    <line key={j} x1={p.x} y1={p.y - 3 * S} x2={p.x} y2={p.y + railOff * 2 + 3 * S} />
                  ))}
                </g>
              </g>
            );
          })}
        </g>
      )}
      {/* moher: dry-stone field walls in short runs across the green */}
      {t.id === "moher" && (
        <g>
          {bg.moherWalls.map((w, i) => (
            <g key={i} transform={`rotate(${w.rot} ${w.x} ${w.y})`} opacity={0.9 * depthFadeAt(w.y)}>
              <rect x={w.x - w.w / 2} y={w.y - w.h / 2} width={w.w} height={w.h} rx={3 * S} fill="#9A938A" />
              <rect x={w.x - w.w / 2} y={w.y - w.h / 2} width={w.w} height={3 * S} rx={1.5 * S} fill="#FFFFFF" opacity="0.18" />
              {/* stone seams, staggered in two courses */}
              <g stroke="#6E675C" strokeWidth={1.2 * S} opacity="0.6">
                <line x1={w.x - w.w / 2} y1={w.y} x2={w.x + w.w / 2} y2={w.y} />
                {Array.from({ length: w.stones }, (_, j) => {
                  const sx = w.x - w.w / 2 + ((j + 1) * w.w) / (w.stones + 1);
                  const top = j % 2 === 0;
                  return (
                    <line
                      key={j}
                      x1={sx}
                      y1={top ? w.y - w.h / 2 : w.y}
                      x2={sx}
                      y2={top ? w.y : w.y + w.h / 2}
                    />
                  );
                })}
              </g>
              {/* mossy top edge */}
              <rect x={w.x - w.w / 2} y={w.y - w.h / 2 - 1.5 * S} width={w.w} height={3 * S} rx={1.5 * S} fill={t.leaf} opacity="0.7" />
            </g>
          ))}
        </g>
      )}
      {/* edinburgh: granite setts in a jittered grid — smaller and
          greyer than the square's slabs, like the Royal Mile */}
      {t.id === "edinburgh" && (
        <g>
          {bg.edinburghSetts.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={6 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
        </g>
      )}
      {/* prague: rounded cobbles + cobble fans (concentric arcs) */}
      {t.id === "prague" && (
        <g>
          {bg.pragueCobbles.map((cb, i) => (
            <ellipse
              key={i}
              cx={cb.x}
              cy={cb.y}
              rx={cb.rx}
              ry={cb.ry}
              fill={tones[cb.tone]}
              opacity={cb.o * depthFadeAt(cb.y)}
            />
          ))}
          {bg.pragueFans.map((f, i) => (
            <g key={i} opacity={0.75 * depthFadeAt(f.y)}>
              {[0.25, 0.5, 0.75, 1].map((fr, j) => (
                <path
                  key={j}
                  d={`M${f.x - f.r * fr} ${f.y} A${f.r * fr} ${f.r * fr} 0 0 1 ${f.x + f.r * fr} ${f.y}`}
                  fill="none"
                  stroke={t.groundDark}
                  strokeWidth={2.4 * S}
                  opacity={0.5}
                />
              ))}
              {[0, 30, 60, 90, 120, 150, 180].map((deg, j) => {
                const a = ((deg - 180) * Math.PI) / 180;
                return (
                  <line
                    key={j}
                    x1={f.x}
                    y1={f.y}
                    x2={f.x + Math.cos(a) * f.r}
                    y2={f.y + Math.sin(a) * f.r}
                    stroke={t.groundDark}
                    strokeWidth={1.6 * S}
                    opacity={0.4}
                  />
                );
              })}
              <circle cx={f.x} cy={f.y} r={6 * S} fill={t.groundDark} opacity="0.55" />
            </g>
          ))}
        </g>
      )}
      {/* budapest: riverside promenade band with a balustrade along
          its top edge, over the Danube side of the ground */}
      {t.id === "budapest" && (
        <g>
          <rect x={0} y={bg.budapestProm.y} width={WORLD_W} height={bg.budapestProm.h} fill={tones[0]} opacity={0.5 * depthFadeAt(bg.budapestProm.y)} />
          {/* paving seams across the promenade */}
          <g stroke={t.groundDark} strokeWidth={1.6 * S} opacity={0.35 * depthFadeAt(bg.budapestProm.y)}>
            <line x1={0} y1={bg.budapestProm.y + bg.budapestProm.h / 3} x2={WORLD_W} y2={bg.budapestProm.y + bg.budapestProm.h / 3} />
            <line x1={0} y1={bg.budapestProm.y + (bg.budapestProm.h * 2) / 3} x2={WORLD_W} y2={bg.budapestProm.y + (bg.budapestProm.h * 2) / 3} />
            {Array.from({ length: 21 }, (_, j) => (
              <line
                key={j}
                x1={(j / 20) * WORLD_W}
                y1={bg.budapestProm.y}
                x2={(j / 20) * WORLD_W}
                y2={bg.budapestProm.y + bg.budapestProm.h}
              />
            ))}
          </g>
          {/* balustrade rail + posts along the top edge */}
          <rect x={0} y={bg.budapestProm.y - 16 * S} width={WORLD_W} height={4 * S} rx={2 * S} fill={t.wall} opacity={0.85 * depthFadeAt(bg.budapestProm.y)} />
          {bg.budapestProm.posts.map((p, i) => (
            <rect
              key={i}
              x={p.x - 3 * S}
              y={bg.budapestProm.y - 14 * S}
              width={6 * S}
              height={14 * S}
              rx={2 * S}
              fill={t.wall}
              opacity={0.8 * depthFadeAt(bg.budapestProm.y)}
            />
          ))}
        </g>
      )}
      {/* harbour: boardwalk bands + wet sand by the sea */}
      {t.id === "harbour" && (
        <g>
          {/* soft wet-sand tones near the sea band */}
          {bg.wetSand.map((w, i) => (
            <ellipse key={i} cx={w.x} cy={w.y} rx={w.rx} ry={w.ry} fill={tones[3]} opacity={w.o * depthFadeAt(w.y)} />
          ))}
          {bg.boardwalks.map((b, i) => {
            const plankH = 16 * S;
            const rows = Math.max(2, Math.floor(b.h / plankH));
            return (
              <g key={i}>
                {/* boardwalk bed */}
                <rect x={b.x0} y={b.y} width={b.x1 - b.x0} height={b.h} rx={6 * S} fill={t.path} opacity="0.55" />
                {/* plank seams — softer in the distance, crisper up front */}
                <g stroke={t.groundDark} strokeWidth={1.6 * S} opacity={0.35 * depthFadeAt(b.y)}>
                  {Array.from({ length: rows + 1 }, (_, r) => (
                    <line key={r} x1={b.x0} y1={b.y + r * plankH} x2={b.x1} y2={b.y + r * plankH} />
                  ))}
                </g>
                {/* staggered plank end-joints */}
                <g stroke={t.groundDark} strokeWidth={1.4 * S} opacity={0.3 * depthFadeAt(b.y)}>
                  {Array.from({ length: rows }, (_, r) =>
                    Array.from({ length: Math.ceil((b.x1 - b.x0) / (150 * S)) }, (_, j) => {
                      const jx = b.x0 + (j + (r % 2 === 0 ? 0.5 : 0)) * 150 * S;
                      if (jx <= b.x0 || jx >= b.x1) return null;
                      return <line key={`${r}-${j}`} x1={jx} y1={b.y + r * plankH} x2={jx} y2={b.y + (r + 1) * plankH} />;
                    })
                  )}
                </g>
              </g>
            );
          })}
        </g>
      )}
      {/* dubrovnik: polished limestone setts in a jittered grid */}
      {t.id === "dubrovnik" && (
        <g>
          {bg.dubSetts.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={6 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
        </g>
      )}
      {/* banaue: stepped rice-terrace bands + rice shoots */}
      {t.id === "banaue" && (
        <g>
          {bg.terraces.map((band, i) => {
            const wave = `M-20 ${band.y} Q${WORLD_W * 0.25} ${band.y - band.amp} ${WORLD_W * 0.5} ${band.y} T${WORLD_W + 20} ${band.y}`;
            return (
              <g key={i}>
                <path
                  d={`${wave} L${WORLD_W + 20} ${band.y + 70 * S} L-20 ${band.y + 70 * S} Z`}
                  fill={band.tone === 0 ? t.groundLight : t.groundDark}
                  opacity={0.5 * depthFadeAt(band.y)}
                />
                {/* water sheen along the flooded terrace's top lip */}
                <path
                  d={wave}
                  fill="none"
                  stroke={t.water}
                  strokeWidth={3 * S}
                  opacity={0.3 * depthFadeAt(band.y)}
                />
                {/* darker retaining edge along the lower lip */}
                <path
                  d={`M-20 ${band.y + 70 * S} Q${WORLD_W * 0.25} ${band.y + 70 * S - band.amp} ${WORLD_W * 0.5} ${band.y + 70 * S} T${WORLD_W + 20} ${band.y + 70 * S}`}
                  fill="none"
                  stroke={t.groundDark}
                  strokeWidth={4 * S}
                  opacity={0.5 * depthFadeAt(band.y)}
                />
              </g>
            );
          })}
          <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.riceShoots.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -8 M0 0 L0 -10 M0 0 L3 -8"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.6 * depthFadeAt(u.y)}
              />
            ))}
          </g>
        </g>
      )}
      {/* petronas: tropical garden beds + stepping stones */}
      {t.id === "petronas" && (
        <g>
          {bg.petBeds.map((b, i) => (
            <g key={i}>
              <ellipse cx={b.x} cy={b.y} rx={b.rx + 18 * S} ry={b.ry + 10 * S} fill={t.groundDark} opacity={0.12 * depthFadeAt(b.y)} />
              <ellipse cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill={t.groundDark} opacity={0.3 * depthFadeAt(b.y)} />
              {b.dots.map((d, j) => (
                <circle
                  key={j}
                  cx={b.x + d.dx * b.rx * 0.85}
                  cy={b.y + d.dy * b.ry * 0.8}
                  r={3 * S}
                  fill={d.c}
                  opacity={0.9 * depthFadeAt(b.y)}
                />
              ))}
            </g>
          ))}
          {bg.petStones.map((st, i) => (
            <ellipse key={i} cx={st.x} cy={st.y} rx={st.r} ry={st.r * 0.7} fill={tones[0]} opacity={st.o * depthFadeAt(st.y)} />
          ))}
        </g>
      )}
      {/* marinabay: broad plaza pavers + planter boxes */}
      {t.id === "marinabay" && (
        <g>
          {bg.marinaPavers.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={8 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
          {bg.marinaPlanters.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`} opacity={0.95 * depthFadeAt(p.y)}>
              <rect x={-p.w / 2} y={-p.h / 2} width={p.w} height={p.h} rx={8 * S} fill={t.groundDark} opacity="0.55" />
              <rect x={-p.w / 2} y={-p.h / 2} width={p.w} height={6 * S} rx={3 * S} fill="#FFFFFF" opacity="0.15" />
              {p.shrubs.map((sh, j) => (
                <g key={j}>
                  <circle cx={sh.dx * p.w} cy={-p.h / 2 - 6 * S} r={12 * S * sh.s} fill={t.leaf} />
                  <circle cx={sh.dx * p.w - 4 * S} cy={-p.h / 2 - 10 * S} r={6 * S * sh.s} fill={t.leafDark} opacity="0.8" />
                </g>
              ))}
            </g>
          ))}
        </g>
      )}
      {/* everest: snow patches melting into rocky ground + boulders */}
      {t.id === "everest" && (
        <g>
          {bg.snowPatches.map((p, i) => (
            <g key={i}>
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="#FFFFFF" opacity={p.o * 0.5 * depthFadeAt(p.y)} />
              <ellipse cx={p.x - p.rx * 0.2} cy={p.y - p.ry * 0.2} rx={p.rx * 0.6} ry={p.ry * 0.55} fill="#FFFFFF" opacity={p.o * depthFadeAt(p.y)} />
              {/* soft blue shadow on the snow's shaded edge */}
              <ellipse cx={p.x + p.rx * 0.25} cy={p.y + p.ry * 0.3} rx={p.rx * 0.5} ry={p.ry * 0.4} fill="#C9D6DF" opacity={0.35 * p.o * depthFadeAt(p.y)} />
            </g>
          ))}
          {bg.rocks.map((r, i) => (
            <g key={i} transform={`translate(${r.x} ${r.y}) rotate(${r.rot}) scale(${r.s})`} opacity={0.9 * depthFadeAt(r.y)}>
              <path d="M-10 4 L-6 -6 L4 -8 L10 0 L6 5 Z" fill={r.tone === 0 ? t.groundDark : r.tone === 1 ? t.ground : t.groundLight} />
              <path d="M-6 -6 L4 -8 L10 0 L6 5 L-2 2 Z" fill="#0B2233" opacity="0.12" />
              <path d="M-10 4 L-6 -6 L-2 2 Z" fill="#FFFFFF" opacity="0.2" />
            </g>
          ))}
        </g>
      )}
      {/* tajmahal: the long reflecting pool down the centre of the
          gardens + lawn mowing stripes */}
      {t.id === "tajmahal" && (
        <g>
          {bg.tajLawnStripes.map((st, i) => (
            <rect key={i} x={0} y={st.y} width={WORLD_W} height={st.h} fill={t.groundLight} opacity={st.o * depthFadeAt(st.y)} />
          ))}
          {/* the pool: pale marble rim, still water, sunlit centre */}
          <rect x={0.46 * WORLD_W - 8 * S} y={horizon + 40 * S} width={0.08 * WORLD_W + 16 * S} height={WORLD_H - horizon - 160 * S} rx={10 * S} fill="#FFFDF4" opacity={0.5} />
          <rect x={0.46 * WORLD_W} y={horizon + 40 * S} width={0.08 * WORLD_W} height={WORLD_H - horizon - 160 * S} rx={8 * S} fill={t.water} opacity={0.85} />
          <rect x={0.46 * WORLD_W} y={horizon + 40 * S} width={0.08 * WORLD_W} height={WORLD_H - horizon - 160 * S} rx={8 * S} fill="none" stroke={t.waterDark} strokeWidth={1.6 * S} opacity={0.5} />
          <ellipse cx={0.5 * WORLD_W} cy={horizon + 220 * S} rx={0.03 * WORLD_W} ry={90 * S} fill="#FFFFFF" opacity={0.2} />
          {/* soft shimmer lines on the water */}
          <g stroke="#FFFFFF" strokeWidth={2 * S} strokeLinecap="round" opacity="0.35">
            <path d={`M${0.475 * WORLD_W} ${horizon + 300 * S} q${0.012 * WORLD_W} ${-4 * S} ${0.024 * WORLD_W} 0`} fill="none" />
            <path d={`M${0.48 * WORLD_W} ${horizon + 620 * S} q${0.01 * WORLD_W} ${-4 * S} ${0.02 * WORLD_W} 0`} fill="none" />
            <path d={`M${0.478 * WORLD_W} ${horizon + 980 * S} q${0.011 * WORLD_W} ${-4 * S} ${0.022 * WORLD_W} 0`} fill="none" />
          </g>
        </g>
      )}
      {/* greatwall: rocky outcrops on the mountain slopes */}
      {t.id === "greatwall" && (
        <g>
          {bg.gwRocks.map((r, i) => (
            <g key={i} transform={`translate(${r.x} ${r.y}) rotate(${r.rot})`} opacity={r.o * depthFadeAt(r.y)}>
              <ellipse cx={3 * S} cy={3 * S} rx={r.rx} ry={r.ry} fill="#0B2233" opacity="0.12" />
              <ellipse cx="0" cy="0" rx={r.rx} ry={r.ry} fill="#A89A80" />
              <ellipse cx={-r.rx * 0.25} cy={-r.ry * 0.3} rx={r.rx * 0.5} ry={r.ry * 0.45} fill="#C4B49A" opacity="0.7" />
            </g>
          ))}
        </g>
      )}
      {/* bali: rice-terrace arcs sweeping across the ground */}
      {t.id === "bali" && (
        <g>
          {bg.baliTerraces.map((tr, i) => (
            <g key={i}>
              <path d={`M0 ${tr.y} Q${WORLD_W * 0.5} ${tr.y + tr.bulge} ${WORLD_W} ${tr.y}`} fill="none" stroke={t.water} strokeWidth={26 * S} opacity={tr.o * depthFadeAt(tr.y)} strokeLinecap="round" />
              <path d={`M0 ${tr.y + 14 * S} Q${WORLD_W * 0.5} ${tr.y + tr.bulge + 14 * S} ${WORLD_W} ${tr.y + 14 * S}`} fill="none" stroke={t.groundDark} strokeWidth={3 * S} opacity={0.4 * depthFadeAt(tr.y)} />
            </g>
          ))}
        </g>
      )}
      {/* angkor: the moat along the top of the ground + moss patches */}
      {t.id === "angkor" && (
        <g>
          {bg.angMoss.map((m, i) => (
            <ellipse key={i} cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} fill={t.groundDark} opacity={m.o * depthFadeAt(m.y)} />
          ))}
          <rect y={horizon + 10 * S} width={WORLD_W} height={30 * S} fill={t.water} opacity="0.5" />
          <rect y={horizon + 10 * S} width={WORLD_W} height={4 * S} fill="#FFFFFF" opacity={0.25} />
          <rect y={horizon + 38 * S} width={WORLD_W} height={3 * S} fill={t.waterDark} opacity="0.4" />
        </g>
      )}
      {/* market: packed earth — no grid; the washes, straw and mats
          below carry the texture instead */}
      {/* soft shade under the scene's own trees, pines, houses,
          stalls and umbrellas */}
      {shadeDecor.map((d, i) => {
        const big =
          d.kind === "tree" ||
          d.kind === "pine" ||
          d.kind === "house" ||
          d.kind === "carousel" ||
          d.kind === "ferriswheel" ||
          d.kind === "beachhuts" ||
          d.kind === "ship" ||
          d.kind === "bandstand" ||
          d.kind === "fortunetent" ||
          d.kind === "incaruin" ||
          d.kind === "christstatue" ||
          d.kind === "steppyramid" ||
          d.kind === "burjkhalifa" ||
          d.kind === "alpschalet" ||
          d.kind === "riopalm" ||
          d.kind === "eiffeltower" ||
          d.kind === "bigben" ||
          d.kind === "fairycastle" ||
          d.kind === "dutchwindmill" ||
          d.kind === "bluedome" ||
          d.kind === "tajmahal" ||
          d.kind === "angkortower" ||
          d.kind === "kyotopagoda" ||
          d.kind === "watchtower" ||
          d.kind === "templegate";
        return (
          <ellipse
            key={i}
            cx={d.x + 16 * S * d.scale}
            cy={d.y + 30 * S * d.scale}
            rx={(big ? 95 : 70) * S * d.scale}
            ry={(big ? 30 : 22) * S * d.scale}
            fill="#1C3A26"
            opacity={0.18 * depthFadeAt(d.y)}
          />
        );
      })}
      {/* speckles everywhere */}
      {bg.speckles.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={t.groundDark} opacity={s.o * depthFadeAt(s.y)} />
      ))}
      {bg.speckles2.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={t.groundDark} opacity={s.o * depthFadeAt(s.y)} />
      ))}
      {/* scattered pebbles */}
      {bg.pebbles.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.groundDark} opacity={p.o * depthFadeAt(p.y)} />
      ))}
      {bg.pebbles2.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.groundDark} opacity={p.o * depthFadeAt(p.y)} />
      ))}
      {/* harbour: shells on the sand */}
      {t.id === "harbour" && (
        <g>
          {bg.shells.map((sh, i) => (
            <g key={i} transform={`translate(${sh.x} ${sh.y}) rotate(${sh.rot}) scale(${sh.s})`} opacity={0.85 * depthFadeAt(sh.y)}>
              <ellipse cx="0" cy="0" rx={5 * S} ry={3.5 * S} fill={sh.c} />
              <path d="M-4 1 A5 4 0 0 1 4 1" fill="none" stroke={t.groundDark} strokeWidth={0.9 * S} opacity="0.5" />
            </g>
          ))}
        </g>
      )}
      {/* tajmahal: cypress trees flanking the reflecting pool */}
      {t.id === "tajmahal" && (
        <g>
          {bg.tajCypress.map((c, i) => (
            <g key={i} transform={`translate(${c.x} ${c.y}) scale(${c.s})`} opacity={0.9 * depthFadeAt(c.y)}>
              <ellipse cx="1" cy="1" rx={7 * S} ry={2 * S} fill="#0B2233" opacity="0.12" />
              <ellipse cx="0" cy={-14 * S} rx={5 * S} ry={15 * S} fill={t.farDark} />
              <ellipse cx={-1.5 * S} cy={-16 * S} rx={2 * S} ry={10 * S} fill={t.far} opacity="0.7" />
              <rect x={-1 * S} y={-2 * S} width={2 * S} height={3 * S} fill="#5E4A3A" />
            </g>
          ))}
        </g>
      )}
      {/* greatwall: mountain grass tufts */}
      {t.id === "greatwall" && (
        <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
          {bg.gwTufts.map((u, i) => (
            <path
              key={i}
              d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
              transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
              fill="none"
              opacity={0.55 * depthFadeAt(u.y)}
            />
          ))}
        </g>
      )}
      {/* kyoto: fallen cherry petals + stepping stones */}
      {t.id === "kyoto" && (
        <g>
          {bg.kyoStones.map((st, i) => (
            <g key={i} transform={`translate(${st.x} ${st.y}) rotate(${st.rot})`} opacity={0.9 * depthFadeAt(st.y)}>
              <ellipse cx={2 * S} cy={2 * S} rx={st.rx} ry={st.ry} fill="#0B2233" opacity="0.1" />
              <ellipse cx="0" cy="0" rx={st.rx} ry={st.ry} fill="#B8B2A4" />
              <ellipse cx={-st.rx * 0.2} cy={-st.ry * 0.25} rx={st.rx * 0.5} ry={st.ry * 0.45} fill="#D9CDB2" opacity="0.7" />
            </g>
          ))}
          {bg.kyoPetals.map((p, i) => (
            <path
              key={i}
              d="M0 -4 C3 -1.5 3 1.5 0 4.5 C-3 1.5 -3 -1.5 0 -4 Z"
              transform={`translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.s / 3})`}
              fill={p.c}
              opacity={p.o * depthFadeAt(p.y)}
            />
          ))}
        </g>
      )}
      {/* bali: fallen frangipani blooms */}
      {t.id === "bali" &&
        bg.baliFrangipani.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
        ))}
      {/* angkor: dense jungle tufts */}
      {t.id === "angkor" && (
        <g stroke={t.groundDark} strokeWidth={1.8 * S} strokeLinecap="round">
          {bg.angTufts.map((u, i) => (
            <path
              key={i}
              d="M0 0 L-3.5 -9 M0 0 L0 -11 M0 0 L3.5 -9"
              transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
              fill="none"
              opacity={0.6 * depthFadeAt(u.y)}
            />
          ))}
        </g>
      )}
      {/* market: scattered straw / hay specks */}
      {t.id === "market" && (
        <g stroke="#E8D48F" strokeWidth={1.6 * S} strokeLinecap="round">
          {bg.straw.map((st, i) => (
            <line
              key={i}
              x1={st.x - st.len / 2}
              y1={st.y}
              x2={st.x + st.len / 2}
              y2={st.y}
              opacity={st.o * depthFadeAt(st.y)}
              transform={`rotate(${st.rot} ${st.x} ${st.y})`}
            />
          ))}
        </g>
      )}
      {/* market: woven mats / rugs — under the stalls themselves, plus
          a few standalone ones across the packed earth */}
      {t.id === "market" && (
        <g>
          {stallMats.map((d, i) => (
            <g key={`stall-${i}`} transform={`translate(${d.x} ${d.y + 30 * S * d.scale})`} opacity={0.9 * depthFadeAt(d.y)}>
              <rect x={-75 * S * d.scale} y={-24 * S * d.scale} width={150 * S * d.scale} height={48 * S * d.scale} rx={8 * S} fill={MAT_TONES[i % MAT_TONES.length]} opacity="0.5" />
              <rect x={-67 * S * d.scale} y={-17 * S * d.scale} width={134 * S * d.scale} height={34 * S * d.scale} rx={5 * S} fill="none" stroke="#FFF7E0" strokeWidth={1.6 * S} opacity="0.55" />
              <line x1={-67 * S * d.scale} y1={0} x2={67 * S * d.scale} y2={0} stroke="#FFF7E0" strokeWidth={1.4 * S} opacity="0.4" />
            </g>
          ))}
          {bg.mats.map((m, i) => (
            <g key={i} transform={`translate(${m.x} ${m.y}) rotate(${m.rot})`} opacity={0.9 * depthFadeAt(m.y)}>
              <rect x={-m.w / 2} y={-m.h / 2} width={m.w} height={m.h} rx={8 * S} fill={MAT_TONES[m.tone]} opacity="0.5" />
              <rect x={-m.w / 2 + 8 * S} y={-m.h / 2 + 7 * S} width={m.w - 16 * S} height={m.h - 14 * S} rx={5 * S} fill="none" stroke="#FFF7E0" strokeWidth={1.6 * S} opacity="0.55" />
              <line x1={-m.w / 2 + 8 * S} y1={0} x2={m.w / 2 - 8 * S} y2={0} stroke="#FFF7E0" strokeWidth={1.4 * S} opacity="0.4" />
            </g>
          ))}
        </g>
      )}
      {/* machu: mountain terraces — stone-edged bands stepping down
          the mountainside */}
      {t.id === "machu" && (
        <g>
          {bg.machuTerraces.map((tr, i) => (
            <g key={i}>
              <rect x={tr.x0} y={tr.y} width={tr.x1 - tr.x0} height={tr.h} fill={t.groundDark} opacity={tr.o * depthFadeAt(tr.y)} />
              <rect x={tr.x0} y={tr.y} width={tr.x1 - tr.x0} height={5 * S} fill="#D9C9A8" opacity={0.5 * depthFadeAt(tr.y)} />
              <rect x={tr.x0} y={tr.y + tr.h - 3 * S} width={tr.x1 - tr.x0} height={3 * S} fill={t.groundDark} opacity={0.3 * depthFadeAt(tr.y)} />
            </g>
          ))}
        </g>
      )}
      {/* rio: wind ripples across the beach sand */}
      {t.id === "rio" && (
        <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round" fill="none">
          {bg.sandRipples.map((rp, i) => (
            <path
              key={i}
              d={`M${rp.x - rp.len / 2} ${rp.y} q${rp.len * 0.25} ${-6 * S} ${rp.len * 0.5} 0 t${rp.len * 0.5} 0`}
              opacity={rp.o * depthFadeAt(rp.y)}
              transform={`rotate(${rp.rot} ${rp.x} ${rp.y})`}
            />
          ))}
        </g>
      )}
      {/* chichen: mossy fallen stones + leaf litter on the jungle floor */}
      {t.id === "chichen" && (
        <g>
          {bg.jungleStones.map((st, i) => (
            <g key={i} transform={`translate(${st.x} ${st.y}) rotate(${st.rot})`} opacity={st.o * depthFadeAt(st.y)}>
              <rect x={-st.w / 2} y={-st.h / 2} width={st.w} height={st.h} rx={4 * S} fill="#B8A88F" />
              <rect x={-st.w / 2} y={-st.h / 2} width={st.w} height={st.h * 0.4} rx={4 * S} fill={t.leaf} opacity="0.55" />
              <rect x={-st.w / 2} y={-st.h / 2} width={3 * S} height={st.h} fill="#FFFFFF" opacity="0.2" />
            </g>
          ))}
          {bg.leafLitter.map((lf, i) => (
            <ellipse
              key={`l${i}`}
              cx={lf.x}
              cy={lf.y}
              rx={lf.s}
              ry={lf.s * 0.55}
              fill={lf.c}
              opacity={0.7 * depthFadeAt(lf.y)}
              transform={`rotate(${lf.rot} ${lf.x} ${lf.y})`}
            />
          ))}
        </g>
      )}
      {/* burj: soft desert dune swells */}
      {t.id === "burj" && (
        <g>
          {bg.dunes.map((dn, i) => (
            <g key={i}>
              <ellipse cx={dn.x} cy={dn.y} rx={dn.rx} ry={dn.ry} fill={tones[3]} opacity={dn.o * depthFadeAt(dn.y)} />
              <path
                d={`M${dn.x - dn.rx * 0.8} ${dn.y} Q${dn.x} ${dn.y - dn.ry * 1.4} ${dn.x + dn.rx * 0.8} ${dn.y}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={2 * S}
                opacity={0.25 * depthFadeAt(dn.y)}
              />
            </g>
          ))}
        </g>
      )}
      {/* alps: soft snowdrifts + sparkling snow crystals */}
      {t.id === "alps" && (
        <g>
          {bg.alpsSnowDrifts.map((dr, i) => (
            <g key={i}>
              <ellipse cx={dr.x} cy={dr.y + 6 * S} rx={dr.rx} ry={dr.ry} fill={t.groundDark} opacity={0.2 * depthFadeAt(dr.y)} />
              <ellipse cx={dr.x} cy={dr.y} rx={dr.rx} ry={dr.ry} fill="#FFFFFF" opacity={dr.o * depthFadeAt(dr.y)} />
              <ellipse cx={dr.x - dr.rx * 0.3} cy={dr.y - dr.ry * 0.3} rx={dr.rx * 0.4} ry={dr.ry * 0.4} fill="#FFFFFF" opacity={0.5 * depthFadeAt(dr.y)} />
            </g>
          ))}
          {bg.alpsSnowSparkles.map((sp, i) => (
            <circle key={`s${i}`} cx={sp.x} cy={sp.y} r={sp.s} fill="#FFFFFF" opacity={sp.o * depthFadeAt(sp.y)} />
          ))}
        </g>
      )}
      {/* sagrada: scattered broken-tile mosaic dots in Gaudi colours */}
      {t.id === "sagrada" && (
        <g>
          {bg.sagradaMosaic.map((m, i) => (
            <rect
              key={i}
              x={m.x - m.s / 2}
              y={m.y - m.s / 2}
              width={m.s}
              height={m.s}
              rx={1.5 * S}
              fill={m.c}
              opacity={0.75 * depthFadeAt(m.y)}
              transform={`rotate(${m.rot} ${m.x} ${m.y})`}
            />
          ))}
        </g>
      )}
      {/* banff: turquoise shoreline washes + grey boulders */}
      {t.id === "banff" && (
        <g>
          {bg.banffShore.map((w, i) => (
            <g key={i}>
              <ellipse cx={w.x} cy={w.y} rx={w.rx} ry={w.ry} fill={t.water} opacity={w.o * depthFadeAt(w.y)} />
              <ellipse cx={w.x - w.rx * 0.25} cy={w.y - w.ry * 0.3} rx={w.rx * 0.35} ry={w.ry * 0.35} fill="#FFFFFF" opacity={0.22 * depthFadeAt(w.y)} />
            </g>
          ))}
          {bg.banffRocks.map((r, i) => (
            <g key={i}>
              <ellipse cx={r.x} cy={r.y} rx={r.rx} ry={r.ry} fill="#8A9199" opacity={r.o * depthFadeAt(r.y)} />
              <ellipse cx={r.x - r.rx * 0.25} cy={r.y - r.ry * 0.3} rx={r.rx * 0.4} ry={r.ry * 0.4} fill="#FFFFFF" opacity={0.2 * depthFadeAt(r.y)} />
            </g>
          ))}
        </g>
      )}
      {/* grandpalace: gold tile dots + green lawn rectangles */}
      {t.id === "grandpalace" && (
        <g>
          {bg.palaceLawns.map((l, i) => (
            <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.rot})`} opacity={0.85 * depthFadeAt(l.y)}>
              <rect x={-l.w / 2} y={-l.h / 2} width={l.w} height={l.h} rx={8 * S} fill={t.leaf} opacity="0.45" />
              <rect x={-l.w / 2 + 6 * S} y={-l.h / 2 + 6 * S} width={l.w - 12 * S} height={l.h - 12 * S} rx={5 * S} fill="none" stroke="#D4A017" strokeWidth={1.6 * S} opacity="0.6" />
            </g>
          ))}
          {bg.palaceGold.map((g, i) => (
            <circle key={i} cx={g.x} cy={g.y} r={g.s} fill="#D4A017" opacity={g.o * depthFadeAt(g.y)} />
          ))}
        </g>
      )}
      {/* halong: emerald water bands across the shore + ripple arcs */}
      {t.id === "halong" && (
        <g>
          {bg.halongWater.map((w, i) => (
            <g key={i}>
              <ellipse cx={w.x} cy={w.y} rx={w.rx} ry={w.ry} fill={t.water} opacity={w.o * depthFadeAt(w.y)} />
              <ellipse cx={w.x - w.rx * 0.25} cy={w.y - w.ry * 0.3} rx={w.rx * 0.35} ry={w.ry * 0.35} fill="#FFFFFF" opacity={0.2 * depthFadeAt(w.y)} />
            </g>
          ))}
          <g fill="none" stroke="#FFFFFF" strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.halongRipples.map((r, i) => (
              <path
                key={i}
                d={`M${r.x - r.len / 2} ${r.y} q${r.len / 4} ${-4 * S} ${r.len / 2} 0 t${r.len / 2} 0`}
                opacity={r.o * depthFadeAt(r.y)}
              />
            ))}
          </g>
        </g>
      )}
      {/* gyeongbokgung: fallen cherry-blossom petals + stepping stones */}
      {t.id === "gyeongbokgung" && (
        <g>
          {bg.palaceStones.map((s, i) => (
            <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill="#9AA5AD" opacity={s.o * depthFadeAt(s.y)} transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
          ))}
          {bg.palacePetals.map((p, i) => (
            <ellipse
              key={i}
              cx={p.x}
              cy={p.y}
              rx={p.s}
              ry={p.s * 0.55}
              fill={p.c}
              opacity={0.85 * depthFadeAt(p.y)}
              transform={`rotate(${p.rot} ${p.x} ${p.y})`}
            />
          ))}
        </g>
      )}
      {/* milford: rainforest fern tufts + dark rain pools */}
      {t.id === "milford" && (
        <g>
          {bg.milfordPools.map((p, i) => (
            <g key={i}>
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.waterDark} opacity={0.55 * depthFadeAt(p.y)} />
              <ellipse cx={p.x - p.rx * 0.25} cy={p.y - p.ry * 0.3} rx={p.rx * 0.35} ry={p.ry * 0.3} fill="#FFFFFF" opacity={0.2 * depthFadeAt(p.y)} />
            </g>
          ))}
          <g stroke={t.leafDark} strokeWidth={1.8 * S} strokeLinecap="round">
            {bg.milfordFerns.map((f, i) => (
              <path
                key={i}
                d="M0 0 Q-5 -8 -9 -10 M0 0 Q0 -9 0 -12 M0 0 Q5 -8 9 -10 M0 0 Q-3 -6 -6 -7 M0 0 Q3 -6 6 -7"
                transform={`translate(${f.x} ${f.y}) rotate(${f.rot}) scale(${f.s})`}
                fill="none"
                opacity={0.6 * depthFadeAt(f.y)}
              />
            ))}
          </g>
        </g>
      )}
      {/* flower beds: soft soil patch with a cluster of blooms */}
      {t.id !== "harbour" &&
        bg.flowerBeds.map((b, i) => (
          <g key={i}>
            {/* wet-paint bleed around the bed */}
            <ellipse cx={b.x} cy={b.y} rx={b.rx + 22 * S} ry={b.ry + 12 * S} fill={t.groundDark} opacity={0.1 * depthFadeAt(b.y)} />
            <ellipse cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill={t.groundDark} opacity={0.28 * depthFadeAt(b.y)} />
            {b.dots.map((d, j) => (
              <circle
                key={j}
                cx={b.x + d.dx * b.rx * 0.85}
                cy={b.y + d.dy * b.ry * 0.8}
                r={2.8 * S}
                fill={d.c}
                opacity={0.9 * depthFadeAt(b.y)}
              />
            ))}
          </g>
        ))}
      {/* tigersnest: grey boulders + tiny alpine blooms on the meadow */}
      {t.id === "tigersnest" && (
        <g>
          {bg.tigersnestRocks.map((r, i) => (
            <g key={i} transform={`translate(${r.x} ${r.y}) rotate(${r.rot})`} opacity={r.o * depthFadeAt(r.y)}>
              <ellipse cx={3 * S} cy={2 * S} rx={r.rx} ry={r.ry} fill="#0B2233" opacity="0.12" />
              <ellipse cx="0" cy="0" rx={r.rx} ry={r.ry} fill="#9AA5AD" />
              <ellipse cx={-r.rx * 0.3} cy={-r.ry * 0.35} rx={r.rx * 0.45} ry={r.ry * 0.4} fill="#C7CDD2" opacity="0.8" />
            </g>
          ))}
          {bg.tigersnestBlooms.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* sigiriya: royal-garden pools with lilies + jungle leaf litter */}
      {t.id === "sigiriya" && (
        <g>
          {bg.sigiriyaPools.map((p, i) => (
            <g key={i}>
              <ellipse cx={p.x} cy={p.y} rx={p.rx + 24 * S} ry={p.ry + 14 * S} fill={t.water} opacity={0.14 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx + 5 * S} ry={p.ry + 4 * S} fill="#FFFFFF" opacity={0.3 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.water} opacity={0.9 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="none" stroke={t.waterDark} strokeWidth={1.6 * S} opacity={0.5 * depthFadeAt(p.y)} />
              {p.lilies.map((l, j) => (
                <g key={j}>
                  <circle cx={p.x + l.dx * p.rx * 0.85} cy={p.y + l.dy * p.ry * 0.8} r={l.r} fill={t.leaf} opacity={0.9 * depthFadeAt(p.y)} />
                  {l.bloom && (
                    <circle cx={p.x + l.dx * p.rx * 0.85} cy={p.y + l.dy * p.ry * 0.8} r={l.r * 0.45} fill="#E87AA0" opacity={0.95 * depthFadeAt(p.y)} />
                  )}
                </g>
              ))}
            </g>
          ))}
          <g stroke={t.groundDark} strokeWidth={1.8 * S} strokeLinecap="round">
            {bg.sigiriyaLeaves.map((l, i) => (
              <line
                key={i}
                x1={l.x - l.len / 2}
                y1={l.y}
                x2={l.x + l.len / 2}
                y2={l.y}
                opacity={l.o * depthFadeAt(l.y)}
                transform={`rotate(${l.rot} ${l.x} ${l.y})`}
              />
            ))}
          </g>
        </g>
      )}
      {/* bagan: dry golden grass tufts + old brick rubble on the plains */}
      {t.id === "bagan" && (
        <g>
          <g stroke="#A8844C" strokeWidth={1.7 * S} strokeLinecap="round">
            {bg.baganTufts.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.5 * depthFadeAt(u.y)}
              />
            ))}
          </g>
          {bg.baganRubble.map((r, i) => (
            <ellipse
              key={i}
              cx={r.x}
              cy={r.y}
              rx={r.rx}
              ry={r.ry}
              fill="#96543F"
              opacity={r.o * depthFadeAt(r.y)}
              transform={`rotate(${r.rot} ${r.x} ${r.y})`}
            />
          ))}
        </g>
      )}
      {/* mara: tall golden savanna grass + red-earth patches */}
      {t.id === "mara" && (
        <g>
          {bg.maraEarth.map((e, i) => (
            <ellipse key={i} cx={e.x} cy={e.y} rx={e.rx} ry={e.ry} fill="#A8542E" opacity={e.o * depthFadeAt(e.y)} />
          ))}
          <g stroke="#D9C67E" strokeWidth={1.8 * S} strokeLinecap="round">
            {bg.maraTufts.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3.5 -9 M0 0 L0 -10 M0 0 L3.5 -9"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
          </g>
        </g>
      )}
      {/* iguazu: wooden boardwalk bands + fern fronds + low mist */}
      {t.id === "iguazu" && (
        <g>
          {bg.iguazuBoardwalks.map((b, i) => {
            const plankH = 15 * S;
            const rows = Math.max(2, Math.floor(b.h / plankH));
            return (
              <g key={i}>
                {/* boardwalk bed */}
                <rect x={b.x0} y={b.y} width={b.x1 - b.x0} height={b.h} rx={6 * S} fill={t.path} opacity="0.55" />
                {/* plank seams — softer in the distance, crisper up front */}
                <g stroke={t.groundDark} strokeWidth={1.6 * S} opacity={0.35 * depthFadeAt(b.y)}>
                  {Array.from({ length: rows + 1 }, (_, r) => (
                    <line key={r} x1={b.x0} y1={b.y + r * plankH} x2={b.x1} y2={b.y + r * plankH} />
                  ))}
                </g>
                {/* staggered plank end-joints */}
                <g stroke={t.groundDark} strokeWidth={1.4 * S} opacity={0.3 * depthFadeAt(b.y)}>
                  {Array.from({ length: rows }, (_, r) =>
                    Array.from({ length: Math.ceil((b.x1 - b.x0) / (150 * S)) }, (_, j) => {
                      const jx = b.x0 + (j + (r % 2 === 0 ? 0.5 : 0)) * 150 * S;
                      if (jx <= b.x0 || jx >= b.x1) return null;
                      return <line key={`${r}-${j}`} x1={jx} y1={b.y + r * plankH} x2={jx} y2={b.y + (r + 1) * plankH} />;
                    })
                  )}
                </g>
                {/* railing along the top edge of the walkway */}
                <line x1={b.x0} y1={b.y - 6 * S} x2={b.x1} y2={b.y - 6 * S} stroke={t.groundDark} strokeWidth={2 * S} opacity={0.4 * depthFadeAt(b.y)} strokeLinecap="round" />
              </g>
            );
          })}
          <g stroke={t.leaf} strokeWidth={1.6 * S} strokeLinecap="round" fill="none">
            {bg.iguazuFerns.map((f, i) => (
              <path
                key={i}
                d="M0 0 Q-5 -6 -8 -3 M0 0 Q0 -8 1 -9 M0 0 Q5 -6 8 -3"
                transform={`translate(${f.x} ${f.y}) rotate(${f.rot}) scale(${f.s})`}
                opacity={0.55 * depthFadeAt(f.y)}
              />
            ))}
          </g>
          {bg.iguazuMist.map((m, i) => (
            <ellipse key={i} cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} fill="#FFFFFF" opacity={m.o * depthFadeAt(m.y)} />
          ))}
        </g>
      )}
      {/* park: ponds — soft blue ellipses with a light rim */}
      {t.id === "park" &&
        bg.ponds.map((p, i) => (
          <g key={i}>
            {/* wet-paint bleed: water colour spilling past the rim */}
            <ellipse cx={p.x} cy={p.y} rx={p.rx + 30 * S} ry={p.ry + 18 * S} fill={t.water} opacity={0.16 * depthFadeAt(p.y)} />
            <ellipse cx={p.x} cy={p.y} rx={p.rx + 6 * S} ry={p.ry + 5 * S} fill="#FFFFFF" opacity={0.35 * depthFadeAt(p.y)} />
            <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.water} opacity={0.9 * depthFadeAt(p.y)} />
            <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="none" stroke={t.waterDark} strokeWidth={1.6 * S} opacity={0.5 * depthFadeAt(p.y)} />
            <ellipse cx={p.x - p.rx * 0.3} cy={p.y - p.ry * 0.35} rx={p.rx * 0.35} ry={p.ry * 0.3} fill="#FFFFFF" opacity={0.28 * depthFadeAt(p.y)} />
          </g>
        ))}
      {/* park: grass tufts + tiny flowers */}
      {t.id === "park" && (
        <g>
          <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.tufts.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
            {bg.tuftsDense.map((u, i) => (
              <path
                key={`d${i}`}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
          </g>
          {bg.dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={2.6 * S} fill={d.c} opacity={0.8 * depthFadeAt(d.y)} />
          ))}
          {bg.flowers.map((f, i) => (
            <circle key={`f${i}`} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* eiffel: formal flower rings + lawn tufts + scattered blooms */}
      {t.id === "eiffel" && (
        <g>
          {bg.eiffelRings.map((rg, i) => (
            <g key={i}>
              <ellipse cx={rg.x} cy={rg.y} rx={rg.r + 14 * S} ry={rg.r * 0.55 + 8 * S} fill={t.groundDark} opacity={0.14 * depthFadeAt(rg.y)} />
              <ellipse cx={rg.x} cy={rg.y} rx={rg.r} ry={rg.r * 0.55} fill={t.groundDark} opacity={0.26 * depthFadeAt(rg.y)} />
              {rg.dots.map((d, j) => (
                <circle
                  key={j}
                  cx={rg.x + Math.cos(d.a) * rg.r * 0.82}
                  cy={rg.y + Math.sin(d.a) * rg.r * 0.42}
                  r={3 * S}
                  fill={d.c}
                  opacity={0.9 * depthFadeAt(rg.y)}
                />
              ))}
              <circle cx={rg.x} cy={rg.y} r={4 * S} fill="#FFFFFF" opacity={0.85 * depthFadeAt(rg.y)} />
            </g>
          ))}
          <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.tuftsDense.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
          </g>
          {bg.flowers.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* bigben: London paving + scattered blooms */}
      {t.id === "bigben" && (
        <g>
          {bg.slabs.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={8 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
          {bg.flowers.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.8 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* neuschwanstein: alpine boulders + meadow tufts + blooms */}
      {t.id === "neuschwanstein" && (
        <g>
          {bg.alpineRocks.map((rk, i) => (
            <g key={i} transform={`translate(${rk.x} ${rk.y}) rotate(${rk.rot})`} opacity={rk.o * depthFadeAt(rk.y)}>
              <ellipse cx={2 * S} cy={2 * S} rx={rk.rx} ry={rk.ry} fill="#0B2233" opacity="0.1" />
              <ellipse cx="0" cy="0" rx={rk.rx} ry={rk.ry} fill="#8A9BA8" />
              <ellipse cx={-rk.rx * 0.25} cy={-rk.ry * 0.3} rx={rk.rx * 0.5} ry={rk.ry * 0.45} fill="#B8C4CC" opacity="0.8" />
              <ellipse cx={rk.rx * 0.3} cy={rk.ry * 0.35} rx={rk.rx * 0.4} ry={rk.ry * 0.35} fill="#6E7E8C" opacity="0.6" />
            </g>
          ))}
          <g stroke={t.groundDark} strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.tuftsDense.map((u, i) => (
              <path
                key={i}
                d="M0 0 L-3 -7 M0 0 L0 -8 M0 0 L3 -7"
                transform={`translate(${u.x} ${u.y}) rotate(${u.rot}) scale(${u.s})`}
                fill="none"
                opacity={0.55 * depthFadeAt(u.y)}
              />
            ))}
          </g>
          {bg.flowers.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* amsterdam: canal-side paving + tulip beds */}
      {t.id === "amsterdam" && (
        <g>
          {bg.slabs.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={8 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
          {bg.tulipBeds.map((b, i) => (
            <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.rot})`} opacity={0.95 * depthFadeAt(b.y)}>
              <ellipse cx="0" cy="0" rx={b.w / 2 + 12 * S} ry={b.h / 2 + 8 * S} fill={t.groundDark} opacity="0.14" />
              <ellipse cx="0" cy="0" rx={b.w / 2} ry={b.h / 2} fill={t.groundDark} opacity="0.3" />
              {b.tulips.map((tp, j) => (
                <g key={j}>
                  <line
                    x1={(tp.dx * b.w) / 2 * 0.85}
                    y1={(tp.dy * b.h) / 2 * 0.8 + 5 * S}
                    x2={(tp.dx * b.w) / 2 * 0.85}
                    y2={(tp.dy * b.h) / 2 * 0.8 - 2 * S}
                    stroke={t.leafDark}
                    strokeWidth={1.4 * S}
                  />
                  <path
                    d={`M${(tp.dx * b.w) / 2 * 0.85 - 3.4 * S} ${(tp.dy * b.h) / 2 * 0.8 - 2 * S} L${(tp.dx * b.w) / 2 * 0.85 - 3.4 * S} ${(tp.dy * b.h) / 2 * 0.8 - 8 * S} L${(tp.dx * b.w) / 2 * 0.85 - 1.7 * S} ${(tp.dy * b.h) / 2 * 0.8 - 5.5 * S} L${(tp.dx * b.w) / 2 * 0.85} ${(tp.dy * b.h) / 2 * 0.8 - 8 * S} L${(tp.dx * b.w) / 2 * 0.85 + 1.7 * S} ${(tp.dy * b.h) / 2 * 0.8 - 5.5 * S} L${(tp.dx * b.w) / 2 * 0.85 + 3.4 * S} ${(tp.dy * b.h) / 2 * 0.8 - 8 * S} L${(tp.dx * b.w) / 2 * 0.85 + 3.4 * S} ${(tp.dy * b.h) / 2 * 0.8 - 2 * S} Z`}
                    fill={tp.c}
                  />
                </g>
              ))}
            </g>
          ))}
        </g>
      )}
      {/* santorini: whitewashed stone paving + blue pots */}
      {t.id === "santorini" && (
        <g>
          {bg.slabs.map((sl, i) => (
            <rect
              key={i}
              x={sl.x - sl.w / 2}
              y={sl.y - sl.h / 2}
              width={sl.w}
              height={sl.h}
              rx={8 * S}
              fill={tones[sl.tone]}
              opacity={sl.o * depthFadeAt(sl.y)}
              transform={`rotate(${sl.rot} ${sl.x} ${sl.y})`}
            />
          ))}
          {bg.santoriniPots.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.s})`} opacity={0.9 * depthFadeAt(p.y)}>
              <ellipse cx={2 * S} cy={2 * S} rx={7 * S} ry={2.5 * S} fill="#0B2233" opacity="0.1" />
              <path d={`M${-6 * S} ${-8 * S} L${6 * S} ${-8 * S} L${4 * S} ${2 * S} L${-4 * S} ${2 * S} Z`} fill="#2E6FB4" />
              <path d={`M${2 * S} ${-8 * S} L${6 * S} ${-8 * S} L${4 * S} ${2 * S} L${2 * S} ${2 * S} Z`} fill="#245A94" opacity="0.7" />
              <rect x={-7 * S} y={-10 * S} width={14 * S} height={2.6 * S} rx={1 * S} fill="#3E7FC2" />
              <g stroke={t.leafDark} strokeWidth={1.4 * S} strokeLinecap="round">
                <path d={`M${-3 * S} ${-10 * S} L${-5 * S} ${-16 * S} M0 ${-10 * S} L0 ${-17 * S} M${3 * S} ${-10 * S} L${5 * S} ${-16 * S}`} fill="none" />
              </g>
              <g fill="#E87AA0">
                <circle cx={-5 * S} cy={-17 * S} r={2.4 * S} />
                <circle cx={0} cy={-18 * S} r={2.4 * S} />
                <circle cx={5 * S} cy={-17 * S} r={2.4 * S} />
              </g>
            </g>
          ))}
        </g>
      )}
      {/* bluelagoon: milky geothermal pools + dark lava rocks */}
      {t.id === "bluelagoon" && (
        <g>
          {bg.lagoonPuddles.map((p, i) => (
            <g key={i}>
              {/* dark rock rim + milky-blue water */}
              <ellipse cx={p.x} cy={p.y} rx={p.rx + 10 * S} ry={p.ry + 7 * S} fill={t.farDark} opacity={0.5 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.water} opacity={0.9 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="none" stroke={t.waterDark} strokeWidth={1.6 * S} opacity={0.5 * depthFadeAt(p.y)} />
              <ellipse cx={p.x - p.rx * 0.3} cy={p.y - p.ry * 0.35} rx={p.rx * 0.35} ry={p.ry * 0.3} fill="#FFFFFF" opacity={0.28 * depthFadeAt(p.y)} />
            </g>
          ))}
          {bg.lagoonRocks.map((r, i) => (
            <ellipse
              key={i}
              cx={r.x}
              cy={r.y}
              rx={r.rx}
              ry={r.ry}
              fill={r.dark ? "#454D4A" : "#5A6360"}
              opacity={r.o * depthFadeAt(r.y)}
              transform={`rotate(${r.rot} ${r.x} ${r.y})`}
            />
          ))}
        </g>
      )}
      {/* geiranger: grey boulders + wildflowers in the meadow */}
      {t.id === "geiranger" && (
        <g>
          {bg.fjordBoulders.map((b, i) => (
            <g key={i}>
              <ellipse cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill="#7A7568" opacity={b.o * depthFadeAt(b.y)} />
              {/* sunlit top-left edge */}
              <ellipse cx={b.x - b.rx * 0.25} cy={b.y - b.ry * 0.3} rx={b.rx * 0.45} ry={b.ry * 0.4} fill="#9A958A" opacity={b.o * 0.8 * depthFadeAt(b.y)} />
            </g>
          ))}
          {bg.fjordWildflowers.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.85 * depthFadeAt(f.y)} />
          ))}
        </g>
      )}
      {/* lapland: soft snow drifts + tiny sparkles on the snow */}
      {t.id === "lapland" && (
        <g>
          {bg.snowDrifts.map((d, i) => (
            <ellipse key={i} cx={d.x} cy={d.y} rx={d.rx} ry={d.ry} fill={d.shade ? "#DCE8EF" : "#FFFFFF"} opacity={d.o * depthFadeAt(d.y)} />
          ))}
          {bg.snowSparkles.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#FFFFFF" opacity={s.o * depthFadeAt(s.y)} />
          ))}
        </g>
      )}
      {/* nyhavn: cobbled quay — small stones in a jittered grid,
          growing toward the foreground like the square's slabs */}
      {t.id === "nyhavn" && (
        <g>
          {bg.cobbles.map((c, i) => (
            <rect
              key={i}
              x={c.x - c.w / 2}
              y={c.y - c.h / 2}
              width={c.w}
              height={c.h}
              rx={6 * S}
              fill={tones[c.tone]}
              opacity={c.o * depthFadeAt(c.y)}
              transform={`rotate(${c.rot} ${c.x} ${c.y})`}
            />
          ))}
        </g>
      )}
      {/* hallstatt: lake pools + sparkles on the water */}
      {t.id === "hallstatt" && (
        <g>
          {bg.hallstattPools.map((p, i) => (
            <g key={i}>
              {/* wet-paint bleed: water colour spilling past the rim */}
              <ellipse cx={p.x} cy={p.y} rx={p.rx + 30 * S} ry={p.ry + 18 * S} fill={t.water} opacity={0.16 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx + 6 * S} ry={p.ry + 5 * S} fill="#FFFFFF" opacity={0.35 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={t.water} opacity={0.9 * depthFadeAt(p.y)} />
              <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="none" stroke={t.waterDark} strokeWidth={1.6 * S} opacity={0.5 * depthFadeAt(p.y)} />
              <ellipse cx={p.x - p.rx * 0.3} cy={p.y - p.ry * 0.35} rx={p.rx * 0.35} ry={p.ry * 0.3} fill="#FFFFFF" opacity={0.28 * depthFadeAt(p.y)} />
            </g>
          ))}
          <g stroke="#FFFFFF" strokeWidth={1.6 * S} strokeLinecap="round">
            {bg.hallstattSparkles.map((s, i) => (
              <line key={i} x1={s.x - s.len / 2} y1={s.y} x2={s.x + s.len / 2} y2={s.y} opacity={s.o * depthFadeAt(s.y)} />
            ))}
          </g>
        </g>
      )}
      {/* square / market: scattered small flowers too (not just park) */}
      {(t.id === "square" || t.id === "market") &&
        bg.flowers.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.c} opacity={0.8 * depthFadeAt(f.y)} />
        ))}

      {/* ground haze: the far ground (texture, paths, grids) fades
          pale toward the horizon, like the distant band above it */}
      <rect y={horizon} width={WORLD_W} height={220 * S} fill="url(#otto-mid)" />

      {/* soft depth shading at the bottom + vignette */}
      <rect y={horizon} width={WORLD_W} height={WORLD_H - horizon} fill="url(#otto-shade)" />
      {/* paper grain over the whole picture — the watercolour-paper feel */}
      {bg.grain.map((g, i) => (
        <circle key={i} cx={g.x} cy={g.y} r={g.s} fill={g.light ? "#FFFFFF" : "#0B2233"} opacity={g.o} />
      ))}
      <rect width={WORLD_W} height={WORLD_H} fill="url(#otto-vignette)" />
    </svg>
  );
}

/* ---------- Otto's portrait + outfit checklist ---------- */

/** "a" or "an" for a species name ("a fox", "an owl"). */
function articleFor(word: string): string {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

/** The target figure rendered big and front-on, standing on a small
    green oval — the same AnimalFigure as in the scene, so the
    portrait matches the in-scene Otto exactly (same species, scarf,
    hat, top and carried item). */
function OttoPortrait({
  fig,
  size,
  idSuffix,
}: {
  fig: OttoFigure;
  size: number;
  idSuffix: string;
}) {
  return (
    <span
      className="relative inline-block align-bottom"
      style={{ width: size, height: (size * 84) / 64 + size * 0.08 }}
      aria-hidden="true"
    >
      {/* little grass oval under Otto's feet */}
      <span
        className="absolute bottom-0 left-1/2 block h-[13%] w-[96%] -translate-x-1/2 rounded-[50%] shadow-[inset_0_-2px_4px_rgba(0,0,0,0.18)]"
        style={{
          background:
            "radial-gradient(ellipse at center, #8FCB7E 0%, #5FA85C 70%, #4E8F4B 100%)",
        }}
      />
      <span className="relative block">
        <AnimalFigure fig={fig} size={size} idSuffix={idSuffix} />
      </span>
    </span>
  );
}

/** Otto's outfit as a checklist — one line per piece, each with a
    coloured square in the piece's colour (the carried item gets an
    empty outlined square). */
/* F-mobile: `compact` renders the checklist as a 2-column grid on
   narrow screens (ready screen only) so START fits above the fold. */
function OttoChecklist({ fig, compact }: { fig: OttoFigure; compact?: boolean }) {
  const scarf = colourByName(fig.scarfColour);
  const hat = colourByName(fig.hatColour);
  const top = colourByName(fig.topColour);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const rows: { swatch: string | null; text: string }[] = [
    { swatch: scarf.hex, text: `${cap(fig.scarfColour)} ${fig.scarfPattern} scarf` },
    { swatch: hat.hex, text: `${cap(fig.hatColour)} ${hatLabel(fig.hatType)}` },
    { swatch: top.hex, text: `${cap(fig.topColour)} top` },
    { swatch: null, text: `Carrying ${itemLabel(fig.item)}` },
  ];
  return (
    <ul
      className={
        compact
          ? "mx-auto mt-3 grid max-w-xs grid-cols-2 gap-x-3 gap-y-1.5 text-left sm:mt-4 sm:block sm:space-y-2"
          : "mx-auto mt-4 max-w-xs space-y-2 text-left"
      }
    >
      {rows.map((r) => (
        <li
          key={r.text}
          className={`flex items-center gap-2 font-game-ui font-bold leading-snug text-white sm:gap-3 ${
            compact ? "text-[13px] sm:text-[15px]" : "text-[15px]"
          }`}
        >
          <span
            className="h-4 w-4 shrink-0 rounded-[5px] border border-white/30 sm:h-5 sm:w-5"
            style={{ background: r.swatch ?? "transparent" }}
            aria-hidden="true"
          />
          {r.text}
        </li>
      ))}
    </ul>
  );
}

/* ---------- small UI pieces ---------- */

function OttoButton({
  children,
  onClick,
  disabled,
  variant = "primary",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "dark" | "ghost";
  className?: string;
}) {
  const base =
    "inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-6 font-game-ui text-sm font-extrabold tracking-wide transition-all disabled:opacity-50";
  const styles =
    variant === "primary"
      ? "bg-[#D61F4D]/90 text-white shadow-[0_8px_30px_rgba(214,31,77,0.45)] hover:bg-[#D61F4D] active:scale-[0.98]"
      : variant === "dark"
        ? "border-2 border-[#0B2233] bg-gradient-to-b from-[#1B425F] to-[#0F2A3F] text-white shadow-[0_3px_0_0_#0B2233,0_10px_22px_rgba(11,34,51,0.30)] hover:brightness-125 active:translate-y-0.5 active:shadow-[0_1px_0_0_#0B2233]"
        : "game-glass hover:bg-[rgba(8,28,44,0.75)] active:scale-[0.98]";
  return (
    <button type="button" disabled={disabled} onClick={onClick} style={variant === "ghost" ? { color: "#7DE9F7" } : undefined} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
}

/* ============================================================ */

interface View {
  k: number;
  x: number;
  y: number;
}

/** zoom limits: the world never shrinks below a tenth of its size
    (small enough that "show the whole picture" fits any screen)
    or grows past 3x */
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
/* a hint patch stays visible for 15 seconds, then the scene returns
   to normal (the hint itself is still spent and still costs +60s) */
const HINT_DURATION_MS = 15000;

/* ---------- minimap: the whole world, small, with a viewport frame ---------- */

/** The static map picture — sky, ground, path and one dot per figure.
    Memoized: the scene never changes mid-game, so this renders once
    even while the viewport frame moves on every pan. */
const MinimapScene = memo(function MinimapScene({ scene }: { scene: OttoScene }) {
  const t = scene.theme;
  const horizon = WORLD_H * 0.3;
  return (
    <svg
      viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
      className="absolute inset-0 block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="otto-map-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.skyTop} />
          <stop offset="100%" stopColor={t.skyBottom} />
        </linearGradient>
      </defs>
      <rect width={WORLD_W} height={horizon} fill="url(#otto-map-sky)" />
      <rect y={horizon} width={WORLD_W} height={WORLD_H - horizon} fill={t.ground} />
      <rect y={WORLD_H * 0.46} width={WORLD_W} height={WORLD_H * 0.09} fill={t.path} opacity="0.9" />
      {scene.figures.map((f) => (
        <circle key={f.id} cx={f.x} cy={f.y} r={26} fill="#0B2233" opacity="0.5" />
      ))}
    </svg>
  );
});

function Minimap({
  scene,
  view,
  vw,
  vh,
  onJump,
}: {
  scene: OttoScene;
  view: View;
  vw: number;
  vh: number;
  onJump: (wx: number, wy: number) => void;
}) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const jumpFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = mapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const wx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const wy = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    onJump(wx, wy);
  };

  // the visible slice of the world, in world coords
  const rx = Math.max(0, Math.min(WORLD_W, -view.x / view.k));
  const ry = Math.max(0, Math.min(WORLD_H, -view.y / view.k));
  const rw = Math.max(0, Math.min(WORLD_W - rx, vw / view.k));
  const rh = Math.max(0, Math.min(WORLD_H - ry, vh / view.k));

  return (
    <div
      ref={mapRef}
      data-ui-control
      title="Tap the map to jump to that part of the scene"
      className="game-glass relative w-[118px] cursor-pointer overflow-hidden rounded-lg sm:w-[168px]"
      style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}`, touchAction: "none" }}
      onPointerDown={(e) => {
        e.stopPropagation();
        draggingRef.current = true;
        mapRef.current?.setPointerCapture(e.pointerId);
        jumpFromEvent(e);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) jumpFromEvent(e);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <MinimapScene scene={scene} />
      {/* viewport frame — moves as the player pans and zooms */}
      <svg
        viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
        className="pointer-events-none absolute inset-0 block h-full w-full"
        aria-hidden="true"
      >
        <rect
          x={rx}
          y={ry}
          width={rw}
          height={rh}
          fill="rgba(255,255,255,0.14)"
          stroke="#FFFFFF"
          strokeWidth={26}
        />
      </svg>
    </div>
  );
}

/* LCP shell handoff (see src/components/site/ReadyShell.tsx): the
   page renders a static ready shell in the SSR HTML and mounts this
   game invisibly behind it. `onBootComplete` fires once the boot
   resolves (ready, locked, or a resumed search) so the shell can
   swap out; `startRequest` is a nonce the shell bumps when its
   START button is tapped before boot finishes — the game then
   starts itself as soon as it reaches ready. Both optional. */
function OttoGameInner({
  onBootComplete,
  startRequest,
}: {
  onBootComplete?: (phase: "ready" | "locked" | "searching") => void;
  startRequest?: number;
}) {
  const [phase, setPhase] = useState<Phase>("boot");
  const [dateKey, setDateKey] = useState("");
  const [scene, setScene] = useState<OttoScene | null>(null);
  const [record, setRecord] = useState<OttoRecord | null>(null);
  const [stats, setStats] = useState<OttoStats>({ played: 0, found: 0 });
  const [bestMs, setBestMs] = useState<number | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [findStreak, setFindStreak] = useState(0);
  const [shareText, setShareText] = useState("");

  const [wrongTaps, setWrongTaps] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [patch, setPatch] = useState<{ cx: number; cy: number; r: number } | null>(null);
  const [flash, setFlash] = useState<{ id: number; kind: "wrong" | "found"; key: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /* Fun pass: toasts have a tone — red for penalties, blue for the
     search-milestone encouragements, so a cheer never looks like a
     punishment. */
  const [toastTone, setToastTone] = useState<"bad" | "good">("bad");
  const [nowMs, setNowMs] = useState(0);
  const [searchMs, setSearchMs] = useState(0);
  const [clueOpen, setClueOpen] = useState(false);
  const [hideResults, setHideResults] = useState(false);

  const startedAtRef = useRef<number | null>(null);
  /* H11: pause — the stopwatch is frozen by tearing down the tick and
     shifting startedAt forward by the hidden time on Resume, so the
     search clock never counts time the player couldn't see. */
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const pausedAtRef = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  const hintTimer = useRef<number | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const sceneWrapRef = useRef<HTMLDivElement | null>(null);
  const { play } = useGameSound();

  /* ---------- pan / zoom ---------- */
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [viewportSize, setViewportSize] = useState({ w: 0, h: 0 });
  /* A11y: roving tabindex — exactly ONE figure button is in the Tab
     order (the active one); arrow keys move between animals. Without
     this the scene was 500 tab stops and keyboard play was unusable. */
  const [activeFigIdx, setActiveFigIdx] = useState(0);
  const initialViewRef = useRef<View>({ k: 1, x: 0, y: 0 });
  const interactedRef = useRef(false);
  const viewRef = useRef<View>({ k: 1, x: 0, y: 0 });
  const dragRef = useRef<{ px: number; py: number; vx: number; vy: number } | null>(null);
  const draggedRef = useRef(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    id1: number;
    id2: number;
    d0: number;
    mx0: number;
    my0: number;
    view0: View;
  } | null>(null);

  /* the latest view, for gesture handlers that run between renders */
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const clampView = useCallback((v: View): View => {
    const el = viewportRef.current;
    if (!el) return v;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k));
    const ww = WORLD_W * k;
    const wh = WORLD_H * k;
    const margin = 60;
    let x = v.x;
    let y = v.y;
    if (ww <= w) x = (w - ww) / 2;
    else x = Math.min(margin, Math.max(w - ww - margin, x));
    if (wh <= h) y = (h - wh) / 2;
    else y = Math.min(margin, Math.max(h - wh - margin, y));
    return { k, x, y };
  }, []);

  /* The world is bigger than the screen, so the opening view shows a
     portion of it — zoomed in CLOSE (about 1.1× on a desktop, never
     below 0.85× on a narrow screen) so the first thing the player
     sees is big, readable animals, not a blurry crowd of specks.
     The view centres on an interesting part of the scene: the big
     landmark nearest the middle of the upper ground, so the opening
     frame holds a landmark with the crowd gathered around it (and
     the skyline band above it when the landmark sits high). The
     target's position is never used here — the opening view must
     not give Otto away. Falls back to the middle of the ground
     when the scene has no landmark in the upper band. */
  const computeInitialView = useCallback((): View => {
    const el = viewportRef.current;
    if (!el) return { k: 1, x: 0, y: 0 };
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = Math.min(1.15, Math.max(0.85, w / 950));
    let cx = WORLD_W / 2;
    let cy = WORLD_H * 0.5;
    if (scene) {
      let best: DecorItem | null = null;
      let bestD = Infinity;
      for (const d of scene.decor) {
        if (d.scale < 1.3) continue; // landmarks read big; small props don't anchor a view
        if (d.kind === "seagull" || d.kind === "kite") continue; // sky, not ground
        if (d.y < GROUND_MIN_Y || d.y > WORLD_H * 0.65) continue; // upper-ground band
        const dist = Math.hypot(d.x - WORLD_W / 2, d.y - 950);
        if (dist < bestD) {
          bestD = dist;
          best = d;
        }
      }
      if (best) {
        cx = best.x;
        cy = best.y + 140; // landmark in the upper third, crowd below it
      }
    }
    return clampView({ k, x: w / 2 - cx * k, y: h / 2 - cy * k });
  }, [scene, clampView]);

  const zoomAt = useCallback(
    (cx: number, cy: number, factor: number) => {
      interactedRef.current = true;
      setView((prev) => {
        const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev.k * factor));
        const s = k / prev.k;
        return clampView({ k, x: cx - (cx - prev.x) * s, y: cy - (cy - prev.y) * s });
      });
    },
    [clampView]
  );

  const zoomByButton = useCallback(
    (factor: number) => {
      const el = viewportRef.current;
      if (!el) return;
      zoomAt(el.clientWidth / 2, el.clientHeight / 2, factor);
      play("click");
    },
    [zoomAt, play]
  );

  const resetView = useCallback(() => {
    interactedRef.current = false;
    setView(initialViewRef.current);
    play("click");
  }, [play]);

  /* zoom out until the ENTIRE world fits in the viewport at once */
  const zoomToWidest = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    interactedRef.current = true;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    const k = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, Math.min(vw / WORLD_W, vh / WORLD_H))
    );
    setView(clampView({ k, x: (vw - WORLD_W * k) / 2, y: (vh - WORLD_H * k) / 2 }));
    play("click");
  }, [clampView, play]);

  /* minimap jump: centre the viewport on a world point, same zoom */
  const jumpTo = useCallback(
    (wx: number, wy: number) => {
      const el = viewportRef.current;
      if (!el) return;
      interactedRef.current = true;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      setView((prev) => clampView({ ...prev, x: vw / 2 - wx * prev.k, y: vh / 2 - wy * prev.k }));
    },
    [clampView]
  );

  /* open on the initial portion of the world when the viewport
     mounts / resizes (until the player pans or zooms, then their
     view is left alone, just re-clamped to the new size) */
  useEffect(() => {
    const apply = () => {
      const el = viewportRef.current;
      if (!el) return;
      setViewportSize({ w: el.clientWidth, h: el.clientHeight });
      const initial = computeInitialView();
      initialViewRef.current = initial;
      if (!interactedRef.current) setView(initial);
      else setView((prev) => clampView(prev));
    };
    apply();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [computeInitialView, clampView, phase]);

  /* wheel zoom (non-passive so the page doesn't scroll instead) */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.pow(1.0015, -e.deltaY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [phase, zoomAt]);

  /* show a hint patch for HINT_DURATION_MS, then the scene returns
     to normal on its own (the hint stays spent and still costs +60s) */
  const clearHintTimer = useCallback(() => {
    if (hintTimer.current !== null) {
      window.clearTimeout(hintTimer.current);
      hintTimer.current = null;
    }
  }, []);
  const showPatch = useCallback(
    (p: { cx: number; cy: number; r: number }) => {
      clearHintTimer();
      setPatch(p);
      hintTimer.current = window.setTimeout(() => {
        hintTimer.current = null;
        setPatch(null);
      }, HINT_DURATION_MS);
    },
    [clearHintTimer]
  );

  /* if the search ends while a hint is showing, drop its timer */
  useEffect(() => {
    if (phase !== "searching") clearHintTimer();
  }, [phase, clearHintTimer]);
  useEffect(() => clearHintTimer, [clearHintTimer]);

  /* ---------- boot: record? resume? fresh day? ---------- */
  useEffect(() => {
    const dk = todayKey();
    setDateKey(dk);
    const sc = generateScene(dk);
    setScene(sc);
    const st = readJSON<OttoStats>(STATS_KEY, { played: 0, found: 0 });
    setStats(st);
    const b = readJSON<number | null>(BEST_KEY, null);
    setBestMs(b);
    setFindStreak(computeFindStreak());
    const rec = loadDailyRecord<OttoRecord>(GAME_KEY, dk);
    if (rec) {
      setRecord(rec);
      setSearchMs(rec.searchMs);
      setWrongTaps(rec.wrongTaps);
      setHintsUsed(rec.hints);
      setShareText(makeShareText(rec, st, b));
      setPhase("locked");
      return;
    }
    // resume a search that was interrupted by a reload — the clock
    // kept running from the original start time
    const att = readJSON<OttoAttempt | null>(attemptKey(dk), null);
    if (att && att.startedAt) {
      startedAtRef.current = att.startedAt;
      setWrongTaps(att.wrongTaps ?? 0);
      setHintsUsed(att.hints ?? 0);
      if ((att.hints ?? 0) > 0) showPatch(hintPatch(dk, sc.target, att.hints));
      setPhase("searching");
      return;
    }
    setPhase("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- painting delay, then the clock starts ---------- */
  useEffect(() => {
    if (phase !== "painting") return;
    const id = window.setTimeout(() => {
      startedAtRef.current = Date.now();
      writeJSON(attemptKey(dateKey), {
        startedAt: startedAtRef.current,
        wrongTaps: 0,
        hints: 0,
      } satisfies OttoAttempt);
      setPhase("searching");
    }, PAINT_MS);
    return () => window.clearTimeout(id);
  }, [phase, dateKey]);

  /* ---------- stopwatch tick — frozen while paused (H11) ---------- */
  useEffect(() => {
    if (phase !== "searching" || paused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [phase, paused]);

  /* ---------- finish (after the found / give-up beat) ---------- */
  const finish = useCallback(
    (found: boolean) => {
      const search = searchMs;
      const finalMs = search + wrongTaps * WRONG_TAP_PENALTY_MS + hintsUsed * HINT_PENALTY_MS;
      const rec: OttoRecord = {
        date: dateKey,
        total: finalMs,
        max: 0,
        found,
        wrongTaps,
        hints: hintsUsed,
        searchMs: search,
      };
      saveDailyRecord(GAME_KEY, rec);
      setRecord(rec);
      const nextStats = { played: stats.played + 1, found: stats.found + (found ? 1 : 0) };
      writeJSON(STATS_KEY, nextStats);
      setStats(nextStats);
      setFindStreak(computeFindStreak());
      let nextBest = bestMs;
      if (found && (bestMs === null || finalMs < bestMs)) {
        nextBest = finalMs;
        writeJSON(BEST_KEY, finalMs);
        setBestMs(finalMs);
        setNewBest(true);
      }
      setShareText(makeShareText(rec, nextStats, nextBest));
      writeJSON(attemptKey(dateKey), null);
      play(found ? "chime" : "bad");
      setPhase("finished");
      window.setTimeout(
        () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        200
      );
    },
    [searchMs, wrongTaps, hintsUsed, dateKey, stats, bestMs, play]
  );

  useEffect(() => {
    if (phase === "found") {
      const id = window.setTimeout(() => finish(true), 1000);
      return () => window.clearTimeout(id);
    }
    if (phase === "gaveup") {
      const id = window.setTimeout(() => finish(false), 1700);
      return () => window.clearTimeout(id);
    }
  }, [phase, finish]);

  /* clear transient timers on unmount */
  useEffect(() => {
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  /* the "Have you seen Otto?" dialog: Escape closes it, and the
     page behind it stops scrolling while it is open */
  useEffect(() => {
    if (!clueOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setClueOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [clueOpen]);

  /* ---------- actions ---------- */
  const start = useCallback(() => {
    play("click");
    setPhase("painting");
  }, [play]);

  /* LCP shell handoff: tell the shell the boot resolved and honour
     a START tap that arrived while the scene was generating. */
  useEffect(() => {
    if (phase === "ready" || phase === "locked" || phase === "searching") {
      onBootComplete?.(phase);
    }
  }, [phase, onBootComplete]);
  useEffect(() => {
    if (startRequest && phase === "ready") start();
  }, [startRequest, phase, start]);

  const persistAttempt = useCallback(
    (w: number, h: number) => {
      if (startedAtRef.current) {
        writeJSON(attemptKey(dateKey), {
          startedAt: startedAtRef.current,
          wrongTaps: w,
          hints: h,
        } satisfies OttoAttempt);
      }
    },
    [dateKey]
  );

  /* ---------- H11 pause: freeze the search clock on tab-hide ---------- */
  const pauseGame = useCallback(() => {
    if (phase !== "searching" || !startedAtRef.current) return;
    if (pausedRef.current) return;
    pausedAtRef.current = Date.now();
    /* a pan/pinch in progress can't survive a hidden tab — drop it */
    dragRef.current = null;
    draggedRef.current = false;
    pointersRef.current.clear();
    pinchRef.current = null;
    pausedRef.current = true;
    setPaused(true);
  }, [phase]);

  const resumeGame = useCallback(() => {
    if (startedAtRef.current && pausedAtRef.current) {
      /* shift the start forward by the hidden time, so the clock
         resumes exactly where it stopped */
      startedAtRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
      persistAttempt(wrongTaps, hintsUsed);
    }
    pausedRef.current = false;
    setPaused(false);
  }, [wrongTaps, hintsUsed, persistAttempt]);

  useVisibilityPause(phase === "searching", pauseGame);

  const showToast = useCallback((msg: string, tone: "bad" | "good" = "bad") => {
    setToast(msg);
    setToastTone(tone);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  /* Fun pass: the search is long and silent, so the game checks in
     at 1 and 3 minutes instead of leaving the player alone with the
     crowd. Fires once per threshold, the moment the clock crosses
     it (the 300ms window catches exactly one 100ms tick; the clock
     never jumps, because pausing shifts the start forward). */
  useEffect(() => {
    if (phase !== "searching" || paused || !startedAtRef.current) return;
    const elapsed = nowMs - startedAtRef.current;
    if (elapsed >= 60_000 && elapsed < 60_300) {
      showToast("1 minute in — keep scanning, Otto's in there somewhere", "good");
    } else if (elapsed >= 180_000 && elapsed < 180_300) {
      showToast("3 minutes in — try the minimap to check a new corner", "good");
    }
  }, [nowMs, phase, paused, showToast]);

  const handleTap = useCallback(
    (fig: OttoFigure) => {
      if (phase !== "searching") return;
      if (pausedRef.current) return;
      if (draggedRef.current) return; // it was a pan, not a tap
      if (fig.isTarget) {
        play("good");
        setSearchMs(Date.now() - (startedAtRef.current ?? Date.now()));
        setFlash({ id: fig.id, kind: "found", key: Date.now() });
        setPhase("found");
      } else {
        play("bad");
        const w = wrongTaps + 1;
        setWrongTaps(w);
        persistAttempt(w, hintsUsed);
        setFlash({ id: fig.id, kind: "wrong", key: Date.now() });
        if (flashTimer.current) window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlash(null), 900);
        showToast("+10 seconds — that's not Otto");
      }
    },
    [phase, wrongTaps, hintsUsed, persistAttempt, play, showToast]
  );

  const useHint = useCallback(() => {
    if (phase !== "searching" || !scene || hintsUsed >= MAX_HINTS) return;
    if (pausedRef.current) return;
    play("pop");
    const level = hintsUsed + 1;
    setHintsUsed(level);
    showPatch(hintPatch(dateKey, scene.target, level));
    persistAttempt(wrongTaps, level);
    showToast(`Hint ${level} of ${MAX_HINTS} — +60 seconds · shows for 15 seconds`);
  }, [phase, scene, hintsUsed, dateKey, wrongTaps, persistAttempt, play, showToast, showPatch]);

  const giveUp = useCallback(() => {
    if (phase !== "searching") return;
    if (pausedRef.current) return;
    play("whoosh");
    setSearchMs(Date.now() - (startedAtRef.current ?? Date.now()));
    clearHintTimer();
    setPatch(null);
    setPhase("gaveup");
  }, [phase, play, clearHintTimer]);

  /* close the results card and scroll back up to the scene, so the
     player can keep exploring the crowd after the search is over */
  const lookAround = useCallback(() => {
    play("click");
    setHideResults(true);
    window.setTimeout(
      () => sceneWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      100
    );
  }, [play]);

  /* ---------- derived values ---------- */
  const penaltyMs = wrongTaps * WRONG_TAP_PENALTY_MS + hintsUsed * HINT_PENALTY_MS;
  const liveElapsed =
    phase === "searching" && startedAtRef.current
      ? Math.max(0, nowMs - startedAtRef.current)
      : 0;
  const stopwatchMs =
    phase === "searching"
      ? liveElapsed
      : phase === "painting"
        ? 0
        : (record?.total ?? searchMs + penaltyMs);
  const showScene = phase !== "boot" && phase !== "ready" && scene !== null;
  const interactive = phase === "searching";
  const targetRevealed =
    phase === "found" || phase === "gaveup" || phase === "finished" || phase === "locked";

  const sampleFigures = useMemo(() => {
    if (!scene) return [];
    return scene.figures.filter((f) => !f.isTarget).slice(0, 6);
  }, [scene]);

  // crowd sorted by depth (y): nearer (lower) figures paint over farther ones
  const sortedFigures = useMemo(() => (scene ? [...scene.figures].sort((a, b) => a.y - b.y) : []), [scene]);

  /* ---------- drag (pan) + pinch (zoom) ---------- */
  /** pointer position in viewport-local coords (the view transform
      lives in that space, not in client coords) */
  const localPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-ui-control]")) return;
    const p = localPoint(e);
    pointersRef.current.set(e.pointerId, p);
    if (pointersRef.current.size === 2) {
      // second finger down: start a pinch, anchored on the current view
      const [a, b] = [...pointersRef.current.entries()];
      pinchRef.current = {
        id1: a[0],
        id2: b[0],
        d0: Math.hypot(b[1].x - a[1].x, b[1].y - a[1].y),
        mx0: (a[1].x + b[1].x) / 2,
        my0: (a[1].y + b[1].y) / 2,
        view0: viewRef.current,
      };
      dragRef.current = null;
      draggedRef.current = true; // a pinch is never a tap
      interactedRef.current = true;
    } else if (pointersRef.current.size === 1) {
      const v = viewRef.current;
      dragRef.current = { px: p.x, py: p.y, vx: v.x, vy: v.y };
      draggedRef.current = false;
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    if (!pointers.has(e.pointerId)) return;
    const p = localPoint(e);
    pointers.set(e.pointerId, p);
    const pinch = pinchRef.current;
    if (pinch && pointers.has(pinch.id1) && pointers.has(pinch.id2)) {
      const p1 = pointers.get(pinch.id1)!;
      const p2 = pointers.get(pinch.id2)!;
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      if (pinch.d0 > 0) {
        const { view0 } = pinch;
        const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view0.k * (d / pinch.d0)));
        const s = k / view0.k;
        // zoom about the pinch's starting midpoint, then follow the
        // midpoint as it moves — so the world sticks to the fingers
        setView(
          clampView({
            k,
            x: pinch.mx0 - (pinch.mx0 - view0.x) * s + (mx - pinch.mx0),
            y: pinch.my0 - (pinch.my0 - view0.y) * s + (my - pinch.my0),
          })
        );
      }
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    const dx = p.x - d.px;
    const dy = p.y - d.py;
    if (Math.abs(dx) + Math.abs(dy) > 7) draggedRef.current = true;
    if (draggedRef.current) {
      interactedRef.current = true;
      setView((prev) => clampView({ ...prev, x: d.vx + dx, y: d.vy + dy }));
    }
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    pointers.delete(e.pointerId);
    const pinch = pinchRef.current;
    if (pinch && (e.pointerId === pinch.id1 || e.pointerId === pinch.id2)) {
      pinchRef.current = null;
      // one finger left: re-anchor a single-finger drag on it, so the
      // remaining finger keeps panning smoothly instead of jumping
      const remaining = [...pointers.entries()][0];
      if (remaining) {
        const v = viewRef.current;
        dragRef.current = { px: remaining[1].x, py: remaining[1].y, vx: v.x, vy: v.y };
        draggedRef.current = true; // still the same gesture, not a tap
      } else {
        dragRef.current = null;
      }
    } else if (pointers.size === 0) {
      dragRef.current = null;
    }
  };

  /* the painted backdrop never changes mid-game — keep the same
     elements so panning/zooming doesn't re-render ~250 background
     shapes on every frame (with 300 figures this keeps panning
     smooth on mobile) */
  const farLayerEl = useMemo(
    () => (scene ? <SceneFarLayer scene={scene} /> : null),
    [scene]
  );
  const groundLayerEl = useMemo(
    () => (scene ? <SceneGroundLayer scene={scene} /> : null),
    [scene]
  );

  /* parallax (visual only): the distant band lags the pan a little
     and the closest foreground decor leads it a little, so the scene
     reads as deep. The offsets are measured from the centred view,
     so the layers line up exactly when the world is centred, and
     they touch only the decorative layers — figure positions,
     hit-testing and the minimap all stay in world coordinates. */
  const anchorX = viewportSize.w > 0 ? (viewportSize.w - WORLD_W * view.k) / 2 : view.x;
  const anchorY = viewportSize.h > 0 ? (viewportSize.h - WORLD_H * view.k) / 2 : view.y;
  const farPx = (-0.08 * (view.x - anchorX)) / view.k;
  const farPy = (-0.08 * (view.y - anchorY)) / view.k;
  const nearPx = (0.05 * (view.x - anchorX)) / view.k;
  const nearPy = (0.05 * (view.y - anchorY)) / view.k;

  /* ---------- the scene viewport ---------- */
  /* H18 keyboard pan/zoom: arrows pan the scene (120px a press, Shift
     for a bigger jump), +/− zoom about the centre, 0 resets the view.
     Only active while searching — the same gate as drag/pinch. */
  const onViewportKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!interactive || pausedRef.current) return;
      const step = e.shiftKey ? 320 : 120;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        interactedRef.current = true;
        setView((prev) =>
          clampView({
            ...prev,
            x: prev.x + (e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0),
            y: prev.y + (e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0),
          })
        );
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        const el = viewportRef.current;
        if (el) zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1.25);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        const el = viewportRef.current;
        if (el) zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1 / 1.25);
      } else if (e.key === "0") {
        e.preventDefault();
        resetView();
      }
    },
    [interactive, clampView, zoomAt, resetView]
  );

  /* ---------- A11y: keyboard figure navigation ----------
     With a figure focused, arrow keys jump to the nearest animal in
     that direction (spatial navigation in world coords — primary-axis
     distance counts fully, cross-axis counts triple, so movement
     feels straight instead of diagonal-hopping). Home/End jump to
     the first/last animal. The view pans to keep the newly focused
     animal on screen, and stopPropagation keeps the viewport's own
     arrow-key pan handler from firing at the same time. */
  const ensureFigureVisible = useCallback(
    (fig: OttoFigure) => {
      const el = viewportRef.current;
      if (!el) return;
      const v = viewRef.current;
      const sx = v.x + fig.x * v.k;
      const sy = v.y + fig.y * v.k;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const margin = 80;
      let nx = v.x;
      let ny = v.y;
      if (sx < margin) nx = v.x + (margin - sx);
      else if (sx > w - margin) nx = v.x - (sx - (w - margin));
      if (sy < margin) ny = v.y + (margin - sy);
      else if (sy > h - margin) ny = v.y - (sy - (h - margin));
      if (nx !== v.x || ny !== v.y) {
        setView((prev) => clampView({ ...prev, x: nx, y: ny }));
      }
    },
    [clampView]
  );

  const focusFigure = useCallback(
    (idx: number) => {
      const target = sortedFigures[idx];
      if (!target) return;
      setActiveFigIdx(idx);
      ensureFigureVisible(target);
      /* programmatic focus works on tabIndex=-1 buttons;
         preventScroll stops the page jumping to the button */
      viewportRef.current
        ?.querySelector<HTMLButtonElement>(`[data-figure-id="${target.id}"]`)
        ?.focus({ preventScroll: true });
    },
    [sortedFigures, ensureFigureVisible]
  );

  const onFigureKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, figIdx: number) => {
      if (e.key === "Home") {
        e.preventDefault();
        e.stopPropagation();
        focusFigure(0);
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        e.stopPropagation();
        focusFigure(sortedFigures.length - 1);
        return;
      }
      const fig = sortedFigures[figIdx];
      if (!fig) return;
      const horizontal = e.key === "ArrowLeft" || e.key === "ArrowRight";
      const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
      if (!horizontal && !vertical) return;
      e.preventDefault();
      e.stopPropagation();
      let best = -1;
      let bestScore = Infinity;
      sortedFigures.forEach((other, i) => {
        if (i === figIdx) return;
        const dx = other.x - fig.x;
        const dy = other.y - fig.y;
        if (horizontal && Math.sign(dx) !== (e.key === "ArrowRight" ? 1 : -1)) return;
        if (vertical && Math.sign(dy) !== (e.key === "ArrowDown" ? 1 : -1)) return;
        const primary = horizontal ? Math.abs(dx) : Math.abs(dy);
        const cross = horizontal ? Math.abs(dy) : Math.abs(dx);
        const score = primary + cross * 3;
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      });
      if (best >= 0) focusFigure(best);
    },
    [sortedFigures, focusFigure]
  );

  const viewport = showScene && scene && (
    <div className="relative">
      <div
        ref={viewportRef}
        className="relative touch-none select-none overflow-hidden rounded-3xl border-2 border-white/20 bg-[#081C2C] shadow-[0_12px_40px_rgba(0,0,0,0.35)] outline-none focus-visible:ring-4 focus-visible:ring-[#7DE9F7]"
        style={{ height: "min(72vh, 660px)", cursor: interactive ? "grab" : "default" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onViewportKeyDown}
        tabIndex={0}
        role="region"
        aria-label="Today's crowd scene. Drag to pan, scroll or pinch to zoom, use the minimap at the bottom left to jump around, and tap the animal you think is Otto. Keyboard: Tab reaches one animal at a time; with an animal focused, arrow keys move between animals, Home and End jump to the first and last animal, Enter taps it. On the scene itself, arrow keys pan, plus and minus zoom, 0 resets the view."
      >
        {/* the world — panned + zoomed as one layer */}
        <div
          className="absolute left-0 top-0"
          style={{
            width: WORLD_W,
            height: WORLD_H,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
            transformOrigin: "0 0",
            opacity: phase === "painting" ? 0.15 : 1,
            filter: phase === "painting" ? "blur(3px)" : "none",
            /* both the opacity fade and the blur clear fast (0.8s),
               so the scene is crisp almost as soon as the clock
               starts instead of staying washed out well into the
               search (the old 2s opacity fade left the first two
               timed seconds looking faded) */
            transition: "opacity 0.8s ease, filter 0.8s ease",
          }}
        >
          {/* ground layer: sky, sun, ground plane, paths, texture —
              static, so figures and props stay planted on it */}
          {groundLayerEl}
          {/* far layer: clouds, hills, distant band — lags the pan
              slightly (parallax, visual only) */}
          <div
            className="pointer-events-none absolute left-0 top-0"
            style={{
              width: WORLD_W,
              height: WORLD_H,
              transform: `translate(${farPx}px, ${farPy}px)`,
            }}
            aria-hidden="true"
          >
            {farLayerEl}
          </div>
          {/* background dressing (far + mid-ground props) */}
          {scene.decor.map((d, i) =>
            d.y > WORLD_H * 0.8 ? null : (
              <DecorShape key={i} item={d} theme={scene.theme} />
            )
          )}
          {/* closest foreground props — lead the pan slightly
              (parallax, visual only) */}
          <div
            className="pointer-events-none absolute left-0 top-0"
            style={{
              width: WORLD_W,
              height: WORLD_H,
              transform: `translate(${nearPx}px, ${nearPy}px)`,
            }}
            aria-hidden="true"
          >
            {scene.decor.map((d, i) =>
              d.y > WORLD_H * 0.8 ? (
                <DecorShape key={i} item={d} theme={scene.theme} />
              ) : null
            )}
          </div>
          {/* the crowd */}
          {sortedFigures.map((fig, figIdx) => {
            const isFlash = flash?.id === fig.id;
            const isTargetRing = targetRevealed && fig.isTarget;
            // the found moment gets a white ring + spotlight (not the
            // usual green reveal ring)
            const isFoundMoment =
              fig.isTarget && (phase === "found" || (isFlash && flash?.kind === "found"));
            // per-figure size variation (v46: 0.96–1.38) — scale
            // about the figure's centre, default 1 when absent,
            // plus the shared depth factor so nearer (lower)
            // figures are bigger. The overall scale never drops
            // below 0.95, so even the smallest, farthest animal
            // still reads as a character at the widest zoom.
            const figScale = Math.max(0.95, (fig.scale ?? 1) * depthScaleAt(fig.y));
            /* H18: distinct labels — species + position in the scene
               (never whether it is Otto; that would give the game away).
               The index keeps same-species animals in the same zone
               distinct from each other. */
            const figZoneX = fig.x < WORLD_W / 3 ? "left" : fig.x < (2 * WORLD_W) / 3 ? "centre" : "right";
            const figZoneY = fig.y < WORLD_H * 0.45 ? "upper" : fig.y < WORLD_H * 0.75 ? "middle" : "lower";
            return (
              <button
                key={fig.id}
                type="button"
                data-figure-id={fig.id}
                aria-label={`Animal ${figIdx + 1} of ${sortedFigures.length}: ${speciesLabel(fig.species)}, ${figZoneY} ${figZoneX} of the scene`}
                disabled={!interactive}
                /* A11y: roving tabindex — only the active figure is a
                   tab stop; the rest are reached with arrow keys. */
                tabIndex={interactive ? (figIdx === activeFigIdx ? 0 : -1) : -1}
                onFocus={() => setActiveFigIdx(figIdx)}
                onKeyDown={(e) => onFigureKeyDown(e, figIdx)}
                onClick={() => handleTap(fig)}
                className="absolute rounded-full bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7DE9F7]"
                style={{
                  left: fig.x - 32,
                  top: fig.y - 42,
                  width: 64,
                  height: 84,
                  transform: `scale(${fig.flip ? -figScale : figScale}, ${figScale})`,
                  cursor: interactive ? "pointer" : "default",
                  zIndex: isFlash || isTargetRing ? 20 : 10,
                }}
              >
                <AnimalFigure fig={fig} size={64} motionSeed={scene.dateKey} simple={view.k < 0.75} />
                {isFlash && flash?.kind === "wrong" && (
                  <span
                    key={flash.key}
                    className="pointer-events-none absolute inset-0 animate-ping rounded-full border-4 border-red-500"
                    aria-hidden="true"
                  />
                )}
                {isFlash && flash?.kind === "wrong" && (
                  <span
                    className="pointer-events-none absolute inset-0 rounded-full border-4 border-red-500 bg-red-500/15"
                    aria-hidden="true"
                  />
                )}
                {isFoundMoment ? (
                  <span
                    className="pointer-events-none absolute -inset-1 rounded-full border-4 border-white bg-white/10 shadow-[0_0_18px_rgba(255,255,255,0.9)]"
                    aria-hidden="true"
                  />
                ) : isTargetRing ? (
                  <span
                    className="pointer-events-none absolute -inset-1 rounded-full border-4 border-[#3E9B4F] bg-[#3E9B4F]/15"
                    aria-hidden="true"
                  />
                ) : null}
                {isTargetRing && (
                  <span
                    className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#3E9B4F] px-2.5 py-1 font-game-ui text-[11px] font-extrabold tracking-wider text-white shadow-lg"
                    style={{ transform: fig.flip ? "translateX(-50%) scaleX(-1)" : "translateX(-50%)" }}
                    aria-hidden="true"
                  >
                    OTTO!
                  </span>
                )}
              </button>
            );
          })}
          {/* hint: everything grey except a patch around Otto */}
          {patch && phase === "searching" && (
            <>
              <div
                className="pointer-events-none absolute left-0 top-0"
                style={{
                  width: WORLD_W,
                  height: WORLD_H,
                  background: "rgba(20, 40, 55, 0.28)",
                  backdropFilter: "grayscale(1) brightness(0.92)",
                  WebkitBackdropFilter: "grayscale(1) brightness(0.92)",
                  maskImage: `radial-gradient(circle ${patch.r}px at ${patch.cx}px ${patch.cy}px, transparent 0, transparent ${patch.r * 0.82}px, black ${patch.r}px)`,
                  WebkitMaskImage: `radial-gradient(circle ${patch.r}px at ${patch.cx}px ${patch.cy}px, transparent 0, transparent ${patch.r * 0.82}px, black ${patch.r}px)`,
                }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute rounded-full border-[3px] border-dashed border-white/90"
                style={{
                  left: patch.cx - patch.r,
                  top: patch.cy - patch.r,
                  width: patch.r * 2,
                  height: patch.r * 2,
                  boxShadow: "0 0 0 2px rgba(11,34,51,0.25)",
                }}
                aria-hidden="true"
              />
            </>
          )}
          {/* found moment: dim + desaturate the whole scene except a
              soft spotlight around Otto, ringed in white. z-30 so it
              sits above the figures (z-10/20) and the backdrop
              filter catches them too. */}
          {phase === "found" && (
            <>
              <div
                className="pointer-events-none absolute left-0 top-0"
                style={{
                  width: WORLD_W,
                  height: WORLD_H,
                  background: "rgba(11, 34, 51, 0.45)",
                  backdropFilter: "grayscale(0.7) brightness(0.75)",
                  WebkitBackdropFilter: "grayscale(0.7) brightness(0.75)",
                  maskImage: `radial-gradient(circle 150px at ${scene.target.x}px ${scene.target.y}px, transparent 0, transparent 110px, black 150px)`,
                  WebkitMaskImage: `radial-gradient(circle 150px at ${scene.target.x}px ${scene.target.y}px, transparent 0, transparent 110px, black 150px)`,
                  zIndex: 30,
                }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute rounded-full"
                style={{
                  left: scene.target.x - 150,
                  top: scene.target.y - 150,
                  width: 300,
                  height: 300,
                  background:
                    "radial-gradient(circle, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0) 70%)",
                  zIndex: 30,
                }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute rounded-full border-[5px] border-white"
                style={{
                  left: scene.target.x - 62,
                  top: scene.target.y - 62,
                  width: 124,
                  height: 124,
                  boxShadow:
                    "0 0 24px rgba(255,255,255,0.8), inset 0 0 16px rgba(255,255,255,0.5)",
                  zIndex: 30,
                }}
                aria-hidden="true"
              />
            </>
          )}
        </div>

        {/* painting-in overlay */}
        {phase === "painting" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0B2233]/45 px-6 text-center backdrop-blur-[2px]">
            <p className="font-game-ui text-xl font-black tracking-wide text-white sm:text-2xl">
              Painting today&apos;s scene…
            </p>
            <p className="mt-2 font-game-ui text-[13px] font-semibold text-white/80">
              The clock starts when the crowd is finished — nobody gets a head start.
            </p>
            <div className="mt-5 h-2.5 w-64 max-w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-[#7DE9F7]"
                style={{ animation: `ottoPaint ${PAINT_MS}ms linear forwards` }}
              />
            </div>
          </div>
        )}

        {/* clue card — what to search for, at a glance. Collapsed it
            shows only Otto's picture + species; tap it for the full
            outfit. */}
        {(phase === "painting" ||
          phase === "searching" ||
          phase === "found" ||
          phase === "gaveup") && (
          <button
            type="button"
            data-ui-control
            onClick={() => {
              setClueOpen(true);
              play("click");
            }}
            aria-label="See what Otto looks like today"
            className="game-glass absolute left-3 top-3 z-30 flex items-center gap-2.5 rounded-2xl py-2 pl-2 pr-3 text-left transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <OttoPortrait fig={scene.target} size={48} idSuffix="card" />
            <span>
              <span className="block font-game-ui text-[15px] font-black leading-tight text-white">
                Find Otto
              </span>
              <span className="block font-game-ui text-[13px] font-bold capitalize leading-tight text-white/85">
                {speciesLabel(scene.target.species)}
              </span>
            </span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0 text-[#7DE9F7]"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}

        {/* penalty toast */}
        {toast && (phase === "searching" || phase === "found") && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2">
            <p className={`animate-[fadeIn_0.3s_ease] whitespace-nowrap rounded-full px-5 py-2 font-game-ui text-[13px] font-extrabold text-white shadow-lg ${toastTone === "good" ? "bg-[#2E7FC2]/95" : "bg-[#D64541]/95"}`}>
              {toast}
            </p>
          </div>
        )}

        {/* found / gave-up banner */}
        {phase === "found" && (
          <div className="pointer-events-none absolute left-1/2 top-[12%] z-30 -translate-x-1/2 text-center">
            <p className="animate-[fadeIn_0.3s_ease] rounded-full bg-[#3E9B4F]/95 px-6 py-2.5 font-game-ui text-[15px] font-black tracking-wide text-white shadow-lg">
              That&apos;s Otto! 🎉
            </p>
          </div>
        )}
        {phase === "gaveup" && (
          <div className="pointer-events-none absolute left-1/2 top-[12%] z-30 -translate-x-1/2 text-center">
            <p className="animate-[fadeIn_0.3s_ease] rounded-full bg-[#12324A]/95 px-6 py-2.5 font-game-ui text-[15px] font-black tracking-wide text-white shadow-lg">
              Otto was hiding here all along
            </p>
          </div>
        )}

        {/* minimap + zoom controls, bottom left: the map on top, the
            buttons directly below it. F-mobile: while searching, the
            zoom row is fixed to the viewport's bottom-left corner on
            narrow screens — inside the scene it sat ~213px below the
            fold (y1013 at 360px) and was unreachable without scrolling
            mid-game. The minimap stays pinned to the scene itself. */}
        <div
          data-ui-control
          className="absolute bottom-3 left-3 z-30 flex flex-col items-start gap-2"
        >
          {viewportSize.w > 0 && (
            <Minimap
              scene={scene}
              view={view}
              vw={viewportSize.w}
              vh={viewportSize.h}
              onJump={jumpTo}
            />
          )}
          <div
            className={`flex gap-2 ${
              phase === "painting" || phase === "searching"
                ? "max-sm:fixed max-sm:bottom-3 max-sm:left-3 max-sm:z-40"
                : ""
            }`}
          >
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => zoomByButton(1.4)}
              style={{ color: "#7DE9F7" }}
              className="game-glass flex h-11 w-11 items-center justify-center rounded-full text-xl font-black transition-transform hover:scale-105 active:scale-95"
            >
              +
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => zoomByButton(1 / 1.4)}
              style={{ color: "#7DE9F7" }}
              className="game-glass flex h-11 w-11 items-center justify-center rounded-full text-xl font-black transition-transform hover:scale-105 active:scale-95"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Widest view"
              title="Widest view"
              onClick={zoomToWidest}
              style={{ color: "#7DE9F7" }}
              className="game-glass flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset view"
              onClick={resetView}
              style={{ color: "#7DE9F7" }}
              className="game-glass flex h-11 w-11 items-center justify-center rounded-full text-[11px] font-extrabold transition-transform hover:scale-105 active:scale-95"
            >
              RESET
            </button>
          </div>
        </div>

        {/* pan hint */}
        <div className="pointer-events-none absolute right-3 top-3 z-30 hidden sm:block">
          <p className="game-glass rounded-full px-3.5 py-1.5 font-game-ui text-[11px] font-bold tracking-wide text-white/90">
            Drag to pan · Scroll or pinch to zoom · Tap Otto to guess · Tab + arrow keys to search by keyboard
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <section
      className="relative w-full"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background: "linear-gradient(180deg, #0E3249 0%, #0B2233 50%, #081C2C 100%)",
      }}
      aria-label="Otto game"
    >
      <style>{`
        @keyframes ottoPaint { from { width: 0%; } to { width: 100%; } }
        /* A11y: skip link — visually hidden until focused, then a
           solid white pill at the scene's top-left corner. */
        .otto-skip-link { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
        .otto-skip-link:focus { position: absolute; left: 12px; top: 12px; z-index: 50; width: auto; height: auto; margin: 0; padding: 10px 20px; overflow: visible; clip: auto; white-space: normal; border-radius: 9999px; background: #fff; color: #0B2233; font-family: var(--font-game-ui), ui-rounded, system-ui, sans-serif; font-size: 13px; font-weight: 800; box-shadow: 0 8px 24px rgba(0,0,0,0.35); outline: none; }
        /* Otto ambient motion — gentle in-place life for the scene.
           Every timing is seeded per element (motionParams for the
           figures, the decor + background seeds for the rest), so
           the same day always moves the same way. All motion is
           transform/opacity only, slow (several seconds per cycle)
           and subtle — nothing frantic, nothing that distracts from
           searching for Otto. */
        @keyframes otto-amb-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.5px); } }
        @keyframes otto-amb-bob-world { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes otto-amb-blink { 0%, 90%, 100% { transform: scaleY(1); } 93%, 96% { transform: scaleY(0.08); } }
        @keyframes otto-amb-twitch { 0%, 86%, 100% { transform: rotate(0deg); } 88% { transform: rotate(3deg); } 90% { transform: rotate(-2deg); } 92% { transform: rotate(1deg); } }
        @keyframes otto-amb-sway { 0%, 100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.4deg); } }
        @keyframes otto-amb-drift { from { transform: translateX(var(--otto-amb-from, -200px)); } to { transform: translateX(var(--otto-amb-to, 3400px)); } }
        @keyframes otto-amb-fall { from { transform: translateY(var(--otto-amb-from, -60px)); } to { transform: translateY(var(--otto-amb-to, 2100px)); } }
        @keyframes otto-amb-fly { 0% { transform: translateX(var(--otto-amb-from, -200px)); opacity: 0; } 8% { opacity: 0.35; } 92% { opacity: 0.35; } 100% { transform: translateX(var(--otto-amb-to, 3400px)); opacity: 0; } }
        @keyframes otto-amb-pulse { 0%, 100% { opacity: 0.18; } 50% { opacity: 0.5; } }
        @keyframes otto-amb-pulse-soft { 0%, 100% { opacity: 0.6; } 50% { opacity: 0.95; } }
        @keyframes otto-amb-flag { 0%, 100% { transform: skewX(-3deg); } 50% { transform: skewX(3deg); } }
        @keyframes otto-amb-smoke { 0% { transform: translateY(0) scale(0.7); opacity: 0; } 15% { opacity: 0.45; } 60% { opacity: 0.18; } 100% { transform: translateY(var(--otto-amb-rise, -12px)) scale(1.6); opacity: 0; } }
        @keyframes otto-amb-awning { 0%, 100% { transform: rotate(-1.2deg); } 50% { transform: rotate(1.2deg); } }
        @keyframes otto-amb-spin { to { transform: rotate(360deg); } }
        .otto-amb-bob { animation: otto-amb-bob 4.4s ease-in-out infinite; }
        .otto-amb-bob-world { animation: otto-amb-bob-world 5s ease-in-out infinite; }
        .otto-amb-blink { animation: otto-amb-blink 5.4s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
        .otto-amb-twitch { animation: otto-amb-twitch 8s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
        .otto-amb-sway { animation: otto-amb-sway 6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
        .otto-amb-drift { animation: otto-amb-drift 260s linear infinite; }
        .otto-amb-fall { animation: otto-amb-fall 46s linear infinite; }
        .otto-amb-fly { animation: otto-amb-fly 110s linear infinite; }
        .otto-amb-pulse { animation: otto-amb-pulse 4s ease-in-out infinite; }
        .otto-amb-pulse-soft { animation: otto-amb-pulse-soft 4s ease-in-out infinite; }
        .otto-amb-flag { animation: otto-amb-flag 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 0% 50%; }
        .otto-amb-smoke { animation: otto-amb-smoke 4.2s ease-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
        .otto-amb-awning { animation: otto-amb-awning 4.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 0%; }
        .otto-amb-spin-slow { animation: otto-amb-spin 36s linear infinite; transform-box: fill-box; transform-origin: 50% 50%; }
        @media (prefers-reduced-motion: reduce) {
          .otto-amb-bob, .otto-amb-bob-world, .otto-amb-blink, .otto-amb-twitch, .otto-amb-sway, .otto-amb-drift, .otto-amb-fall, .otto-amb-fly, .otto-amb-pulse, .otto-amb-pulse-soft, .otto-amb-flag, .otto-amb-smoke, .otto-amb-awning, .otto-amb-spin-slow { animation: none !important; }
        }
      `}</style>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-8">
        {/* header row */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-game-ui text-3xl font-black tracking-tight text-white sm:text-4xl">
              Otto
            </h2>
            <p className="mt-1 font-game-ui text-[13px] font-bold tracking-[0.18em] text-white/75">
              THE DAILY SEEK-AND-FIND · NO. {dailyNumber()}
            </p>
          </div>
          <SoundButton clean />
        </div>

        {/* ---------- boot ---------- */}
        {phase === "boot" && (
          <p className="py-24 text-center font-game-ui text-[15px] font-bold text-white/65">
            Opening today&apos;s crowd…
          </p>
        )}

        {/* ---------- ready ---------- */}
        {phase === "ready" && scene && (
          <div className="mx-auto mt-4 max-w-2xl text-center sm:mt-6">
            <div className="game-glass rounded-3xl p-4 sm:p-8">
              {/* F-mobile: decorative preview strip hidden on narrow
                  screens — it pushed START a full scroll down. */}
              <div className="hidden items-end justify-center gap-1 sm:flex sm:gap-2" aria-hidden="true">
                {sampleFigures.map((f) => (
                  <span
                    key={f.id}
                    className="inline-block"
                    style={{ transform: f.flip ? "scaleX(-1)" : undefined }}
                  >
                    <AnimalFigure fig={f} size={56} />
                  </span>
                ))}
              </div>
              <p className="mt-3 font-game-ui text-[17px] font-bold leading-relaxed text-white sm:mt-5">
                Somewhere in today&apos;s crowd of {scene.figures.length} animals in{" "}
                {scene.theme.label}, one of them is Otto.
              </p>
              {/* Today's Otto — the portrait + the outfit checklist, so
                  the player knows exactly what to look for before the
                  clock starts */}
              <div className="game-glass mx-auto mt-3 max-w-lg rounded-2xl px-4 py-3 sm:mt-5 sm:px-5 sm:py-4">
                <p className="font-game-ui text-[12px] font-extrabold tracking-[0.2em] text-[#7DE9F7]">
                  TODAY&apos;S OTTO
                </p>
                {/* F-mobile: portrait beside the species line instead
                    of stacked, so the card is ~90px shorter. */}
                <div className="mt-3 flex items-center gap-3 text-left sm:block sm:text-center">
                  <div className="flex shrink-0 justify-center">
                    <OttoPortrait fig={scene.target} size={84} idSuffix="ready" />
                  </div>
                  <p className="font-game-ui text-[14px] font-bold leading-snug text-white sm:mt-3 sm:text-[15px] sm:leading-relaxed">
                    Today Otto is {articleFor(speciesLabel(scene.target.species))}{" "}
                    {speciesLabel(scene.target.species)}, at {scene.theme.label}.
                  </p>
                </div>
                <OttoChecklist fig={scene.target} compact />
                <p className="mt-2 font-game-ui text-[12px] font-semibold leading-relaxed text-white/75 sm:mt-3">
                  Only one animal in the picture matches every line.
                </p>
              </div>
              {/* F-mobile: one-line rules on narrow screens; the full
                  explainer stays on sm+. */}
              <p className="mx-auto mt-3 max-w-md font-game-ui text-[13px] font-semibold leading-relaxed text-white/85 sm:hidden">
                Wrong taps cost 10 seconds; hints cost 60.
              </p>
              <p className="mx-auto mt-4 hidden max-w-md font-game-ui text-[13px] font-semibold leading-relaxed text-white/85 sm:block">
                Dozens of lookalikes share part of Otto&apos;s look — the same scarf on the
                wrong animal, the right animal in the wrong hat. Only the full combination
                is Otto. Wrong taps cost 10 seconds; hints cost 60.
              </p>
              <div className="mt-4 sm:mt-6">
                <OttoButton onClick={start} className="w-full sm:w-auto sm:px-12">
                  START THE SEARCH
                </OttoButton>
              </div>
              <p className="mt-3 font-game-ui text-[11px] font-bold tracking-[0.18em] text-white/90 [text-shadow:0_1px_8px_rgba(11,34,51,0.6)] sm:mt-4">
                FREE · NO ACCOUNT · ONE ATTEMPT A DAY · RESETS AT MIDNIGHT
              </p>
              {(bestMs !== null || stats.played > 0) && (
                <p className="mt-3 font-game-ui text-[13px] font-bold text-white/85">
                  {bestMs !== null && (
                    <>
                      Best time: <span className="text-[#7DE9F7]">{fmtTime(bestMs)}</span>
                      {" · "}
                    </>
                  )}
                  Found {stats.found} of {stats.played} day{stats.played === 1 ? "" : "s"}
                  {findStreak >= 2 && (
                    <>
                      {" · "}
                      <span className="text-[#F5C242]">🔥 {findStreak}-day find streak</span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ---------- in-game / finished / locked ---------- */}
        {showScene && scene && (
          <>
            {/* clue bar */}
            <div className="game-glass relative mt-5 overflow-hidden rounded-2xl px-5 py-4 text-center sm:px-8">
              {/* soft top sheen */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/25" aria-hidden="true" />
              <div className="flex items-start justify-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#7DE9F7]"
                  aria-hidden="true"
                >
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="M15.5 15.5 L21 21" />
                </svg>
                <p className="font-game-ui text-[15px] font-bold leading-relaxed text-white sm:text-[17px]">
                  {scene.clue}
                </p>
              </div>
              <div className="mx-auto mt-2.5 flex items-center justify-center gap-2.5" aria-hidden="true">
                <span className="h-px w-8 bg-white/20" />
                <span className="h-1 w-1 rounded-full bg-[#7DE9F7]" />
                <span className="h-px w-8 bg-white/20" />
              </div>
              <p className="mt-2.5 font-game-ui text-[11px] font-bold tracking-[0.22em] text-white/75">
                TODAY&apos;S SCENE: {scene.theme.label.toUpperCase()} · {scene.figures.length} ANIMALS
              </p>
            </div>

            {/* HUD: stopwatch + penalties + hints */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <span className="game-glass inline-flex items-center gap-2.5 rounded-full py-2 pl-4 pr-5 font-mono text-2xl font-black tabular-nums">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-5 w-5 text-[#7DE9F7]"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3.5 2" />
                </svg>
                {fmtTime(stopwatchMs)}
              </span>
              <span className="game-glass inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-game-ui text-[13px] font-extrabold">
                <span className="h-2 w-2 rounded-full bg-[#D64541]" aria-hidden="true" />
                Penalties: <span className="text-[#FF8A85]">+{Math.round(penaltyMs / 1000)}s</span>
              </span>
              <span className="game-glass inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-game-ui text-[13px] font-extrabold">
                <span className="h-2 w-2 rounded-full bg-[#E8B93C]" aria-hidden="true" />
                Wrong taps: {wrongTaps}
              </span>
              <span className="game-glass inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-game-ui text-[13px] font-extrabold">
                <span className="h-2 w-2 rounded-full bg-[#2E7FC2]" aria-hidden="true" />
                Hints: {MAX_HINTS - hintsUsed} left
              </span>
            </div>

            {/* the scene */}
            <div ref={sceneWrapRef} className="relative mt-4 scroll-mt-24">
              {/* M22: polite live region — wrong taps, hint/found/gave-up
                  messages are announced, not just shown as toasts. */}
              <p aria-live="polite" className="sr-only">
                {phase === "found"
                  ? "That's Otto! You found Otto."
                  : phase === "gaveup"
                    ? "Otto was hiding here all along."
                    : flash?.kind === "wrong"
                      ? "+10 seconds — that's not Otto."
                      : (toast ?? "")}
              </p>
              {/* A11y: skip link — jump past the 500-animal crowd
                  straight to Pause, Hint and Give up. */}
              {phase === "searching" && (
                <a href="#otto-controls" className="otto-skip-link">
                  Skip the crowd — go to Pause, Hint and Give up
                </a>
              )}
              {viewport}
            </div>

            {/* controls */}
            {(phase === "searching" || phase === "painting") && (
              <div id="otto-controls" tabIndex={-1} className="mt-4 flex flex-wrap items-center justify-center gap-3 outline-none">
                <OttoButton
                  onClick={pauseGame}
                  disabled={phase !== "searching" || paused}
                >
                  ❚❚ Pause
                </OttoButton>
                <OttoButton
                  onClick={useHint}
                  disabled={phase !== "searching" || hintsUsed >= MAX_HINTS || paused}
                >
                  💡 Hint ({MAX_HINTS - hintsUsed} left) · +60s
                </OttoButton>
                <OttoButton variant="ghost" onClick={giveUp} disabled={phase !== "searching" || paused}>
                  Give up — show me Otto
                </OttoButton>
              </div>
            )}

            {/* ---------- results (finished / locked) ---------- */}
            {(phase === "finished" || phase === "locked") && record && !hideResults && (
              <div ref={resultsRef} className="mx-auto mt-6 max-w-2xl scroll-mt-24">
                <div className="game-glass rounded-3xl p-6 sm:p-8">
                  <p className="text-center font-game-ui text-[12px] font-extrabold tracking-[0.2em] text-[#7DE9F7]">
                    FIND OTTO NO. {dailyNumber()}
                  </p>
                  <div className="mt-4 flex justify-center">
                    <OttoPortrait fig={scene.target} size={72} idSuffix="results" />
                  </div>
                  <p className="mt-3 text-center font-game-ui text-2xl font-black text-white">
                    {record.found ? "You found Otto!" : "Otto stayed hidden"}
                  </p>
                  <p className="mt-1 text-center font-game-ui text-[15px] font-bold text-white/85">
                    The {speciesLabel(scene.target.species)}, at {scene.theme.label}
                  </p>
                  <p className="mt-3 text-center font-game-ui text-5xl font-black tabular-nums text-white sm:text-6xl">
                    {fmtTime(record.total)}
                  </p>
                  {record.found && record.wrongTaps === 0 && record.hints === 0 && (
                    <p className="mx-auto mt-3 w-fit rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 py-1.5 font-game-ui text-[12px] font-black tracking-[0.1em] text-[#0B2233] shadow-[0_8px_22px_rgba(245,194,66,0.5)]">
                      ★ CLEAN SEARCH — no wrong taps, no hints
                    </p>
                  )}
                  {record.found && record.searchMs < 60_000 && (
                    <p className="mt-3 text-center font-game-ui text-[13px] font-extrabold tracking-wide text-[#7DE9F7]">
                      ⚡ UNDER A MINUTE — found in {fmtTime(record.searchMs)} of searching
                    </p>
                  )}
                  {findStreak >= 2 && (
                    <p className="mt-2 text-center font-game-ui text-[13px] font-extrabold tracking-wide text-[#F5C242]">
                      🔥 {findStreak}-DAY FIND STREAK
                    </p>
                  )}
                  {newBest && phase === "finished" && (
                    <p className="mt-2 text-center font-game-ui text-[13px] font-extrabold tracking-wide text-[#F5C242]">
                      ★ NEW BEST TIME ★
                    </p>
                  )}
                  <p className="mt-3 text-center font-game-ui text-[14px] font-bold text-white/85">
                    Search {fmtTime(record.searchMs)} | Misses {record.wrongTaps}
                    {record.hints > 0 ? ` | Hints ${record.hints}` : ""}
                  </p>
                  <p className="mt-1.5 text-center font-game-ui text-[14px] font-bold text-white/85">
                    Played {stats.played} | Found {stats.found} | Best{" "}
                    {bestMs !== null ? fmtTime(bestMs) : "—"}
                  </p>

                  <div className="mt-6">
                    <ShareBox text={shareText} dark />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <OttoButton variant="ghost" onClick={lookAround}>
                      Look around
                    </OttoButton>
                  </div>

                  <div className="game-glass mt-5 flex items-center justify-center rounded-full px-5 py-3 font-game-ui text-[15px] font-bold">
                    <MidnightCountdown prefix="New search in" />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <Link
                      href="/krillion-unblocked"
                      className="inline-flex min-h-[44px] items-center rounded-full bg-[#FF2E63]/90 px-6 font-game-ui text-sm font-extrabold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] hover:bg-[#FF2E63]"
                    >
                      Play Krillion
                    </Link>
                    <Link
                      href="/krillion-city"
                      style={{ color: "#7DE9F7" }}
                      className="game-glass inline-flex min-h-[44px] items-center rounded-full px-6 font-game-ui text-sm font-extrabold hover:bg-[rgba(8,28,44,0.75)]"
                    >
                      Play Krillion City
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* after "Look around" closed the results card, bring it back */}
            {hideResults && (phase === "finished" || phase === "locked") && record && (
              <div className="mt-6 flex justify-center">
                <OttoButton variant="ghost" onClick={() => setHideResults(false)}>
                  Show my result
                </OttoButton>
              </div>
            )}
          </>
        )}
      </div>

      {/* ---------- "Have you seen Otto?" dialog ---------- */}
      {clueOpen && scene && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2233]/60 p-4 backdrop-blur-[2px]"
          onClick={() => setClueOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Have you seen Otto?"
        >
          <div
            className="game-glass relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setClueOpen(false)}
              aria-label="Close"
              className="game-glass absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-lg font-black transition-transform hover:scale-105 active:scale-95"
            >
              ✕
            </button>
            <h2 className="pr-8 text-center font-game-ui text-2xl font-black text-white">
              Have you seen Otto?
            </h2>
            <div className="mt-5 flex justify-center">
              <OttoPortrait fig={scene.target} size={160} idSuffix="dialog" />
            </div>
            <p className="mt-4 text-center font-game-ui text-[15px] font-bold leading-relaxed text-white">
              Today Otto is {articleFor(speciesLabel(scene.target.species))}{" "}
              {speciesLabel(scene.target.species)}, at {scene.theme.label}.
            </p>
            <OttoChecklist fig={scene.target} />
            <p className="mt-4 text-center font-game-ui text-[13px] font-semibold leading-relaxed text-white/75">
              Only one animal in the picture matches every line.
            </p>
          </div>
        </div>
      )}

      {/* H11: paused overlay — the search clock is frozen until Resume. */}
      {paused && phase === "searching" && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#020810]/85 px-5 text-center"
          role="status"
          aria-live="polite"
        >
          <p className="font-game-ui text-[24px] font-black tracking-[0.08em] text-white">
            ❚❚ PAUSED
          </p>
          <p className="max-w-sm font-game-ui text-[13px] font-semibold leading-relaxed text-white/75">
            Your search clock is stopped — take your time, then look back in.
          </p>
          <OttoButton onClick={resumeGame}>RESUME</OttoButton>
        </div>
      )}
    </section>
  );
}

export function OttoGame({
  onBootComplete,
  startRequest,
}: {
  onBootComplete?: (phase: "ready" | "locked" | "searching") => void;
  startRequest?: number;
} = {}) {
  return (
    <SoundProvider>
      <OttoGameInner onBootComplete={onBootComplete} startRequest={startRequest} />
    </SoundProvider>
  );
}
