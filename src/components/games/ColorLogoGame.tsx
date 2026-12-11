"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  COLOR_LOGOS,
  LOGOS_PER_ROUND,
  coloredParts,
  type ColorLogo,
  type LogoPart,
} from "@/data/color-logos";
import {
  loadBest,
  readJSON,
  saveBestIfHigher,
  writeJSON,
} from "@/lib/storage";
import { colorLogoShare } from "@/lib/share";
import { shuffled } from "@/lib/daily";
import { ShareBox } from "@/components/game/ShareBox";

/**
 * Color Logo — restore a famous brand logo's true colour from memory.
 *
 * A logo is shown with ONE part recoloured wrong (always at least 60°
 * away around the hue wheel). The player rebuilds the true colour with
 * hue / saturation / brightness sliders, starting on the wrong colour.
 * Scoring uses CIEDE2000 (ΔE00): score = 10 × exp(−(ΔE00 ÷ 30)^1.4)
 * per logo, 3 logos per round, round out of 30. Unlimited rounds, no
 * timer. Best round + average live in localStorage. Rounds are dealt
 * from a shuffled deck, so no logo repeats until the whole library
 * has been dealt.
 *
 * All logos are simple original SVG shapes drawn in code — no copied
 * logo files. See src/data/color-logos.ts.
 */

/* ================= colour maths (pure functions) =================
   Implemented here from the standard public definitions:
   HSB/HSV conversion, sRGB → CIELAB (D65), and CIEDE2000
   (Sharma et al. 2005, kL = kC = kH = 1). No copied code.
   -- COLOUR-MATH-START -- */

export interface Hsb {
  h: number; // 0–360
  s: number; // 0–100
  b: number; // 0–100
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Lab {
  l: number;
  a: number;
  b: number;
}

function hexToRgb(hex: string): Rgb {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const two = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${two(r)}${two(g)}${two(b)}`.toUpperCase();
}

function rgbToHsb({ r, g, b }: Rgb): Hsb {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  return {
    // % 360: a hue of 359.6 rounds to 360, which is the same colour as 0
    h: Math.round(h) % 360,
    s: Math.round(max === 0 ? 0 : (d / max) * 100),
    b: Math.round(max * 100),
  };
}

function hsbToRgb({ h, s, b }: Hsb): Rgb {
  const sv = s / 100;
  const bv = b / 100;
  const c = bv * sv;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = bv - c;
  let r = 0;
  let g = 0;
  let bl = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    bl = x;
  } else if (h < 240) {
    g = x;
    bl = c;
  } else if (h < 300) {
    r = x;
    bl = c;
  } else {
    r = c;
    bl = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((bl + m) * 255),
  };
}

function hsbToHex(hsb: Hsb): string {
  return rgbToHex(hsbToRgb(hsb));
}

/** sRGB hex → CIELAB under the D65 illuminant. */
function hexToLab(hex: string): Lab {
  const { r, g, b } = hexToRgb(hex);
  const linear = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = linear(r);
  const gl = linear(g);
  const bl = linear(b);
  // sRGB → XYZ (D65)
  const x = rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  const z = rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041;
  // XYZ → Lab, D65 white point (0.95047, 1.0, 1.08883)
  const f = (t: number) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = f(x / 0.95047);
  const fy = f(y);
  const fz = f(z / 1.08883);
  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

const DEG = Math.PI / 180;

/**
 * CIEDE2000 colour difference (ΔE00). 0 = identical; ~1 = barely
 * visible to a trained eye; ~2.3 = a just-noticeable difference for
 * most people. Standard definition, kL = kC = kH = 1.
 */
function deltaE2000(lab1: Lab, lab2: Lab): number {
  const { l: L1, a: a1, b: b1 } = lab1;
  const { l: L2, a: a2, b: b2 } = lab2;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;

  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const hue = (ap: number, b: number, cp: number) => {
    if (cp === 0) return 0;
    const h = Math.atan2(b, ap) / DEG;
    return h < 0 ? h + 360 : h;
  };
  const h1p = hue(a1p, b1, C1p);
  const h2p = hue(a2p, b2, C2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * DEG);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * DEG) +
    0.24 * Math.cos(2 * hbarp * DEG) +
    0.32 * Math.cos((3 * hbarp + 6) * DEG) -
    0.2 * Math.cos((4 * hbarp - 63) * DEG);

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const Rc = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + Math.pow(25, 7)));
  const Sl =
    1 + (0.015 * Math.pow(Lbarp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbarp - 50, 2));
  const Sc = 1 + 0.045 * Cbarp;
  const Sh = 1 + 0.015 * Cbarp * T;
  const Rt = -Math.sin(2 * dTheta * DEG) * Rc;

  const dL = dLp / Sl;
  const dC = dCp / Sc;
  const dH = dHp / Sh;
  return Math.sqrt(dL * dL + dC * dC + dH * dH + Rt * dC * dH);
}

/** Points for one logo: 10 × exp(−(ΔE00 ÷ 30)^1.4). */
function scoreFromDeltaE(dE: number): number {
  return 10 * Math.exp(-Math.pow(dE / 30, 1.4));
}

/* -- COLOUR-MATH-END -- */
/* ================= end colour maths ================= */

/** Plain-words verdict for a colour difference. */
function verdictFor(dE: number): string {
  if (dE < 1) return "A perfect match — the eye cannot tell them apart.";
  if (dE < 2) return "Nearly identical — only an expert would spot the difference.";
  if (dE < 5) return "Very close — a small difference if you look carefully.";
  if (dE < 10) return "In the right family, but clearly a different shade.";
  if (dE < 20) return "Noticeably different — the wrong neighbourhood of the colour wheel.";
  return "A different colour entirely.";
}

interface DealtLogo {
  logo: ColorLogo;
  part: LogoPart;
  wrong: Hsb;
}

interface LogoResult {
  logo: ColorLogo;
  part: LogoPart;
  playerHex: string;
  trueHex: string;
  deltaE: number;
  score: number;
}

type Phase = "ready" | "playing" | "reveal" | "summary";

const ROUNDS_KEY = "krillion:color-logo:rounds";
const MAX_STORED_ROUNDS = 50;
/* Fun pass: a "sharp" logo is one scored 8+ — a run of them in a row
   is a sharp streak, shown live and remembered as a personal best. */
const SHARP_MIN = 8;
const BEST_STREAK_KEY = "krillion:color-logo:best-streak";

/** Trailing run of logos scored SHARP_MIN or better. */
function sharpStreakOf(rs: LogoResult[]): number {
  let n = 0;
  for (let i = rs.length - 1; i >= 0; i--) {
    if (rs[i].score >= SHARP_MIN) n++;
    else break;
  }
  return n;
}

/**
 * The wrong colour: hue at least 60° away from the true colour around
 * the wheel (offset 60–300° either way), saturation and brightness
 * random (kept bright enough to see clearly).
 */
function randomWrongColor(trueHsb: Hsb): Hsb {
  const dir = Math.random() < 0.5 ? -1 : 1;
  const offset = 60 + Math.random() * 240;
  const h = (((trueHsb.h + dir * offset) % 360) + 360) % 360;
  return {
    // % 360: a hue of 359.6 rounds to 360, which is the same colour as 0
    h: Math.round(h) % 360,
    s: Math.round(25 + Math.random() * 75),
    b: Math.round(40 + Math.random() * 60),
  };
}

/**
 * The dealing deck: a shuffled copy of the whole library. Each round
 * draws the next 3 logos off the top, and the deck is only reshuffled
 * once every logo has been dealt — so no logo repeats until the whole
 * library is exhausted (55 rounds at 164 logos). At the reshuffle
 * seam, logos already picked for the current round are left out of
 * the fresh deck so a round never contains the same logo twice.
 */
function dealRound(deckRef: React.MutableRefObject<ColorLogo[]>): DealtLogo[] {
  const picked: ColorLogo[] = [];
  while (picked.length < LOGOS_PER_ROUND) {
    if (deckRef.current.length === 0) {
      deckRef.current = shuffled(COLOR_LOGOS.filter((l) => !picked.includes(l)), Math.random);
    }
    picked.push(deckRef.current.pop()!);
  }
  return picked.map((logo) => {
    const parts = coloredParts(logo);
    const part = parts[Math.floor(Math.random() * parts.length)];
    const trueHsb = rgbToHsb(hexToRgb(part.color));
    return { logo, part, wrong: randomWrongColor(trueHsb) };
  });
}

/* ---------- SVG rendering ---------- */

type SvgProps = React.SVGProps<SVGSVGElement>;

/** One logo part as an SVG element, filled (or stroked) with `fill`. */
function PartShape({ part, fill }: { part: LogoPart; fill: string }) {
  const isStroke = typeof part.attrs.strokeWidth !== "undefined";
  const base: SvgProps = isStroke
    ? { fill: "none", stroke: fill, strokeLinecap: "round", ...part.attrs }
    : { fill, ...part.attrs };
  switch (part.kind) {
    case "circle":
      return <circle {...(base as unknown as React.SVGProps<SVGCircleElement>)} />;
    case "ellipse":
      return <ellipse {...(base as unknown as React.SVGProps<SVGEllipseElement>)} />;
    case "rect":
      return <rect {...(base as unknown as React.SVGProps<SVGRectElement>)} />;
    case "path":
      return <path {...(base as unknown as React.SVGProps<SVGPathElement>)} />;
    case "polygon":
      return <polygon {...(base as unknown as React.SVGProps<SVGPolygonElement>)} />;
  }
}

/**
 * The traced outline around the target part: a white halo plus a
 * marching-ants dashed dark line, so the player always knows which
 * part to fix.
 */
function TraceShape({ part }: { part: LogoPart }) {
  const isStroke = typeof part.attrs.strokeWidth !== "undefined";
  if (isStroke) {
    const w = Number(part.attrs.strokeWidth) || 8;
    const halo = { ...part, attrs: { ...part.attrs, strokeWidth: w + 9 } };
    const dash = { ...part, attrs: { ...part.attrs, strokeWidth: w + 5 } };
    return (
      <>
        <PartShape part={halo} fill="#FFFFFF" />
        <g className="cl-trace" strokeDasharray="8 6">
          <PartShape part={dash} fill="#111827" />
        </g>
      </>
    );
  }
  return (
    <>
      <g fill="none" stroke="#FFFFFF" strokeWidth={7}>
        <PartShape part={part} fill="none" />
      </g>
      <g
        className="cl-trace"
        fill="none"
        stroke="#111827"
        strokeWidth={3}
        strokeDasharray="8 6"
      >
        <PartShape part={part} fill="none" />
      </g>
    </>
  );
}

/** The full logo, with the target part in `targetColor` (and traced). */
function LogoSvg({
  logo,
  targetPartId,
  targetColor,
  trace = false,
  className,
}: {
  logo: ColorLogo;
  targetPartId: string;
  targetColor: string;
  trace?: boolean;
  className?: string;
}) {
  const target = logo.parts.find((p) => p.id === targetPartId);
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      role="img"
      aria-label={`${logo.brand} logo`}
    >
      {logo.parts.map((p) => (
        <PartShape
          key={p.id}
          part={p}
          fill={p.id === targetPartId ? targetColor : p.color}
        />
      ))}
      {trace && target && <TraceShape part={target} />}
    </svg>
  );
}

/**
 * The logo zoomed in on the target part (a 100×100 crop of the
 * 200×200 canvas centred on the part's focus point).
 */
function ZoomedLogo({
  logo,
  targetPartId,
  targetColor,
}: {
  logo: ColorLogo;
  targetPartId: string;
  targetColor: string;
}) {
  const target = logo.parts.find((p) => p.id === targetPartId);
  const [fx, fy] = target?.focus ?? [50, 50];
  const cx = Math.min(150, Math.max(50, (fx / 100) * 200));
  const cy = Math.min(150, Math.max(50, (fy / 100) * 200));
  return (
    <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
      <svg
        viewBox={`${cx - 50} ${cy - 50} 100 100`}
        className="aspect-square w-full"
        role="img"
        aria-label={`${logo.brand} logo, zoomed in on ${target?.label ?? "the part"}`}
      >
        {logo.parts.map((p) => (
          <PartShape
            key={p.id}
            part={p}
            fill={p.id === targetPartId ? targetColor : p.color}
          />
        ))}
      </svg>
    </div>
  );
}

/* ---------- sliders ---------- */

function Slider({
  label,
  value,
  max,
  display,
  gradient,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
  gradient: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between font-game-ui text-[13px] font-extrabold tracking-wide text-ink">
        <span>{label}</span>
        <span className="rounded-md bg-black/5 px-2 py-0.5 font-mono text-[12px] font-bold">
          {display}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="cl-slider"
        style={{ background: gradient }}
        aria-label={label}
      />
    </label>
  );
}

/* ---------- the game ---------- */

export function ColorLogoGame() {
  const [phase, setPhase] = useState<Phase>("ready");
  const deckRef = useRef<ColorLogo[]>([]);
  const [round, setRound] = useState<DealtLogo[]>([]);
  const [index, setIndex] = useState(0);
  const [hsb, setHsb] = useState<Hsb>({ h: 0, s: 80, b: 90 });
  const [results, setResults] = useState<LogoResult[]>([]);
  const [best, setBest] = useState(0);
  const [average, setAverage] = useState<number | null>(null);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  /* best + average live on the device — load after mount */
  useEffect(() => {
    setBest(loadBest("color-logo"));
    setBestStreak(readJSON<number>(BEST_STREAK_KEY, 0));
    const stored = readJSON<number[]>(ROUNDS_KEY, []);
    if (stored.length > 0) {
      setRoundsPlayed(stored.length);
      setAverage(stored.reduce((a, b) => a + b, 0) / stored.length);
    }
  }, []);

  const current = round[index];
  const playerHex = hsbToHex(hsb);
  const total = results.reduce((a, r) => a + r.score, 0);

  const startRound = useCallback(() => {
    const dealt = dealRound(deckRef);
    setRound(dealt);
    setResults([]);
    setIndex(0);
    setHsb(dealt[0].wrong);
    setPhase("playing");
  }, []);

  const submit = useCallback(() => {
    if (!current) return;
    const dE = deltaE2000(hexToLab(playerHex), hexToLab(current.part.color));
    setResults((prev) => [
      ...prev,
      {
        logo: current.logo,
        part: current.part,
        playerHex,
        trueHex: current.part.color,
        deltaE: dE,
        score: scoreFromDeltaE(dE),
      },
    ]);
    setPhase("reveal");
  }, [current, playerHex]);

  const next = useCallback(() => {
    if (index + 1 < round.length) {
      const nxt = round[index + 1];
      setIndex(index + 1);
      setHsb(nxt.wrong);
      setPhase("playing");
      return;
    }
    /* round over — record best + average + best sharp streak */
    const finalTotal = Math.round(total * 10) / 10;
    setBest(saveBestIfHigher("color-logo", finalTotal));
    const streak = sharpStreakOf(results);
    if (streak > bestStreak) {
      writeJSON(BEST_STREAK_KEY, streak);
      setBestStreak(streak);
    }
    const stored = readJSON<number[]>(ROUNDS_KEY, []);
    const nextStored = [...stored, finalTotal].slice(-MAX_STORED_ROUNDS);
    writeJSON(ROUNDS_KEY, nextStored);
    setRoundsPlayed(nextStored.length);
    setAverage(nextStored.reduce((a, b) => a + b, 0) / nextStored.length);
    setPhase("summary");
  }, [index, round, total, results, bestStreak]);

  /* slider track gradients, rebuilt from the current colour */
  const hueGradient =
    "linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)";
  const satGradient = `linear-gradient(to right, ${hsbToHex({ ...hsb, s: 0 })}, ${hsbToHex({ ...hsb, s: 100 })})`;
  const briGradient = `linear-gradient(to right, ${hsbToHex({ ...hsb, b: 0 })}, ${hsbToHex({ ...hsb, b: 100 })})`;

  const lastResult = results[results.length - 1];
  const streakNow = sharpStreakOf(results);
  const perfectCount = results.filter((r) => r.deltaE < 1).length;

  /* ready-screen preview: 3 different logos on every visit.
     Picked in an effect (client-only) so the server render and the first
     client render match — shuffling during render caused a hydration error. */
  const [previewLogos, setPreviewLogos] = useState(() => COLOR_LOGOS.slice(0, 3));
  useEffect(() => {
    setPreviewLogos(shuffled(COLOR_LOGOS, Math.random).slice(0, 3));
  }, []);

  return (
    <section
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#fdf6ec] via-[#f2f0ff] to-[#eef7f3]"
      aria-label="Color Logo game"
    >
      {/* soft colour blobs behind the card */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-16 top-10 h-56 w-56 rounded-full bg-[#FF6B6B]/20 blur-3xl" />
        <div className="absolute right-[8%] top-32 h-64 w-64 rounded-full bg-[#4D96FF]/20 blur-3xl" />
        <div className="absolute bottom-10 left-[30%] h-56 w-56 rounded-full bg-[#FFD93D]/25 blur-3xl" />
        <div className="absolute bottom-24 right-[18%] h-48 w-48 rounded-full bg-[#6BCB77]/20 blur-3xl" />
      </div>

      <style>{`
        /* F-mobile: 44px touch height on the sliders — the visible
           track stays 18px (via the runnable-track pseudo-elements,
           which inherit the gradient from the input's inline style)
           while the whole 44px row grabs. */
        .cl-slider { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; background: transparent; outline: none; cursor: pointer; }
        .cl-slider::-webkit-slider-runnable-track { height: 18px; border-radius: 999px; border: 1px solid rgba(0,0,0,0.14); background: inherit; }
        .cl-slider::-moz-range-track { height: 18px; border-radius: 999px; border: 1px solid rgba(0,0,0,0.14); background: inherit; }
        .cl-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 30px; height: 30px; border-radius: 50%; background: #fff; border: 2px solid rgba(0,0,0,0.28); box-shadow: 0 2px 6px rgba(0,0,0,0.28); cursor: grab; }
        .cl-slider::-moz-range-thumb { width: 30px; height: 30px; border-radius: 50%; background: #fff; border: 2px solid rgba(0,0,0,0.28); box-shadow: 0 2px 6px rgba(0,0,0,0.28); cursor: grab; }
        .cl-slider:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 3px; }
        @keyframes cl-march { to { stroke-dashoffset: -28; } }
        .cl-trace { animation: cl-march 1s linear infinite; }
        @keyframes cl-pop { 0% { transform: scale(0.85); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        .cl-pop { animation: cl-pop 0.35s ease-out; }
      `}</style>

      <div className="relative z-10 mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
        {/* header */}
        <div className="text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 font-game-ui text-[11px] font-extrabold uppercase tracking-[0.2em] text-ink/60 backdrop-blur">
            Brand colour quiz · Free · Unlimited rounds
          </p>
          <h2 className="mt-3 font-game-ui text-4xl font-black tracking-tight text-ink sm:text-5xl">
            Color Logo
          </h2>
          <p className="mx-auto mt-2 max-w-md font-game-ui text-[15px] font-semibold leading-relaxed text-ink/60">
            One part of a famous logo has the wrong colour. Rebuild the real
            one from memory — three sliders, no timer.
          </p>
          {(best > 0 || average !== null) && (
            <p className="mt-3 font-game-ui text-[12px] font-extrabold tracking-[0.12em] text-ink/50">
              {best > 0 && <>BEST ROUND {best.toFixed(1)} / 30</>}
              {best > 0 && average !== null && " · "}
              {average !== null && <>AVERAGE {average.toFixed(1)} / 30</>}
              {bestStreak > 0 && <> · BEST SHARP STREAK 🔥 {bestStreak}</>}
              {roundsPlayed > 0 && <> · {roundsPlayed} ROUND{roundsPlayed === 1 ? "" : "S"} PLAYED</>}
            </p>
          )}
        </div>

        <div className="mt-7 rounded-3xl border border-white/70 bg-white/75 p-5 shadow-[0_16px_50px_rgba(20,30,60,0.12)] backdrop-blur sm:p-7">
          {/* M22: polite live region — reveal scores and the round total. */}
          <p aria-live="polite" className="sr-only">
            {phase === "reveal" && lastResult && current
              ? `Logo ${index + 1} of ${round.length}: ${lastResult.logo.brand} — ${lastResult.score.toFixed(1)} out of 10. Colour difference ${lastResult.deltaE.toFixed(1)}. ${verdictFor(lastResult.deltaE)} Running total ${total.toFixed(1)} out of 30.`
              : phase === "summary"
                ? `Round complete — ${total.toFixed(1)} points out of 30.`
                : ""}
          </p>
          {/* ---------- ready ---------- */}
          {phase === "ready" && (
            <div className="text-center">
              <div className="mx-auto grid max-w-md grid-cols-3 gap-3">
                {previewLogos.map((logo) => (
                  <div
                    key={logo.id}
                    className="rounded-2xl border border-black/5 bg-white p-2"
                  >
                    <LogoSvg
                      logo={logo}
                      targetPartId=""
                      targetColor="#000000"
                      className="mx-auto h-20 w-20"
                    />
                    <p className="mt-1 font-game-ui text-[11px] font-extrabold text-ink/60">
                      {logo.brand}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mx-auto mt-5 max-w-md font-game-ui text-[15px] font-semibold leading-relaxed text-ink/70">
                Each round shows you <strong className="text-ink">3 logos</strong>,
                each with one part coloured wrong. Slide hue, saturation and
                brightness until it looks right, then check how close you got —
                scored out of 10 per logo, 30 per round.
              </p>
              <button
                type="button"
                onClick={startRound}
                className="mt-6 inline-flex h-13 min-h-[52px] items-center rounded-full bg-[#1d4ed8] px-8 font-game-ui text-[15px] font-black tracking-[0.08em] text-white shadow-[0_8px_24px_rgba(29,78,216,0.4)] transition hover:bg-[#1e40af]"
              >
                START A ROUND →
              </button>
              <p className="mt-4 font-game-ui text-[11px] font-bold tracking-[0.15em] text-ink/45">
                NO ACCOUNT · NO TIMER · PLAY AS MANY ROUNDS AS YOU LIKE
              </p>
            </div>
          )}

          {/* ---------- playing ---------- */}
          {phase === "playing" && current && (
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="font-game-ui text-[12px] font-extrabold tracking-[0.15em] text-ink/50">
                  LOGO {index + 1} OF {round.length}
                </p>
                <div className="flex gap-1.5" aria-hidden="true">
                  {round.map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-8 rounded-full ${
                        i < index
                          ? "bg-[#1d4ed8]"
                          : i === index
                            ? "bg-[#1d4ed8]/60"
                            : "bg-black/10"
                      }`}
                    />
                  ))}
                </div>
                <p className="font-game-ui text-[12px] font-extrabold tracking-[0.15em] text-ink/50">
                  SCORE {total.toFixed(1)}
                </p>
              </div>
              {streakNow >= 2 && (
                <p className="mt-2 text-center font-game-ui text-[12px] font-black tracking-[0.15em] text-[#b45309]">
                  🔥 SHARP STREAK ×{streakNow} — {streakNow} logos in a row at 8+
                </p>
              )}

              <p className="mt-4 text-center font-game-ui text-[17px] font-extrabold leading-snug text-ink sm:text-[19px]">
                Fix {current.part.label} of the{" "}
                <span className="text-[#1d4ed8]">{current.logo.brand}</span> logo
              </p>
              <p className="mt-1 text-center font-game-ui text-[12px] font-bold tracking-[0.12em] text-ink/45">
                {current.logo.hint.toUpperCase()} · THE DASHED OUTLINE MARKS THE
                PART TO FIX
              </p>

              {/* the logo, with the wrong-coloured part traced */}
              <div className="mx-auto mt-4 max-w-[300px] rounded-2xl border border-black/10 bg-white p-3 shadow-sm">
                <LogoSvg
                  logo={current.logo}
                  targetPartId={current.part.id}
                  targetColor={playerHex}
                  trace
                  className="mx-auto h-48 w-48 sm:h-64 sm:w-64"
                />
              </div>

              {/* current colour preview */}
              <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-3">
                <span
                  className="h-10 w-10 shrink-0 rounded-full border border-black/15 shadow-inner"
                  style={{ backgroundColor: playerHex }}
                  aria-hidden="true"
                />
                <p className="font-game-ui text-[14px] font-bold text-ink/70">
                  Your colour:{" "}
                  <span className="font-mono text-[15px] font-black text-ink">
                    {playerHex}
                  </span>
                </p>
              </div>

              {/* the three sliders — arrow keys work on a focused slider */}
              <div className="mx-auto mt-5 max-w-md space-y-4">
                <Slider
                  label="Hue"
                  value={hsb.h}
                  max={360}
                  display={`${hsb.h}°`}
                  gradient={hueGradient}
                  // % 360: the far right of the track is 360°, the same colour as 0°
                  onChange={(v) => setHsb((p) => ({ ...p, h: v % 360 }))}
                />
                <Slider
                  label="Saturation"
                  value={hsb.s}
                  max={100}
                  display={`${hsb.s}%`}
                  gradient={satGradient}
                  onChange={(v) => setHsb((p) => ({ ...p, s: v }))}
                />
                <Slider
                  label="Brightness"
                  value={hsb.b}
                  max={100}
                  display={`${hsb.b}%`}
                  gradient={briGradient}
                  onChange={(v) => setHsb((p) => ({ ...p, b: v }))}
                />
              </div>
              <p className="mt-3 text-center font-game-ui text-[11px] font-bold text-ink/40">
                Tip: click a slider, then use the ← → arrow keys for fine
                adjustments.
              </p>
              <p className="mt-2 text-center">
                <button
                  type="button"
                  onClick={() => setHsb(current.wrong)}
                  className="font-game-ui text-[12px] font-extrabold tracking-[0.08em] text-[#1d4ed8] underline underline-offset-2 transition hover:text-[#1e40af]"
                >
                  RESET SLIDERS TO THE WRONG COLOUR
                </button>
              </p>

              {/* F-mobile: the submit lives in a fixed bottom bar (see
                  below the card) — a sticky one cannot pin here
                  because the section clips overflow. */}

            </div>
          )}

          {/* ---------- reveal ---------- */}
          {phase === "reveal" && lastResult && current && (
            <div className="cl-pop">
              <p className="text-center font-game-ui text-[12px] font-extrabold tracking-[0.15em] text-ink/50">
                LOGO {index + 1} OF {round.length} · {lastResult.logo.brand.toUpperCase()}
              </p>
              <p className="mt-3 text-center font-game-ui text-[34px] font-black leading-none text-ink sm:text-[40px]">
                {lastResult.score.toFixed(1)}{" "}
                <span className="text-[18px] font-extrabold text-ink/40">/ 10</span>
              </p>
              {lastResult.deltaE < 1 && (
                <p className="mx-auto mt-3 w-fit rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 py-1.5 font-game-ui text-[12px] font-black tracking-[0.12em] text-[#0B2233] shadow-[0_8px_22px_rgba(245,194,66,0.5)]">
                  ★ PERFECT MATCH — the eye cannot tell them apart
                </p>
              )}
              {streakNow >= 2 && lastResult.deltaE >= 1 && (
                <p className="mt-3 text-center font-game-ui text-[12px] font-black tracking-[0.15em] text-[#b45309]">
                  🔥 SHARP STREAK ×{streakNow}
                </p>
              )}
              <p className="mt-2 text-center font-game-ui text-[14px] font-bold text-ink/60">
                Colour difference (ΔE00): {lastResult.deltaE.toFixed(1)}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-center font-game-ui text-[14px] font-semibold leading-relaxed text-ink/70">
                {verdictFor(lastResult.deltaE)}
              </p>

              <div className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-4">
                <div>
                  <ZoomedLogo
                    logo={lastResult.logo}
                    targetPartId={lastResult.part.id}
                    targetColor={lastResult.playerHex}
                  />
                  <p className="mt-2 text-center font-game-ui text-[12px] font-extrabold tracking-wide text-ink/60">
                    YOUR COLOUR
                  </p>
                  <p className="text-center font-mono text-[14px] font-black text-ink">
                    {lastResult.playerHex}
                  </p>
                </div>
                <div>
                  <ZoomedLogo
                    logo={lastResult.logo}
                    targetPartId={lastResult.part.id}
                    targetColor={lastResult.trueHex}
                  />
                  <p className="mt-2 text-center font-game-ui text-[12px] font-extrabold tracking-wide text-ink/60">
                    THE REAL COLOUR
                  </p>
                  <p className="text-center font-mono text-[14px] font-black text-ink">
                    {lastResult.trueHex}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-center font-game-ui text-[12px] font-bold text-ink/45">
                Zoomed in on {lastResult.part.label} · running total{" "}
                {total.toFixed(1)} / 30
              </p>

              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex min-h-[52px] items-center rounded-full bg-[#1d4ed8] px-8 font-game-ui text-[15px] font-black tracking-[0.08em] text-white shadow-[0_8px_24px_rgba(29,78,216,0.4)] transition hover:bg-[#1e40af]"
                >
                  {index + 1 < round.length ? "NEXT LOGO →" : "SEE MY ROUND →"}
                </button>
              </div>
            </div>
          )}

          {/* ---------- summary ---------- */}
          {phase === "summary" && (
            <div className="text-center">
              <p className="font-game-ui text-[12px] font-extrabold tracking-[0.2em] text-ink/50">
                ROUND COMPLETE
              </p>
              <p className="cl-pop mt-3 font-game-ui text-[52px] font-black leading-none text-ink sm:text-[60px]">
                {total.toFixed(1)}
                <span className="text-[22px] font-extrabold text-ink/40"> / 30</span>
              </p>
              <p className="mt-2 font-game-ui text-[14px] font-bold text-ink/60">
                {total >= 27
                  ? "A colour expert's round — your memory for brands is sharp."
                  : total >= 21
                    ? "A strong round — most of those shades live in your head."
                    : total >= 15
                      ? "A solid round — a few shades are still hiding from you."
                      : "A tricky round — the real colours will stick better next time."}
              </p>
              <p className="mt-2 font-game-ui text-[12px] font-extrabold tracking-[0.12em] text-ink/50">
                BEST {best.toFixed(1)} / 30
                {average !== null && <> · AVERAGE {average.toFixed(1)} / 30</>}
                {perfectCount > 0 && (
                  <> · ★ {perfectCount} PERFECT MATCH{perfectCount === 1 ? "" : "ES"}</>
                )}
                {bestStreak > 0 && <> · BEST SHARP STREAK 🔥 {bestStreak}</>}
              </p>

              <div className="mt-5 text-left">
                <ShareBox text={colorLogoShare(total, best, results.map((r) => r.score))} label="Share your round" />
              </div>

              <div className="mx-auto mt-6 max-w-md space-y-2 text-left">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white px-4 py-3"
                  >
                    <div className="flex shrink-0 -space-x-1.5">
                      <span
                        className="h-7 w-7 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: r.playerHex }}
                        title={`Your colour ${r.playerHex}`}
                      />
                      <span
                        className="h-7 w-7 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: r.trueHex }}
                        title={`Real colour ${r.trueHex}`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-game-ui text-[14px] font-extrabold text-ink">
                        {r.logo.brand}
                      </p>
                      <p className="truncate font-game-ui text-[12px] font-semibold text-ink/50">
                        {r.part.label} · ΔE {r.deltaE.toFixed(1)}
                      </p>
                    </div>
                    <p className="shrink-0 font-game-ui text-[16px] font-black text-ink">
                      {r.score.toFixed(1)}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={startRound}
                className="mt-6 inline-flex min-h-[52px] items-center rounded-full bg-[#1d4ed8] px-8 font-game-ui text-[15px] font-black tracking-[0.08em] text-white shadow-[0_8px_24px_rgba(29,78,216,0.4)] transition hover:bg-[#1e40af]"
              >
                PLAY ANOTHER ROUND →
              </button>
            </div>
          )}
        </div>

        {/* trademark note, right under the game */}
        <p className="mx-auto mt-5 max-w-xl text-center font-game-ui text-[12px] font-semibold leading-relaxed text-ink/45">
          The logos in this game are simplified original drawings inspired by
          well-known brands, shown only so you can identify the company in a
          quiz. Color Logo is not affiliated with or endorsed by any brand
          owner.{" "}
          <a href="/contact" className="font-extrabold text-[#1d4ed8] underline">
            Trademark owners can request removal here.
          </a>
        </p>
      </div>

      {/* F-mobile: CHECK pinned to the viewport bottom while playing,
          so the player adjusts the sliders with the submit always in
          view instead of scrolling down blind. Fixed (not sticky):
          the section's overflow-hidden clips sticky positioning. */}
      {phase === "playing" && current && (
        <div className="fixed bottom-3 left-1/2 z-30 w-max -translate-x-1/2">
          <span className="block rounded-full bg-white/85 px-2 py-2 shadow-[0_8px_24px_rgba(20,30,60,0.25)] backdrop-blur">
            <button
              type="button"
              onClick={submit}
              className="inline-flex min-h-[52px] items-center whitespace-nowrap rounded-full bg-[#1d4ed8] px-8 font-game-ui text-[15px] font-black tracking-[0.08em] text-white shadow-[0_8px_24px_rgba(29,78,216,0.4)] transition hover:bg-[#1e40af]"
            >
              CHECK MY COLOUR →
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
