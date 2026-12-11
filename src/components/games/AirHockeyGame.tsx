"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";
import { ShareBox } from "@/components/game/ShareBox";
import { airHockeyShare } from "@/lib/share";
import { readJSON, writeJSON } from "@/lib/storage";
import {
  HAND_STAGES,
  SIZE,
  computeSlide,
  generateStage,
  layoutKey,
  parseStage,
  solveStage,
  type Cell,
  type Dir,
  type ParsedStage,
} from "./airHockeyGen";

/* ============================================================
   Air Hockey — sliding puzzle (NOT traditional air hockey).
   12×12 grid. The puck slides in a straight line until it hits
   a wall or an obstacle — it cannot stop mid-slide, move one
   cell at a time, or reverse mid-slide. Each stage has 3 keys
   in a fixed order; after all 3, the exit unlocks. ENDLESS
   stages: 1–3 are hand-designed, 4+ are procedurally generated
   and BFS-verified solvable (see airHockeyGen.ts). One
   cumulative timer, no lose state, no score.
   Original palette: midnight-slate board, mint/teal accents,
   coral puck, amber keys. Layouts are original designs.
   ============================================================ */

type Phase = "ready" | "playing" | "splash" | "clear" | "finished";

/** Best run: most stages cleared, ties broken by the faster time. */
const BEST_RUN_KEY = "krillion:air-hockey:best-run";

/** Stage-clear rating against the BFS shortest solution ("par"). */
function clearRating(slides: number, par: number): string {
  if (slides <= par) return "★ Perfect — matched par!";
  if (slides <= par + 2) return `Sharp — just ${slides - par} over par`;
  return `Cleared in ${slides} slides (par ${par})`;
}

interface BestRun {
  stages: number;
  ms: number;
}

const PARSED: ParsedStage[] = HAND_STAGES.map(parseStage);
const SPLASH_MS = 1500;

/** mm:ss.hh — the cumulative timer format. */
function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10)); // hundredths
  const hh = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(hh).padStart(2, "0")}`;
}

/* ---------------- icons ---------------- */

function KeyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="4.6" stroke="currentColor" strokeWidth="2.6" />
      <path
        d="M11.6 11.6 20 20M16.2 16.2 19 13.4M19.4 19.4l2.2-2.2"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="currentColor" />
      <path
        d="M8 10.5V7.5a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ExitIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 20V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v13"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12 11v5M9.5 13.5 12 16l2.5-2.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ---------------- game ---------------- */

function AirHockeyInner() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [stageIdx, setStageIdx] = useState(0);
  const [puck, setPuck] = useState<Cell>(PARSED[0].start);
  const [collected, setCollected] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [slideMs, setSlideMs] = useState(0);
  const [puckNonce, setPuckNonce] = useState(0); // remounts the puck for instant repositioning
  const [bestRun, setBestRun] = useState<BestRun | null>(null);
  const [finalMs, setFinalMs] = useState(0);
  const [finalStages, setFinalStages] = useState(0);
  const [isNewBestRun, setIsNewBestRun] = useState(false);
  /* Fun pass: slides used this stage (vs par), wall-bump shake, and
     the stage-clear summary shown between stages. */
  const [slidesUsed, setSlidesUsed] = useState(0);
  const [bumpNonce, setBumpNonce] = useState(0);
  const [clearInfo, setClearInfo] = useState<{
    slides: number;
    par: number;
    stageMs: number;
  } | null>(null);
  const stageStartMsRef = useRef(0);
  const slidesUsedRef = useRef(0);
  const startRef = useRef(0);
  /* H11: pause — the cumulative clock is banked on pause and resumes
     from the banked total, so hidden-tab time never counts. */
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const bankedRef = useRef(0);
  // Endless stages: stages 1–3 are hand-designed; 4+ are generated
  // once per run from a run seed and cached, so a stage never changes
  // under the player. `seenLayouts` starts with the hand-designed
  // layouts so a generated stage never duplicates them either.
  const runSeedRef = useRef((Math.random() * 0x7fffffff) | 0);
  const generatedRef = useRef(new Map<number, ParsedStage>());
  const seenLayoutsRef = useRef<Set<string> | null>(null);
  if (seenLayoutsRef.current === null) {
    seenLayoutsRef.current = new Set(PARSED.map(layoutKey));
  }
  const getStage = useCallback((idx: number): ParsedStage => {
    if (idx < PARSED.length) return PARSED[idx];
    const cached = generatedRef.current.get(idx);
    if (cached) return cached;
    const gen = generateStage(idx + 1, runSeedRef.current, seenLayoutsRef.current!);
    generatedRef.current.set(idx, gen);
    return gen;
  }, []);
  const slideTimeoutRef = useRef<number | null>(null);
  const splashTimeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const { play } = useGameSound();

  const stage = getStage(stageIdx);
  const exitOpen = collected >= 3;
  /* Par = the BFS shortest solution for this stage. Generated stages
     carry it; hand-designed stages get it solved once (cheap: at most
     144 positions x 4 key-states). */
  const par = useMemo(
    () => stage.solutionLength ?? solveStage(stage) ?? 4,
    [stage]
  );

  useEffect(() => {
    const prev = readJSON<BestRun | null>(BEST_RUN_KEY, null);
    if (prev && Number.isFinite(prev.stages) && Number.isFinite(prev.ms)) {
      setBestRun(prev);
    }
    return () => {
      if (slideTimeoutRef.current) window.clearTimeout(slideTimeoutRef.current);
      if (splashTimeoutRef.current) window.clearTimeout(splashTimeoutRef.current);
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // Cumulative timer — runs through play AND stage splashes AND the
  // stage-clear overlay, and never stops: there is no final stage in
  // endless mode. Frozen while paused (H11): the interval is torn
  // down and the banked total is the clock until Resume re-anchors
  // startRef.
  useEffect(() => {
    if ((phase !== "playing" && phase !== "splash" && phase !== "clear") || paused) return;
    const id = window.setInterval(() => {
      setElapsed(bankedRef.current + (Date.now() - startRef.current));
    }, 47);
    return () => window.clearInterval(id);
  }, [phase, paused]);

  const pauseGame = useCallback(() => {
    if (phase !== "playing" && phase !== "splash" && phase !== "clear") return;
    if (pausedRef.current) return;
    bankedRef.current =
      bankedRef.current + (Date.now() - startRef.current);
    setElapsed(bankedRef.current);
    pausedRef.current = true;
    setPaused(true);
  }, [phase]);

  const resumeGame = useCallback(() => {
    startRef.current = Date.now();
    pausedRef.current = false;
    setPaused(false);
  }, []);

  useVisibilityPause(
    phase === "playing" || phase === "splash" || phase === "clear",
    pauseGame
  );

  const showToast = useCallback((text: string, ms = 1900) => {
    setToast(text);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const beginStage = useCallback(
    (idx: number) => {
      const st = getStage(idx);
      setStageIdx(idx);
      setPuck(st.start);
      setCollected(0);
      setAnimating(false);
      setPuckNonce((n) => n + 1);
      setSlidesUsed(0);
      slidesUsedRef.current = 0;
      setClearInfo(null);
      stageStartMsRef.current = pausedRef.current
        ? bankedRef.current
        : bankedRef.current + (Date.now() - startRef.current);
      setPhase("splash");
      if (splashTimeoutRef.current) window.clearTimeout(splashTimeoutRef.current);
      splashTimeoutRef.current = window.setTimeout(() => setPhase("playing"), SPLASH_MS);
    },
    [getStage]
  );

  const startGame = useCallback(() => {
    play("click");
    setToast(null);
    setElapsed(0);
    setFinalMs(0);
    setFinalStages(0);
    setIsNewBestRun(false);
    bankedRef.current = 0;
    startRef.current = Date.now();
    // Fresh run, fresh generated stages.
    runSeedRef.current = (Math.random() * 0x7fffffff) | 0;
    generatedRef.current = new Map();
    seenLayoutsRef.current = new Set(PARSED.map(layoutKey));
    beginStage(0);
  }, [play, beginStage]);

  /** Endless mode: clearing a stage shows the stage-clear summary
   *  (slides vs par, stage time) and then advances to the next one —
   *  there is no final stage. The advance timeout is tracked so
   *  finishing the run can cancel it. */
  const completeStage = useCallback(() => {
    const now = pausedRef.current
      ? bankedRef.current
      : bankedRef.current + (Date.now() - startRef.current);
    const slides = slidesUsedRef.current;
    setClearInfo({
      slides,
      par,
      stageMs: Math.max(0, now - stageStartMsRef.current),
    });
    play("chime");
    setPhase("clear");
    if (splashTimeoutRef.current) window.clearTimeout(splashTimeoutRef.current);
    splashTimeoutRef.current = window.setTimeout(() => beginStage(stageIdx + 1), 2400);
  }, [stageIdx, beginStage, play, par]);

  /** Finish the run: stop the clock and show the results screen.
   *  Stages cleared = the index of the stage in progress — every
   *  stage before it was cleared. */
  const finishRun = useCallback(() => {
    if (phase !== "playing" && phase !== "splash") return;
    play("click");
    if (slideTimeoutRef.current) window.clearTimeout(slideTimeoutRef.current);
    if (splashTimeoutRef.current) window.clearTimeout(splashTimeoutRef.current);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    setAnimating(false);
    setToast(null);
    const ms = paused
      ? bankedRef.current
      : bankedRef.current + (Date.now() - startRef.current);
    const stagesCleared = stageIdx;
    setElapsed(ms);
    setFinalMs(ms);
    setFinalStages(stagesCleared);
    const prev = readJSON<BestRun | null>(BEST_RUN_KEY, null);
    const isBest =
      stagesCleared > 0 &&
      (prev == null ||
        stagesCleared > prev.stages ||
        (stagesCleared === prev.stages && ms < prev.ms));
    setIsNewBestRun(isBest);
    if (isBest) {
      const next: BestRun = { stages: stagesCleared, ms };
      setBestRun(next);
      writeJSON(BEST_RUN_KEY, next);
    }
    setPhase("finished");
  }, [phase, stageIdx, play, paused]);

  const slide = useCallback(
    (dir: Dir) => {
      if (phase !== "playing" || animating || pausedRef.current) return;
      const res = computeSlide(stage, puck, collected, dir);
      if (!res) {
        // Pressed straight into a wall — a soft bump + shake so the
        // press is never silently swallowed.
        play("click");
        setBumpNonce((n) => n + 1);
        return;
      }
      play("pop");
      setAnimating(true);
      slidesUsedRef.current += 1;
      setSlidesUsed(slidesUsedRef.current);
      const ms = Math.min(120 + res.dist * 55, 650);
      setSlideMs(ms);
      setPuck(res.to);
      if (slideTimeoutRef.current) window.clearTimeout(slideTimeoutRef.current);
      slideTimeoutRef.current = window.setTimeout(() => {
        setAnimating(false);
        const gained = res.collected - collected;
        if (gained > 0) {
          play("good");
          setCollected(res.collected);
          if (res.collected >= 3) {
            showToast("All keys — exit is open!");
          } else {
            showToast(`Key ${res.collected} of 3!`);
          }
        }
        // Slid onto the exit before collecting all keys: the exit is
        // locked, so say so instead of silently stopping there.
        if (
          res.to.r === stage.exit.r &&
          res.to.c === stage.exit.c &&
          res.collected < 3
        ) {
          play("bad");
          showToast(`Exit is locked — ${3 - res.collected} more key${3 - res.collected === 1 ? "" : "s"}!`);
          return;
        }
        // Finish the stage only by sliding INTO the exit with all keys.
        if (
          res.to.r === stage.exit.r &&
          res.to.c === stage.exit.c &&
          res.collected >= 3
        ) {
          completeStage();
        }
      }, ms);
    },
    [phase, animating, stage, puck, collected, play, showToast, completeStage]
  );

  // Arrow keys + WASD.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== "playing") return;
      const map: Record<string, Dir> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
        w: "up",
        s: "down",
        a: "left",
        d: "right",
        W: "up",
        S: "down",
        A: "left",
        D: "right",
      };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      slide(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, slide]);

  /** Reset restores the current stage (puck + keys) but NOT the timer. */
  const resetStage = () => {
    if (phase !== "playing" && phase !== "splash") return;
    if (pausedRef.current) return;
    play("click");
    if (slideTimeoutRef.current) window.clearTimeout(slideTimeoutRef.current);
    setAnimating(false);
    setPuck(stage.start);
    setCollected(0);
    setToast(null);
    setPuckNonce((n) => n + 1);
  };

  const cellType = (r: number, c: number): "wall" | "key" | "exit" | "empty" => {
    if (stage.walls.has(`${r},${c}`)) return "wall";
    if (stage.exit.r === r && stage.exit.c === c) return "exit";
    if (stage.keys.some((k) => k.r === r && k.c === c)) return "key";
    return "empty";
  };

  const keyIndexAt = (r: number, c: number) =>
    stage.keys.findIndex((k) => k.r === r && k.c === c);

  const dpadBtn =
    "flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-xl font-black text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-90 disabled:opacity-40 sm:h-12 sm:w-12";

  return (
    <section
      className="relative w-full overflow-hidden"
      style={{
        minHeight: "max(620px, calc(100vh - 76px))",
        background:
          "radial-gradient(720px 420px at 50% -80px, rgba(45,212,191,0.22), transparent 65%), linear-gradient(180deg,#0B1220 0%,#0F172A 55%,#111C33 100%)",
      }}
      aria-label="Air Hockey sliding puzzle game"
    >
      <style>{`@keyframes ah-pop { 0% { opacity: 0; transform: translate(-50%, -8px) scale(0.92); } 100% { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes ah-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
@keyframes ah-clear-in { 0% { opacity: 0; transform: scale(0.9); } 100% { opacity: 1; transform: scale(1); } }`}</style>
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-4 py-4 sm:py-8">
        <h2 className="font-game-ui text-[30px] font-black tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
          Air Hockey
        </h2>
        <p className="mt-1 text-center font-game-ui text-[15px] font-medium text-white/85">
          Slide the puck, grab 3 keys in order, escape through the exit.
        </p>

        {/* HUD */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <span className="game-glass inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl px-4">
            <span className="font-game-ui text-[13px] font-black leading-none text-white tabular-nums">
              {stageIdx + 1} · {stage.label}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-white/75">
              STAGE
            </span>
          </span>
          <span className="game-glass inline-flex h-12 min-w-[118px] flex-col items-center justify-center rounded-2xl px-4">
            <span className="font-game-mono text-[17px] font-bold leading-none text-[#5EEAD4] tabular-nums">
              {formatTime(elapsed)}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-white/75">
              TIME
            </span>
          </span>
          <span className="game-glass inline-flex h-12 flex-col items-center justify-center rounded-2xl px-4">
            <span className="flex items-center gap-1.5 leading-none" aria-label={`${collected} of 3 keys collected`}>
              {stage.keys.map((_, i) => (
                <KeyIcon
                  key={i}
                  className={`h-4 w-4 ${
                    i < collected ? "text-amber-300" : i === collected ? "text-amber-400" : "text-white/60"
                  }`}
                />
              ))}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-white/75">
              KEYS {collected}/3
            </span>
          </span>
          <span className="game-glass inline-flex h-12 min-w-[92px] flex-col items-center justify-center rounded-2xl px-4">
            <span className="font-game-ui text-[13px] font-black leading-none text-white tabular-nums">
              {slidesUsed} / {par}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-white/75">
              SLIDES · PAR
            </span>
          </span>
          {/* H14: mute — this game plays sounds but had no mute control. */}
          <SoundButton clean />
        </div>

        {/* board — F-mobile: capped at 300px wide on narrow screens
            so the rink + D-pad + Finish row end by ~780px. */}
        <div className="relative mt-4 w-full max-w-[300px] rounded-[22px] border border-white/10 bg-[#0A0F1E] p-2 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.8)] sm:max-w-[520px] sm:p-2.5">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl">
            {/* cells */}
            <div
              className="grid h-full w-full"
              style={{
                gridTemplateColumns: `repeat(${SIZE}, 1fr)`,
                gridTemplateRows: `repeat(${SIZE}, 1fr)`,
              }}
            >
              {Array.from({ length: SIZE * SIZE }).map((_, i) => {
                const r = Math.floor(i / SIZE);
                const c = i % SIZE;
                const type = cellType(r, c);
                const checker = (r + c) % 2 === 0;
                if (type === "wall") {
                  return (
                    <div
                      key={i}
                      className="flex items-center justify-center p-[2px]"
                      style={{ backgroundColor: checker ? "#121E33" : "#0E1830" }}
                    >
                      <div
                        className="h-full w-full rounded-[5px] border border-slate-400/25"
                        style={{
                          background: "linear-gradient(180deg,#475569 0%,#334155 55%,#1E293B 100%)",
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 4px rgba(0,0,0,0.5)",
                        }}
                      />
                    </div>
                  );
                }
                if (type === "key") {
                  const ki = keyIndexAt(r, c);
                  const got = ki < collected;
                  const active = ki === collected;
                  return (
                    <div
                      key={i}
                      className="relative flex items-center justify-center"
                      style={{
                        backgroundColor: checker ? "#121E33" : "#0E1830",
                        boxShadow: "inset 0 0 0 1px rgba(148,163,184,0.07)",
                      }}
                    >
                      {!got && (
                        <span className="relative flex items-center justify-center">
                          {active && (
                            <span className="absolute inline-flex h-7 w-7 animate-ping rounded-full bg-amber-400/40 sm:h-8 sm:w-8" aria-hidden="true" />
                          )}
                          <span
                            className={`relative flex h-7 w-7 items-center justify-center rounded-full sm:h-8 sm:w-8 ${
                              active
                                ? "bg-amber-400/20 text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.55)] ring-2 ring-amber-300/80"
                                : "bg-white/5 text-white/75"
                            }`}
                          >
                            <KeyIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          </span>
                        </span>
                      )}
                    </div>
                  );
                }
                if (type === "exit") {
                  return (
                    <div
                      key={i}
                      className="relative flex items-center justify-center"
                      style={{
                        backgroundColor: exitOpen ? "rgba(45,212,191,0.22)" : checker ? "#121E33" : "#0E1830",
                        boxShadow: exitOpen
                          ? "inset 0 0 0 2px rgba(94,234,212,0.9), inset 0 0 18px rgba(45,212,191,0.45)"
                          : "inset 0 0 0 1px rgba(148,163,184,0.07)",
                      }}
                    >
                      {exitOpen ? (
                        <ExitIcon className="h-5 w-5 text-teal-200 drop-shadow-[0_0_6px_rgba(94,234,212,0.9)] sm:h-6 sm:w-6" />
                      ) : (
                        <LockIcon className="h-4 w-4 text-slate-500 sm:h-5 sm:w-5" />
                      )}
                    </div>
                  );
                }
                return (
                  <div
                    key={i}
                    style={{
                      backgroundColor: checker ? "#121E33" : "#0E1830",
                      boxShadow: "inset 0 0 0 1px rgba(148,163,184,0.07)",
                    }}
                  />
                );
              })}
            </div>

            {/* puck */}
            <div
              key={`${stageIdx}-${puckNonce}`}
              className="pointer-events-none absolute left-0 top-0 z-20"
              style={{
                width: `${100 / SIZE}%`,
                height: `${100 / SIZE}%`,
                transform: `translate(${puck.c * 100}%, ${puck.r * 100}%)`,
                transition: `transform ${slideMs}ms cubic-bezier(0.22, 0.85, 0.3, 1)`,
              }}
            >
              <div
                key={bumpNonce}
                className="flex h-full w-full items-center justify-center p-[11%]"
                style={bumpNonce > 0 ? { animation: "ah-shake 0.18s ease-out" } : undefined}
              >
                <div
                  className="relative h-full w-full rounded-full"
                  style={{
                    background: "radial-gradient(circle at 32% 28%, #FFB4A6 0%, #FF6B57 38%, #E8432F 78%, #B92A1C 100%)",
                    boxShadow: "0 4px 10px rgba(0,0,0,0.55), inset 0 -3px 6px rgba(0,0,0,0.35)",
                  }}
                >
                  <span className="absolute left-[18%] top-[14%] h-[26%] w-[38%] rounded-full bg-white/70 blur-[1px]" aria-hidden="true" />
                  <span className="absolute left-1/2 top-1/2 h-[26%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/50" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* toast / banner */}
            {toast && phase === "playing" && (
              <div
                className="absolute left-1/2 top-3 z-30 whitespace-nowrap rounded-full border border-teal-300/40 bg-[#0B1220]/90 px-4 py-2 font-game-ui text-[13px] font-extrabold text-teal-100 shadow-lg backdrop-blur-md"
                style={{ animation: "ah-pop 0.25s ease-out both" }}
                role="status"
              >
                {toast}
              </div>
            )}

            {/* ready overlay */}
            {phase === "ready" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#0A0F1E]/82 p-6 text-center backdrop-blur-[3px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-teal-300">
                  Sliding puzzle · endless stages
                </p>
                <p className="max-w-[300px] font-game-ui text-[16px] font-semibold leading-relaxed text-white">
                  The puck slides until it hits something — it can&apos;t stop
                  halfway. Grab the 3 keys in order, then slide into the exit.
                  Clear a stage and the next one appears — how far can you go?
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex min-h-[54px] touch-manipulation items-center justify-center rounded-full bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] px-10 font-game-ui text-[16px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(45,212,191,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
                >
                  ▶&nbsp; Play
                </button>
                {bestRun != null && (
                  <p className="font-game-ui text-[13px] font-bold text-teal-200/90 tabular-nums">
                    Best run: {bestRun.stages} stage{bestRun.stages === 1 ? "" : "s"} cleared
                    in {formatTime(bestRun.ms)}
                  </p>
                )}
                <p className="font-game-ui text-[12px] font-semibold text-white/75">
                  Arrow keys, WASD, or the on-screen pad
                </p>
              </div>
            )}

            {/* finished — run results */}
            {phase === "finished" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-[#0A0F1E]/88 p-6 text-center backdrop-blur-[3px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-teal-300">
                  Run finished
                </p>
                <p className="font-game-ui text-4xl font-black text-white">
                  {finalStages} stage{finalStages === 1 ? "" : "s"} cleared
                </p>
                <p className="font-game-mono text-[16px] font-bold text-[#5EEAD4] tabular-nums">
                  Time {formatTime(finalMs)}
                </p>
                {isNewBestRun && (
                  <p className="rounded-full border border-amber-300/50 bg-amber-400/15 px-4 py-1.5 font-game-ui text-[13px] font-extrabold text-amber-300">
                    ★ New best run!
                  </p>
                )}
                {!isNewBestRun && bestRun != null && (
                  <p className="font-game-ui text-[13px] font-semibold text-white/75">
                    Best run: {bestRun.stages} stage{bestRun.stages === 1 ? "" : "s"} cleared
                    in {formatTime(bestRun.ms)}
                  </p>
                )}
                <div className="w-full max-w-[360px] text-left">
                  <ShareBox
                    text={airHockeyShare(finalStages, finalMs, isNewBestRun)}
                    dark
                    label="Share your run"
                  />
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="mt-1 inline-flex min-h-[54px] touch-manipulation items-center justify-center rounded-full bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] px-10 font-game-ui text-[16px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(45,212,191,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
                >
                  ▶&nbsp; Play again
                </button>
                <p className="font-game-ui text-[12px] font-semibold text-white/75">
                  A fresh run restarts the clock from stage 1
                </p>
              </div>
            )}

            {/* stage splash */}
            {phase === "splash" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#0A0F1E]/78 text-center backdrop-blur-[2px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-teal-300">
                  {stage.name}
                </p>
                <p className="font-game-ui text-4xl font-black text-white">{stage.label}</p>
                <p className="mt-1 font-game-ui text-[13px] font-semibold text-white/75">
                  3 keys · then the exit
                </p>
              </div>
            )}

            {/* stage clear — the payoff: slides vs par + stage time */}
            {phase === "clear" && clearInfo && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#0A0F1E]/82 p-6 text-center backdrop-blur-[2px]">
                <p
                  className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-teal-300"
                  style={{ animation: "ah-clear-in 0.3s ease-out both" }}
                >
                  {stage.name} cleared!
                </p>
                <p
                  className="font-game-ui text-[26px] font-black leading-tight text-white"
                  style={{ animation: "ah-clear-in 0.3s ease-out both" }}
                >
                  {clearRating(clearInfo.slides, clearInfo.par)}
                </p>
                <p className="font-game-ui text-[15px] font-bold text-teal-100 tabular-nums">
                  {clearInfo.slides} slides · par {clearInfo.par} ·{" "}
                  {formatTime(clearInfo.stageMs)}
                </p>
                <p className="mt-1 font-game-ui text-[13px] font-semibold text-white/75">
                  Next up: Stage {stageIdx + 2}
                </p>
              </div>
            )}

            {/* H11: paused overlay — the clock is frozen until Resume. */}
            {paused && (phase === "playing" || phase === "splash" || phase === "clear") && (
              <div
                className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#020810]/85 px-5 text-center"
                role="status"
                aria-live="polite"
              >
                <p className="font-game-ui text-[24px] font-black tracking-[0.08em] text-white">
                  ❚❚ PAUSED
                </p>
                <p className="max-w-sm font-game-ui text-[13px] font-semibold leading-relaxed text-white/75">
                  Your timer is stopped — take your time, then slide back in.
                </p>
                <button
                  type="button"
                  onClick={resumeGame}
                  className="inline-flex min-h-[48px] touch-manipulation items-center justify-center rounded-full bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] px-8 font-game-ui text-[14px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(45,212,191,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
                >
                  RESUME
                </button>
              </div>
            )}

          </div>
        </div>

        {/* controls — F-mobile: narrower to match the rink, tighter
            top margin, helper note hidden on narrow screens. */}
        {(phase === "playing" || phase === "splash") && (
          <div className="mt-3 flex w-full max-w-[300px] items-center justify-between gap-4 sm:mt-5 sm:max-w-[520px]">
            <div className="flex flex-1 flex-col items-start gap-1">
              <button
                type="button"
                onClick={pauseGame}
                disabled={(phase !== "playing" && phase !== "splash") || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-white/15 bg-white/10 px-5 font-game-ui text-[13px] font-extrabold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 disabled:opacity-40"
              >
                ❚❚ Pause
              </button>
              <button
                type="button"
                onClick={resetStage}
                disabled={phase !== "playing" || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-white/15 bg-white/10 px-5 font-game-ui text-[13px] font-extrabold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 disabled:opacity-40"
              >
                ↺ Reset stage
              </button>
              <button
                type="button"
                onClick={finishRun}
                disabled={phase !== "playing" || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-teal-300/40 bg-teal-400/15 px-5 font-game-ui text-[13px] font-extrabold text-teal-100 backdrop-blur-md transition-all hover:bg-teal-400/25 active:scale-95 disabled:opacity-40"
              >
                🏁 Finish run
              </button>
              <p className="hidden pl-1 font-game-ui text-[11px] font-semibold text-white/75 sm:block">
                Restores this stage — the clock keeps running. Finish run stops
                the clock and shows your results. Arrow keys or WASD slide the
                puck too.
              </p>
            </div>

            {/* on-screen D-pad (mobile / touch) */}
            <div
              className="grid shrink-0 grid-cols-3 gap-1 sm:gap-1.5"
              role="group"
              aria-label="Slide the puck"
            >
              <span />
              <button type="button" aria-label="Slide up" onClick={() => slide("up")} disabled={phase !== "playing" || animating || paused} className={dpadBtn}>↑</button>
              <span />
              <button type="button" aria-label="Slide left" onClick={() => slide("left")} disabled={phase !== "playing" || animating || paused} className={dpadBtn}>←</button>
              <button type="button" aria-label="Slide down" onClick={() => slide("down")} disabled={phase !== "playing" || animating || paused} className={dpadBtn}>↓</button>
              <button type="button" aria-label="Slide right" onClick={() => slide("right")} disabled={phase !== "playing" || animating || paused} className={dpadBtn}>→</button>
            </div>
          </div>
        )}

        {phase === "ready" && (
          <p className="mt-5 text-center font-game-ui text-[13px] font-semibold text-white/75">
            No lives, no score, no time limit — finish a run any time to bank
            your best.
          </p>
        )}
      </div>
    </section>
  );
}

export function AirHockeyGame() {
  return (
    <SoundProvider>
      <AirHockeyInner />
    </SoundProvider>
  );
}
