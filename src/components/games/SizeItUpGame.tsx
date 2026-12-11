"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  dealRun,
  formatArea,
  formatSize,
  nearestFamiliar,
  ROUND_WEIGHTS,
  scoreFromFactor,
  sizeLabel,
  sizeRatio,
  verdictFor,
  type SizeItem,
  type SizeRound,
} from "@/data/size-items";
import {
  NavyButton,
  PixelCta,
  PixelLogo,
  SoundButton,
  SoundProvider,
  useGameSound,
} from "@/components/game/ArcadeUI";
import { ShareBox } from "@/components/game/ShareBox";
import { sizeItUpShare } from "@/lib/share";

/**
 * Size It Up — rebuilt v66 to the competitor's layout (our own code,
 * our ocean theme): one shared dark-blue grid stage, difficulty pills
 * on top, score row + Restart, "Scale {Target} to its true size"
 * headline, drag handle with a live size tooltip, a ruler along the
 * stage's bottom edge that IS the slider, and a compact Lock it in
 * row underneath. The whole game fits in one viewport — no
 * min-height 100vh section, compact stage, tight vertical rhythm.
 *
 * v67: the REVEAL fits one viewport too — shorter stage
 * (31vh), tighter rhythm and a two-line reveal panel (the
 * familiar-terms + ghost lines merged into one compact line);
 * the playing state is untouched.
 *
 * Kept from before: the 232-item bank + lifetime dealing (dealRun,
 * 150-item recency, round 3 always an area round), the verified
 * scoring curve + weights, zoom ±3 scaling both outlines together,
 * keyboard (arrows resize, Enter locks in), mute, share, best score
 * in localStorage, the polite live region, and the reveal ghost.
 *
 * Dropped: the two side-by-side panels, the separate ScaleRuler card,
 * the separate range slider (the ruler is the slider now), the
 * full-width bottom dock, the MODE pill and the PipsChip.
 */

type Phase = "ready" | "playing" | "reveal" | "summary";

const BEST_KEY = "size-it-up-best";
const RECENT_KEY = "size-it-up-recent";
/* Fun pass: a "hot" round scores 70+ — a run of them is a hot
   streak, shown live. Best single round (0–100) is remembered
   on the device, alongside the best run total. */
const HOT_MIN = 70;
const BEST_ROUND_KEY = "size-it-up-best-round";
/* remember the last 150 items dealt (targets + references) so runs
   keep feeling fresh; dealRun ranks by recency, so with a catalogue
   smaller than 150 this degrades to least-recently-dealt-first */
const RECENT_KEEP = 150;

const ZOOM_STEP = 1.6;
/* ruler strip height inside the stage (ticks + labels) */
const RULER_H = 38;
/* difficulty pill labels, in round order — weights x1, x1, x2, x3, x3 */
const DIFF_LABELS = ["EASY", "EASY", "MED ×2", "HARD ×3", "HARD ×3"];

interface RoundResult {
  round: SizeRound;
  score: number;
  weight: number;
  factor: number;
  tooBig: boolean;
}

function loadBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function loadRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/* one silhouette, rendered at `px` (its compared extent in pixels).
   The reference is always white, the target always our pink — the
   colour is the role, not the item. */
function Silhouette({
  item,
  px,
  fill,
  ghost,
  animate,
  label,
}: {
  item: SizeItem;
  px: number;
  fill: string;
  ghost?: boolean;
  animate?: boolean;
  label: string;
}) {
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className="block shrink-0"
      style={{
        transition: animate ? "width 0.9s ease, height 0.9s ease" : undefined,
        opacity: ghost ? 0.35 : 1,
      }}
    >
      <path d={item.path} fill={ghost ? "#FFFFFF" : fill} />
      {item.detail && (
        <path
          d={item.detail}
          fill={ghost ? "#FFFFFF" : (item.detailColor ?? "#FFFFFF")}
          opacity={ghost ? 0.4 : 1}
        />
      )}
    </svg>
  );
}

function dimWord(d: SizeItem["dimension"]): string {
  switch (d) {
    case "length":
      return "long";
    case "height":
      return "tall";
    case "diameter":
      return "across";
    case "wingspan":
      return "wingspan";
    case "area":
      return "in area";
  }
}

/** areas under 10 km² need a decimal — formatArea rounds to whole
    km², so Vatican City (0.49 km²) would read "0 km²" */
function formatAreaFine(areaKm2: number): string {
  if (areaKm2 < 10) {
    const v = Math.round(areaKm2 * 10) / 10;
    return `${v.toLocaleString("en-US")} km²`;
  }
  return formatArea(areaKm2);
}

/** display size with the small-area fix (size-items.ts untouched) */
function displaySizeLabel(item: SizeItem): string {
  if (item.dimension === "area" && item.areaKm2 !== undefined) {
    return `${formatAreaFine(item.areaKm2)} in area`;
  }
  return sizeLabel(item);
}

/* live tooltip text for the guessed size — km AND miles, like the
   competitor's "3,731 km across · 2,318 mi". Area rounds show the
   area in km² and mi²; the ruler ticks stay linear. */
function guessTooltip(round: SizeRound, ratio: number): string {
  const isArea = round.ref.dimension === "area";
  if (isArea && round.ref.areaKm2 !== undefined) {
    const km2 = round.ref.areaKm2 * ratio * ratio;
    const mi2Raw = km2 * 0.386102;
    const mi2 =
      mi2Raw < 10
        ? (Math.round(mi2Raw * 10) / 10).toLocaleString("en-US")
        : Math.round(mi2Raw).toLocaleString("en-US");
    return `${formatAreaFine(km2)} in area · ${mi2} mi²`;
  }
  const sizeM = round.ref.sizeM * ratio;
  const imperial =
    sizeM >= 1000
      ? `${Math.round(sizeM * 0.000621371).toLocaleString("en-US")} mi`
      : `${Math.round(sizeM * 3.28084).toLocaleString("en-US")} ft`;
  return `${formatSize(sizeM)} ${dimWord(round.ref.dimension)} · ${imperial}`;
}

/* nice round tick steps (1-2-5 series) so the ruler reads like a
   real ruler: the step whose tick count is closest to 5, so the
   stage carries about five ticks at any zoom or reference size. */
function niceTicks(maxM: number): number[] {
  if (!(maxM > 0)) return [0];
  const raw = maxM / 5;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const steps = [1, 2, 5, 10].map((m) => m * pow);
  let step = steps[0];
  let best = Infinity;
  for (const s of steps) {
    const d = Math.abs(maxM / s - 5);
    if (d < best) {
      best = d;
      step = s;
    }
  }
  const ticks: number[] = [];
  for (let v = 0; v <= maxM + step * 0.001; v += step) ticks.push(v);
  return ticks;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function SizeItUpInner({
  onBootComplete,
  startRequest,
}: {
  onBootComplete?: () => void;
  startRequest?: number;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [rounds, setRounds] = useState<SizeRound[]>([]);
  const [index, setIndex] = useState(0);
  const [ratio, setRatio] = useState(1); // target size as a multiple of the reference
  const [zoom, setZoom] = useState(0); // -3..3, both outlines scale together
  const [results, setResults] = useState<RoundResult[]>([]);
  const [last, setLast] = useState<RoundResult | null>(null);
  const [best, setBest] = useState(0);
  const [bestRound, setBestRound] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [stageW, setStageW] = useState(0);
  const [stageH, setStageH] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startRatio: number;
  } | null>(null);
  const { play } = useGameSound();

  const round = rounds[index];
  const total = results.reduce((s, r) => s + r.score * r.weight, 0);
  /* Fun pass: trailing hot streak (70+ rounds in a row) + the run's
     longest hot streak — display only, scoring is untouched. */
  const hotStreak = trailingHot(results);
  const runBestHot = longestHot(results);

  /* M22: polite live region — the reveal verdict and the run total,
     so the result is announced, not just shown. */
  const sizeAnnounce =
    phase === "reveal" && last && round
      ? `Round ${index + 1}: ${verdictFor(last.score)} — ${last.score} out of 100. The ${round.target.name} is really ${displaySizeLabel(round.target)}${
          last.score < 100
            ? ` — you made it ${fmtFactor(last.factor)} times too ${last.tooBig ? "big" : "small"}`
            : ""
        }.`
      : phase === "summary"
        ? `Run complete — ${total} points out of 1,000${newBest ? ", a new best score" : ""}.`
        : "";
  const trueRatio = round ? round.target.sizeM / round.ref.sizeM : 1;
  const zoomFactor = Math.pow(ZOOM_STEP, zoom);

  /* ---- stage geometry (measured, so the ruler scale, the drawn
     sizes and the marker all agree at any width or zoom) ---- */
  const playH = Math.max(120, stageH - RULER_H);
  /* reference drawn size: ~26% of the stage width, capped */
  const refBasePx = stageW > 0 ? clamp(stageW * 0.26, 84, 210) : 160;
  const refPx = Math.max(24, refBasePx * zoomFactor);
  const guessPx = Math.max(12, refPx * ratio);
  const truePx = Math.max(12, refPx * trueRatio);
  const shownPx = phase === "reveal" ? truePx : guessPx;
  /* target centre, reference bottom-left — the competitor's layout */
  const targetCx = stageW * 0.56;
  const targetCy = playH * 0.5;
  const refLeft = Math.max(10, stageW * 0.035);
  /* the full ruler width represents this many metres at the current
     zoom — so the marker sits exactly where the drawn size says it
     should, and zooming out stretches the ruler's range */
  const rulerMaxM = round && refPx > 0 ? (round.ref.sizeM * stageW) / refPx : 1;
  const ticks = useMemo(() => niceTicks(rulerMaxM), [rulerMaxM]);
  const guessMarkerPct = clamp((ratio * refPx) / Math.max(1, stageW) * 100, 0, 100);
  const trueMarkerPct = clamp((trueRatio * refPx) / Math.max(1, stageW) * 100, 0, 100);
  /* drag handle sits on the target's top-right corner; the tooltip
     floats above it (below it when the handle is near the top).
     Both are clamped inside the stage, so a target bigger than the
     stage never pushes them off-screen or clips the tooltip. */
  const handleX = clamp(targetCx + shownPx / 2, 18, Math.max(18, stageW - 18));
  const handleY = clamp(targetCy - shownPx / 2, 24, Math.max(24, playH - 12));
  /* tooltip text — the reveal prefixes the true size. Its centre is
     clamped by an estimated width (bold ~7px/char + padding), so a
     long "True size: …" never runs off the stage's edge. */
  const tipText = round
    ? phase === "reveal"
      ? `True size: ${guessTooltip(round, trueRatio)}`
      : guessTooltip(round, ratio)
    : "";
  const tipEstW = tipText.length * (stageW < 480 ? 6.6 : 7.2) + 20;
  const tipLeft = clamp(
    handleX,
    tipEstW / 2 + 8,
    Math.max(tipEstW / 2 + 8, stageW - tipEstW / 2 - 8)
  );
  const tipTop = Math.max(4, handleY > 58 ? handleY - 42 : handleY + 24);
  /* once the target is far wider than the stage it is mostly
     off-screen, so nudge the player to zoom out instead of guessing
     blind */
  const targetTooBig = shownPx > stageW * 0.95 || shownPx > playH * 1.6;
  const guessedSizeM = round ? round.ref.sizeM * ratio : 0;
  const isAreaRound = round?.ref.dimension === "area";
  const guessedAreaKm2 =
    round?.ref.areaKm2 !== undefined ? round.ref.areaKm2 * ratio * ratio : 0;
  const guessText = isAreaRound
    ? formatArea(guessedAreaKm2)
    : formatSize(guessedSizeM);

  /* measure the stage so silhouettes, ruler and handle all share one
     geometry — re-measured on resize and whenever the stage appears */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageW(el.clientWidth);
      setStageH(el.clientHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  useEffect(() => {
    setBest(loadBest());
    try {
      setBestRound(Number(window.localStorage.getItem(BEST_ROUND_KEY) ?? 0) || 0);
    } catch {
      setBestRound(0);
    }
  }, []);

  /* LCP shell handoff (see ReadyShell.tsx, round-2 audit F2): the
     page renders a static ready shell in the SSR HTML and mounts
     this game invisibly behind it. There is no async boot here — the
     game is ready as soon as its chunk loads — so `onBootComplete`
     fires on mount and the shell swaps out immediately. */
  useEffect(() => {
    onBootComplete?.();
  }, [onBootComplete]);

  /* keyboard: arrows resize, Enter locks in — on the stage itself,
     which carries the slider role */
  const onStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (phase !== "playing") return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setRatio((r) => Math.min(50, r * 1.05));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setRatio((r) => Math.max(0.02, r / 1.05));
    } else if (e.key === "Enter") {
      e.preventDefault();
      lockIn();
    }
  };

  const startRun = useCallback(() => {
    const dealt = dealRun(loadRecent());
    setRounds(dealt);
    setIndex(0);
    setResults([]);
    setLast(null);
    setRatio(1);
    setZoom(0);
    setNewBest(false);
    setPhase("playing");
    play("whoosh");
  }, [play]);

  /* Shell START tap that arrived before the chunk loaded: start the
     run as soon as the game is at its ready screen. */
  useEffect(() => {
    if (startRequest && phase === "ready") startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startRequest, phase]);

  const lockIn = useCallback(() => {
    if (phase !== "playing" || !round) return;
    const factor = Math.max(ratio / trueRatio, trueRatio / ratio);
    const score = scoreFromFactor(factor);
    const weight = ROUND_WEIGHTS[index] ?? 1;
    const result: RoundResult = {
      round,
      score,
      weight,
      factor,
      tooBig: ratio > trueRatio,
    };
    setLast(result);
    setResults((prev) => [...prev, result]);
    setDragging(false);
    /* best single round lives on the device — updated the moment a
       round is locked in, so it survives even an abandoned run */
    if (score > bestRound) {
      try {
        window.localStorage.setItem(BEST_ROUND_KEY, String(score));
      } catch {
        /* storage unavailable — best round just won't persist */
      }
      setBestRound(score);
    }
    setPhase("reveal");
    play(score >= 70 ? "good" : score >= 40 ? "pop" : "bad");
  }, [phase, round, ratio, trueRatio, index, play, bestRound]);

  const next = useCallback(() => {
    if (index + 1 >= rounds.length) {
      // run over — save best + recently dealt items. `results`
      // already holds all five rounds (lockIn appends each one).
      const finalTotal = results.reduce(
        (s, r) => s + r.score * r.weight,
        0
      );
      const prevBest = loadBest();
      if (finalTotal > prevBest) {
        try {
          window.localStorage.setItem(BEST_KEY, String(finalTotal));
        } catch {
          /* storage unavailable — best just won't persist */
        }
        setBest(finalTotal);
        setNewBest(true);
      }
      try {
        const dealt = rounds.flatMap((r) => [r.target.id, r.ref.id]);
        const recent = [...dealt, ...loadRecent()].slice(0, RECENT_KEEP);
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
      } catch {
        /* ignore */
      }
      setPhase("summary");
      play("chime");
      return;
    }
    setIndex((i) => i + 1);
    setRatio(1);
    setZoom(0);
    setLast(null);
    setPhase("playing");
    play("click");
  }, [index, rounds, results, play]);

  /* drag-to-resize on the target — a corner drag, so moving right or
     down grows the target, left or up shrinks it */
  const onDragStart = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase !== "playing") return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragging(true);
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startRatio: ratio,
      };
    },
    [phase, ratio]
  );
  const onDragMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const delta = e.clientX - d.startX + (e.clientY - d.startY);
    setRatio(
      Math.max(0.02, Math.min(50, d.startRatio * Math.exp(delta * 0.008)))
    );
  }, []);
  const onDragEnd = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
  }, []);

  /* the ruler IS the slider: press or slide along it and the target
     resizes to that size — the ruler's full width is rulerMaxM, so a
     point's fraction of the width is its fraction of the range */
  const ratioFromRulerX = useCallback(
    (clientX: number) => {
      const el = rulerRef.current;
      if (!el || !round || stageW <= 0) return;
      const rect = el.getBoundingClientRect();
      const frac = clamp((clientX - rect.left) / rect.width, 0, 1);
      setRatio(clamp(frac * (stageW / refPx), 0.02, 50));
    },
    [round, stageW, refPx]
  );
  const onRulerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase !== "playing") return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragging(true);
      ratioFromRulerX(e.clientX);
    },
    [phase, ratioFromRulerX]
  );
  const onRulerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase !== "playing" || !dragging) return;
      ratioFromRulerX(e.clientX);
    },
    [phase, dragging, ratioFromRulerX]
  );

  const familiar = useMemo(() => {
    if (!last) return null;
    return nearestFamiliar(last.round.target, [
      last.round.target.id,
      last.round.ref.id,
    ]);
  }, [last]);

  const refVsTarget =
    last && sizeRatio(last.round.target, last.round.ref) >= 1
      ? `${last.round.target.name} is about ${fmtFactor(
          sizeRatio(last.round.target, last.round.ref)
        )}× the size of ${article(last.round.ref.name)}`
      : last
        ? `${last.round.ref.name} is about ${fmtFactor(
            sizeRatio(last.round.ref, last.round.target)
          )}× the size of ${article(last.round.target.name)}`
        : "";

  return (
    <section
      className="relative w-full overflow-hidden bg-[#081C2C]"
      aria-label="Size It Up game"
    >
      {/* M22: polite live region — reveal verdicts and the run total. */}
      <p aria-live="polite" className="sr-only">
        {sizeAnnounce}
      </p>
      {/* backdrop — the shared ocean gradient: deep navy top to
          darker navy bottom, with soft aqua glows */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(180deg, #0E3249 0%, #0B2233 50%, #081C2C 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(600px 300px at 15% 0%, rgba(125,233,247,0.18), transparent 70%), radial-gradient(600px 300px at 85% 0%, rgba(125,233,247,0.10), transparent 70%)",
        }}
      />

      {/* one centred column, ~860px like the competitor — everything
          (pills, score, headline, stage, hint + Lock it in) fits in
          one viewport: compact stage, tight vertical rhythm, no
          min-height section anywhere */}
      <div className={`relative z-10 mx-auto w-full max-w-[860px] px-3 sm:px-4 ${phase === "reveal" ? "pb-3 pt-2" : "pb-4 pt-3"}`}>
        {/* ---------- ready screen ---------- */}
        {phase === "ready" && (
          <div className="flex flex-col items-center py-4 text-center sm:py-6">
            {/* ruler motif above the title */}
            <span
              className="mb-4 flex h-12 w-56 items-end justify-between rounded-xl border-2 border-[#7DE9F7]/70 bg-white/5 px-3 pb-2"
              aria-hidden="true"
            >
              {Array.from({ length: 13 }, (_, i) => (
                <span
                  key={i}
                  className="w-[2px] bg-[#7DE9F7]/80"
                  style={{ height: i % 5 === 0 ? 26 : i % 2 === 0 ? 17 : 11 }}
                />
              ))}
            </span>

            <PixelLogo clean title="Size It Up" accentWords={[3]} />
            <p className="mt-3 font-game-ui text-[12px] font-extrabold tracking-[0.35em] text-white/70 sm:text-[14px]">
              HOW BIG IS IT, REALLY?
            </p>

            <p className="game-glass mx-auto mt-5 max-w-md rounded-2xl px-5 py-3 font-game-ui text-[14px] font-semibold leading-relaxed text-white/90">
              Two silhouettes, one real size. Drag the{" "}
              <strong className="text-[#7DE9F7]">target</strong> until it looks
              right next to the <strong className="text-[#7DE9F7]">reference</strong>{" "}
              — then lock it in. Animals, buildings, planets — even whole
              countries, judged by area. Five rounds, no timer, and the last
              two rounds count triple.
            </p>

            <div className="mx-auto mt-6 w-full max-w-md">
              <PixelCta onClick={startRun} className="w-full bg-none bg-[#FF2E63]/90 shadow-[0_8px_30px_rgba(255,46,99,0.45)]" clean>
                START A RUN
              </PixelCta>
            </div>

            {best > 0 && (
              <p className="mt-4 font-game-ui text-[12px] font-bold tracking-[0.15em] text-white/70">
                YOUR BEST RUN: <span className="text-[#7DE9F7]">{best}</span> / 1,000
                {bestRound > 0 && (
                  <>
                    {" "}· BEST SINGLE ROUND:{" "}
                    <span className="text-[#7DE9F7]">{bestRound} / 100</span>
                  </>
                )}
              </p>
            )}
            <p className="mt-4 font-game-ui text-[11px] font-bold tracking-[0.2em] text-white/75">
              FREE · NO ACCOUNT · UNLIMITED RUNS
            </p>
          </div>
        )}

        {/* ---------- playing / reveal ---------- */}
        {(phase === "playing" || phase === "reveal") && round && (
          <div>
            {/* difficulty pills — current round underlined in pink */}
            <div className="flex gap-1.5 sm:gap-2" role="list" aria-label="Round difficulty">
              {DIFF_LABELS.map((label, i) => {
                const isCurrent = i === index;
                const isDone = i < index;
                return (
                  <div key={i} role="listitem" className="flex-1 text-center">
                    <p
                      className={`font-game-ui text-[10px] font-extrabold tracking-[0.12em] sm:text-[11px] ${
                        isCurrent
                          ? "text-white"
                          : isDone
                            ? "text-white/55"
                            : "text-white/40"
                      }`}
                    >
                      {label}
                    </p>
                    <span
                      className={`mt-1 block h-[3px] rounded-full ${
                        isCurrent ? "bg-[#FF2E63]" : "bg-white/10"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                );
              })}
            </div>

            {/* score row */}
            <div className={`${phase === "reveal" ? "mt-2" : "mt-2.5"} flex items-center justify-between gap-2`}>
              <p className="font-game-ui text-[15px] font-extrabold text-white sm:text-[16px]">
                {total}
                <span className="font-bold text-white/55"> / 1,000</span>
                {best > 0 && (
                  <span className="ml-2 hidden text-[11px] font-bold tracking-[0.12em] text-white/75 sm:inline">
                    BEST {best}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-2">
                {hotStreak >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5C242]/20 px-3 py-1 font-game-ui text-[12px] font-black tracking-[0.08em] text-[#FFD98A] ring-1 ring-[#F5C242]/40">
                    🔥 ×{hotStreak} HOT
                  </span>
                )}
                <span className="font-game-ui text-[13px] font-bold text-white/70">
                  {index + 1} / 5
                </span>
                <SoundButton clean />
                <button
                  type="button"
                  onClick={startRun}
                  className="game-glass inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 font-game-ui text-[12px] font-extrabold text-white/90 transition hover:text-white"
                  aria-label="Restart with a fresh run"
                >
                  <span aria-hidden="true">↻</span> Restart
                </button>
              </div>
            </div>

            {/* headline — slightly smaller in the reveal so the
                reveal panel fits the viewport too */}
            <h2 className={`${phase === "reveal" ? "mt-1.5 text-[17px] sm:text-[22px]" : "mt-2.5 text-[19px] sm:text-[24px]"} text-center font-game-ui font-extrabold leading-snug text-white`}>
              Scale{" "}
              <span className="text-[#FF2E63]">{round.target.name}</span>{" "}
              to its true size
            </h2>

            {/* ============ ONE shared stage ============
                In the reveal the stage is shorter (31vh / 200px min)
                so the reveal panel fits in one viewport too — the
                morph still plays, just in a shorter stage. The
                height eases so the lock-in doesn't jump. */}
            <div
              ref={stageRef}
              className={`relative ${phase === "reveal" ? "mt-2" : "mt-2.5"} w-full overflow-hidden rounded-2xl border border-white/10 outline-none focus-visible:ring-4 focus-visible:ring-[#7DE9F7]`}
              style={{
                height:
                  phase === "reveal"
                    ? "clamp(200px, 31vh, 320px)"
                    : "clamp(280px, 42vh, 440px)",
                transition: "height 0.45s ease",
                backgroundColor: "#0A2438",
                backgroundImage:
                  "linear-gradient(rgba(125,233,247,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(125,233,247,0.07) 1px, transparent 1px), linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(180deg, #0D3049 0%, #0A2438 60%, #082033 100%)",
                backgroundSize: "20px 20px, 20px 20px, 100px 100px, 100px 100px",
                touchAction: "none",
              }}
              onKeyDown={onStageKeyDown}
              tabIndex={phase === "playing" ? 0 : -1}
              role={phase === "playing" ? "slider" : undefined}
              aria-label={
                phase === "playing"
                  ? `Resize ${round.target.name}`
                  : undefined
              }
              aria-valuenow={
                phase === "playing" ? Math.round(ratio * 100) : undefined
              }
              aria-valuemin={phase === "playing" ? 2 : undefined}
              aria-valuemax={phase === "playing" ? 5000 : undefined}
              aria-valuetext={
                phase === "playing" ? `About ${guessText}` : undefined
              }
            >
              {stageW > 0 && (
                <>
                  {/* reference label, top-left inside the stage */}
                  <p className="absolute left-3 top-2.5 z-20 flex max-w-[72%] items-baseline gap-2 truncate font-game-ui text-[11px] font-bold text-white sm:text-[12px]">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-[2px] bg-white"
                      aria-hidden="true"
                    />
                    <span className="truncate">{round.ref.name}</span>
                    <span className="shrink-0 font-semibold text-white/75">
                      {displaySizeLabel(round.ref)}
                    </span>
                  </p>

                  {/* zoom, top-right inside the stage — both outlines
                      scale together, so zooming never changes the guess */}
                  <div className="absolute right-2.5 top-2 z-20 flex items-center gap-1 rounded-full bg-[#081C2C]/80 p-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(-3, z - 1))}
                      disabled={zoom <= -3}
                      className="flex h-7 w-7 items-center justify-center rounded-full font-game-ui text-[16px] font-black text-white transition hover:bg-white/10 disabled:opacity-40"
                      aria-label="Zoom out"
                      title="Zoom out — both outlines scale together, your guess stays the same"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(3, z + 1))}
                      disabled={zoom >= 3}
                      className="flex h-7 w-7 items-center justify-center rounded-full font-game-ui text-[16px] font-black text-white transition hover:bg-white/10 disabled:opacity-40"
                      aria-label="Zoom in"
                      title="Zoom in — both outlines scale together, your guess stays the same"
                    >
                      +
                    </button>
                  </div>

                  {/* REFERENCE — white, bottom-left */}
                  <div
                    className="absolute z-10"
                    style={{ left: refLeft, bottom: RULER_H + 4 }}
                  >
                    <Silhouette
                      item={round.ref}
                      px={refPx}
                      fill="#FFFFFF"
                      label={`${round.ref.name}, ${displaySizeLabel(round.ref)}`}
                    />
                  </div>

                  {/* TARGET — pink, centre. ONE persistent element so
                      the reveal morphs: the svg's width/height
                      transition from the guess to the true size while
                      translate(-50%,-50%) keeps it centred. Drag it
                      to resize while playing. */}
                  <div
                    className="absolute z-10"
                    style={{
                      left: targetCx,
                      top: targetCy,
                      transform: "translate(-50%, -50%)",
                      cursor: phase === "playing" ? "nwse-resize" : "default",
                      touchAction: "none",
                    }}
                    onPointerDown={onDragStart}
                    onPointerMove={onDragMove}
                    onPointerUp={onDragEnd}
                    onPointerCancel={onDragEnd}
                  >
                    <Silhouette
                      item={round.target}
                      px={shownPx}
                      fill="#FF2E63"
                      animate={phase === "reveal"}
                      label={round.target.name}
                    />
                  </div>
                  {/* the ghost of the guess stays behind the true
                      outline during the reveal */}
                  {phase === "reveal" && last && (
                    <div
                      className="absolute z-[9]"
                      style={{
                        left: targetCx,
                        top: targetCy,
                        transform: "translate(-50%, -50%)",
                      }}
                    >
                      <Silhouette
                        item={round.target}
                        px={guessPx}
                        fill="#FFFFFF"
                        ghost
                        label="Your guess"
                      />
                    </div>
                  )}

                  {/* drag handle on the target's edge + live tooltip */}
                  {stageW > 0 && (
                    <>
                      <span
                        className="pointer-events-none absolute z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#FF2E63] bg-white font-game-ui text-[13px] font-black text-[#FF2E63] shadow-lg"
                        style={{ left: handleX, top: handleY }}
                        aria-hidden="true"
                      >
                        ⤢
                      </span>
                      <span
                        className="pointer-events-none absolute z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2.5 py-1 font-game-ui text-[11px] font-extrabold text-[#0B2233] shadow-lg sm:text-[12px]"
                        style={{ left: tipLeft, top: tipTop }}
                        aria-hidden="true"
                      >
                        {tipText}
                      </span>
                    </>
                  )}

                  {/* shown when the target is too big to fit the stage */}
                  {targetTooBig && (
                    <span className="game-glass pointer-events-none absolute left-1/2 top-10 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 font-game-ui text-[10px] font-extrabold tracking-[0.12em] text-[#7DE9F7]">
                      TOO BIG TO SEE · ZOOM OUT (−)
                    </span>
                  )}

                  {/* ruler along the bottom edge — linear ticks, and
                      the ruler IS the slider: press or slide along it */}
                  <div
                    ref={rulerRef}
                    className="absolute inset-x-0 bottom-0 z-20"
                    style={{
                      height: RULER_H,
                      cursor: phase === "playing" ? "pointer" : "default",
                      touchAction: "none",
                    }}
                    onPointerDown={onRulerDown}
                    onPointerMove={onRulerMove}
                    onPointerUp={onDragEnd}
                    onPointerCancel={onDragEnd}
                    aria-hidden="true"
                  >
                    {/* baseline */}
                    <span className="absolute inset-x-0 top-0 h-[2px] bg-white/40" />
                    {/* ticks + labels — edge labels align inward so
                        "0" and the last tick never clip off the stage */}
                    {ticks.map((t) => {
                      const pct = (t / rulerMaxM) * 100;
                      const align =
                        pct < 8
                          ? "translate-x-0"
                          : pct > 92
                            ? "-translate-x-full"
                            : "-translate-x-1/2";
                      return (
                        <span key={t} className="absolute top-0" style={{ left: `${pct}%` }}>
                          <span className="block h-[7px] w-[2px] -translate-x-1/2 bg-white/60" />
                          <span className={`absolute left-0 top-[9px] whitespace-nowrap font-game-ui text-[10px] font-bold text-white/70 ${align}`}>
                            {t === 0 ? "0" : formatSize(t)}
                          </span>
                        </span>
                      );
                    })}
                    {/* your guess marker */}
                    <span
                      className="absolute top-0 -translate-x-1/2"
                      style={{ left: `${guessMarkerPct}%` }}
                    >
                      <span className="block h-[11px] w-[3px] bg-[#FF2E63]" />
                      <span className="absolute left-1/2 top-[11px] h-[7px] w-[14px] -translate-x-1/2 rounded-b-md bg-[#FF2E63]" />
                    </span>
                    {/* true size marker on reveal */}
                    {phase === "reveal" && (
                      <span
                        className="absolute top-0 -translate-x-1/2"
                        style={{ left: `${trueMarkerPct}%` }}
                      >
                        <span className="block h-[11px] w-[3px] bg-[#7DE9F7]" />
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* hint + Lock it in (playing) / round note + Next (reveal) */}
            <div className={`${phase === "reveal" ? "mt-2" : "mt-2.5"} flex items-center justify-between gap-3`}>
              {phase === "playing" ? (
                <>
                  <p className="min-w-0 font-game-ui text-[12px] font-semibold text-white/70 sm:text-[13px]">
                    Drag the corner, or slide along the ruler.
                  </p>
                  <PixelCta
                    onClick={lockIn}
                    className="!min-h-[46px] shrink-0 !px-6 !text-[13px] bg-none bg-[#FF2E63]/90 shadow-[0_8px_30px_rgba(255,46,99,0.45)]"
                    clean
                  >
                    🔒 Lock it in
                  </PixelCta>
                </>
              ) : (
                <>
                  <p className="min-w-0 font-game-ui text-[12px] font-semibold text-white/70 sm:text-[13px]">
                    Round {index + 1} of 5 · ×{ROUND_WEIGHTS[index] ?? 1} points
                  </p>
                  <PixelCta
                    onClick={next}
                    className="!min-h-[42px] shrink-0 !px-6 !text-[13px] bg-none bg-[#FF2E63]/90 shadow-[0_8px_30px_rgba(255,46,99,0.45)]"
                    clean
                  >
                    {index + 1 >= rounds.length ? "SEE RESULTS" : "NEXT ROUND"}
                  </PixelCta>
                </>
              )}
            </div>

            {/* reveal panel — compact (v67): the old four lines
                are two — the true size + how far off, then the
                familiar comparison + the ghost note in one short
                line. Same information, nothing deleted: verdict,
                score, weight, true size, factor, ref-vs-target,
                familiar term and the ghost explanation all stay. */}
            {phase === "reveal" && last && (
              <div className="game-glass mt-1.5 rounded-2xl px-3 py-2 text-center sm:px-4">
                {last.score === 100 ? (
                  <p className="mx-auto w-fit rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 py-1 font-game-ui text-[12px] font-black tracking-[0.12em] text-[#0B2233] shadow-[0_8px_22px_rgba(245,194,66,0.5)]">
                    🎯 BULLSEYE — a perfect size!
                  </p>
                ) : last.factor <= 1.05 ? (
                  <p className="font-game-ui text-[12px] font-black tracking-[0.12em] text-[#FFD98A]">
                    SO CLOSE — within 5% of the true size!
                  </p>
                ) : null}
                <p className="font-game-ui text-[17px] font-black leading-tight text-[#7DE9F7] sm:text-[19px]">
                  {verdictFor(last.score)}{" "}
                  <span className="text-white">{last.score} / 100</span>
                  <span className="text-[13px] font-bold text-white/75">
                    {" "}×{last.weight} = {last.score * last.weight} pts
                  </span>
                </p>
                <p className="mt-1 font-game-ui text-[12px] font-semibold leading-snug text-white/85 sm:text-[13px]">
                  The {round.target.name} is really{" "}
                  <strong className="text-white">{displaySizeLabel(round.target)}</strong>
                  {last.score < 100 && (
                    <>
                      {" "}— you made it{" "}
                      <strong className="text-white">
                        {fmtFactor(last.factor)}× too{" "}
                        {last.tooBig ? "big" : "small"}
                      </strong>
                    </>
                  )}
                  .
                </p>
                <p className="mt-0.5 font-game-ui text-[12px] font-semibold leading-snug text-white/70 sm:text-[13px]">
                  {refVsTarget}
                  {familiar ? (
                    <>
                      {" "}· About the size of {article(familiar.name)} (
                      {displaySizeLabel(familiar)}).
                    </>
                  ) : null}
                  {" "}· White ghost = your guess.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ---------- run summary ---------- */}
        {phase === "summary" && (
          <div className="mx-auto w-full max-w-xl py-4">
            <div className="game-glass rounded-3xl px-5 py-5 sm:px-7">
              <div className="text-center">
                <p
                  className="pd-anim-pop font-game-ui text-[48px] font-black leading-none text-[#7DE9F7] sm:text-[56px]"
                  style={{ textShadow: "0 4px 20px rgba(0,0,0,0.5)" }}
                >
                  {total}
                  <span className="text-[24px] text-white/60"> / 1,000</span>
                </p>
                <p className="mt-2 font-game-ui text-[12px] font-extrabold tracking-[0.2em] text-white/75">
                  {newBest ? "NEW BEST RUN!" : best > 0 ? `BEST ${best}` : "YOUR FIRST RUN"}
                </p>
                {runBestHot >= 2 && (
                  <p className="mt-2 font-game-ui text-[12px] font-extrabold tracking-[0.15em] text-[#FFD98A]">
                    🔥 BEST HOT STREAK: {runBestHot} ROUNDS AT 70+ IN A ROW
                  </p>
                )}
                <div className="mt-5 text-left">
                  <ShareBox text={sizeItUpShare(total, best, newBest, results.map((r) => r.score))} dark label="Share your run" />
                </div>
                <p className="mt-2 font-game-ui text-[14px] font-semibold text-white/85">
                  {total >= 900
                    ? "A surveyor's eye — almost nothing fooled you."
                    : total >= 700
                      ? "A sharp sense of scale. The last rounds are where the points live."
                      : total >= 450
                        ? "A solid start. Think in doublings: is it twice as big, or half?"
                        : "Scale is humbling — try the zoom and the ruler on the next run."}
                </p>
              </div>

              {/* round-by-round log */}
              <div className="mt-5 space-y-2">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-game-ui text-[13px] font-bold text-white">
                        {r.round.target.name}{" "}
                        <span className="font-semibold text-white/75">
                          vs {r.round.ref.name}
                        </span>
                      </p>
                      <p className="font-game-ui text-[11px] font-semibold text-white/75">
                        {displaySizeLabel(r.round.target)} · {verdictFor(r.score)}
                        {r.score < 100 && (
                          <>
                            {" "}· {fmtFactor(r.factor)}× too{" "}
                            {r.tooBig ? "big" : "small"}
                          </>
                        )}
                      </p>
                    </div>
                    <p className="shrink-0 font-game-ui text-[13px] font-extrabold text-[#7DE9F7]">
                      {r.score} × {r.weight} = {r.score * r.weight}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <PixelCta
                  clean
                  className="!min-h-[48px] !whitespace-nowrap !px-4 !text-[12px] bg-none bg-[#FF2E63]/90 shadow-[0_8px_30px_rgba(255,46,99,0.45)]"
                  onClick={startRun}
                >
                  PLAY AGAIN
                </PixelCta>
                <NavyButton className="justify-center text-[#7DE9F7]" href="/size-it-up" clean>
                  MENU
                </NavyButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/** Trailing run of rounds scored HOT_MIN or better. */
function trailingHot(rs: RoundResult[]): number {
  let n = 0;
  for (let i = rs.length - 1; i >= 0; i--) {
    if (rs[i].score >= HOT_MIN) n++;
    else break;
  }
  return n;
}

/** Longest run of HOT_MIN+ rounds anywhere in the list. */
function longestHot(rs: RoundResult[]): number {
  let best = 0;
  let cur = 0;
  for (const r of rs) {
    cur = r.score >= HOT_MIN ? cur + 1 : 0;
    if (cur > best) best = cur;
  }
  return best;
}

function fmtFactor(f: number): string {
  if (f < 1.1) return f.toFixed(2);
  if (f < 10) return (Math.round(f * 10) / 10).toString();
  return Math.round(f).toString();
}

/* "a / an" + the item name, keeping the stored capitalisation:
   names are sentence-case with proper nouns intact ("London Eye",
   "Big Ben", "Sydney Harbour Bridge"), so never lowercase them. */
function article(name: string): string {
  return /^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`;
}

export function SizeItUpGame({
  onBootComplete,
  startRequest,
}: {
  onBootComplete?: () => void;
  startRequest?: number;
} = {}) {
  return (
    <SoundProvider>
      <SizeItUpInner onBootComplete={onBootComplete} startRequest={startRequest} />
    </SoundProvider>
  );
}
