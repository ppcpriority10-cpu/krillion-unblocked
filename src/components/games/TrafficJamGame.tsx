"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";
import { ShareBox } from "@/components/game/ShareBox";
import { trafficJamShare } from "@/lib/share";
import {
  EXIT_ROW,
  SIZE,
  getStage,
  solveRushHour,
  type VehicleDef,
} from "./traffic-jam-generator";

/* ============================================================
   Traffic Jam — Rush Hour-style sliding-block puzzle.
   6x6 grid. Drag each vehicle along its own long axis (mouse
   or touch), clear a path, and drive the red-orange target car
   out through the right edge of row 3. Stages 1–3 are the
   hand-designed Easy / Medium / Hard layouts; from Stage 4 on
   every stage is procedurally generated (seeded by stage
   number, BFS-verified solvable — see traffic-jam-generator.ts)
   and the run never ends. One cumulative timer, undo + reset.
   The best time is the best total for stages 1–3.
   ============================================================ */

type Phase = "ready" | "countdown" | "playing" | "stageClear" | "finished";

type Pos = { r: number; c: number };

const BEST_KEY = "krillion-traffic-jam-best";
const BEST_RUN_KEY = "krillion:traffic-jam:best-run";

/** Best run: most stages cleared, ties broken by the faster time. */
interface BestRun {
  stages: number;
  ms: number;
  moves: number;
}

/** mm:ss.cc — the cumulative timer format. */
function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10)); // hundredths
  const hh = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(hh).padStart(2, "0")}`;
}

function occupiedSet(vehicles: VehicleDef[], pos: Pos[], ignore: number): Set<string> {
  const occ = new Set<string>();
  pos.forEach((p, i) => {
    if (i === ignore) return;
    const v = vehicles[i];
    for (let k = 0; k < v.len; k++) {
      occ.add(v.horiz ? `${p.r},${p.c + k}` : `${p.r + k},${p.c}`);
    }
  });
  return occ;
}

/** How many cells vehicle `idx` can slide each way from its position.
 *  The target may slide 2 cells past the right edge — that is the exit. */
function slideLimits(
  vehicles: VehicleDef[],
  pos: Pos[],
  idx: number
): { neg: number; pos: number } {
  const v = vehicles[idx];
  const p = pos[idx];
  const occ = occupiedSet(vehicles, pos, idx);
  let neg = 0;
  let posN = 0;
  if (v.horiz) {
    while (p.c - neg - 1 >= 0 && !occ.has(`${p.r},${p.c - neg - 1}`)) neg++;
    while (p.c + v.len + posN < SIZE && !occ.has(`${p.r},${p.c + v.len + posN}`)) posN++;
    // The exit extension (+2 past the edge) applies ONLY when the path
    // to the right edge is actually clear. An unconditional +2 let the
    // target slide through a blocker (found while building the lifetime
    // generator — the solver proved Easy in 2 moves instead of 4).
    if (v.target && p.c + v.len + posN >= SIZE) posN += 2;
  } else {
    while (p.r - neg - 1 >= 0 && !occ.has(`${p.r - neg - 1},${p.c}`)) neg++;
    while (p.r + v.len + posN < SIZE && !occ.has(`${p.r + v.len + posN},${p.c}`)) posN++;
  }
  return { neg, pos: posN };
}

/* ---------------- vehicle art (drawn in code, original) ---------------- */

function VehicleArt({ v }: { v: VehicleDef }) {
  const { color } = v;
  const horiz = v.horiz;
  const bodyBg = horiz
    ? `linear-gradient(180deg, ${color.light} 0%, ${color.body} 45%, ${color.dark} 100%)`
    : `linear-gradient(90deg, ${color.dark} 0%, ${color.body} 50%, ${color.light} 100%)`;

  const windowStyle: React.CSSProperties = horiz
    ? { width: "27%", height: "54%" }
    : { width: "54%", height: "27%" };

  // Wheels sit on the long sides, poking slightly past the body.
  const wheels = horiz
    ? [
        { left: "11%", top: "-5%", width: "15%", height: "10%" },
        { right: "11%", top: "-5%", width: "15%", height: "10%" },
        { left: "11%", bottom: "-5%", width: "15%", height: "10%" },
        { right: "11%", bottom: "-5%", width: "15%", height: "10%" },
      ]
    : [
        { top: "11%", left: "-5%", width: "10%", height: "15%" },
        { top: "11%", right: "-5%", width: "10%", height: "15%" },
        { bottom: "11%", left: "-5%", width: "10%", height: "15%" },
        { bottom: "11%", right: "-5%", width: "10%", height: "15%" },
      ];

  return (
    <div
      className="absolute rounded-[9px]"
      style={{
        inset: "3.5%",
        background: bodyBg,
        boxShadow: v.target
          ? "inset 0 2px 3px rgba(255,255,255,0.6), inset 0 -3px 5px rgba(0,0,0,0.22), 0 0 0 2px rgba(255,255,255,0.85), 0 6px 14px rgba(214,58,18,0.45)"
          : "inset 0 2px 3px rgba(255,255,255,0.55), inset 0 -3px 5px rgba(0,0,0,0.22), 0 4px 10px rgba(60,40,10,0.35)",
      }}
    >
      {v.kind === "car" ? (
        <div
          className={`absolute inset-0 flex items-center justify-center ${
            horiz ? "flex-row gap-[9%]" : "flex-col gap-[9%]"
          }`}
        >
          <span
            className="rounded-[4px] bg-white/85 shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]"
            style={windowStyle}
            aria-hidden="true"
          />
          <span
            className="rounded-[4px] bg-white/85 shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]"
            style={windowStyle}
            aria-hidden="true"
          />
        </div>
      ) : (
        /* truck: cargo box + cab at the leading end (right / bottom) */
        <div className={`absolute inset-0 flex ${horiz ? "flex-row" : "flex-col"}`}>
          <div
            className="relative flex-1"
            style={{
              background: "rgba(255,255,255,0.16)",
              borderRadius: horiz ? "7px 0 0 7px" : "7px 7px 0 0",
            }}
            aria-hidden="true"
          >
            {/* cargo panel seams */}
            <span
              className="absolute bg-black/12"
              style={
                horiz
                  ? { left: "33%", top: "14%", bottom: "14%", width: "2px" }
                  : { top: "33%", left: "14%", right: "14%", height: "2px" }
              }
            />
            <span
              className="absolute bg-black/12"
              style={
                horiz
                  ? { left: "66%", top: "14%", bottom: "14%", width: "2px" }
                  : { top: "66%", left: "14%", right: "14%", height: "2px" }
              }
            />
          </div>
          <div
            className="relative flex items-center justify-center"
            style={{
              flex: "0 0 34%",
              background: "rgba(0,0,0,0.14)",
              borderRadius: horiz ? "0 7px 7px 0" : "0 0 7px 7px",
            }}
            aria-hidden="true"
          >
            <span
              className="rounded-[4px] bg-white/85 shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]"
              style={horiz ? { width: "62%", height: "56%" } : { width: "56%", height: "62%" }}
            />
          </div>
        </div>
      )}

      {/* wheels */}
      {wheels.map((w, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#2B2622] shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
          style={w}
          aria-hidden="true"
        />
      ))}

      {/* the target carries a white chevron pointing at the exit */}
      {v.target && (
        <span
          className="absolute right-[4%] top-1/2 -translate-y-1/2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
          style={{ fontSize: "clamp(14px, 3.4vw, 22px)", lineHeight: 1 }}
          aria-hidden="true"
        >
          ›
        </span>
      )}
    </div>
  );
}

/* ---------------- game ---------------- */

interface DragState {
  idx: number;
  pointerId: number;
  startX: number;
  startY: number;
  cell: number;
  neg: number;
  pos: number;
}

function TrafficJamInner() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [stageIdx, setStageIdx] = useState(0);
  const [positions, setPositions] = useState<Pos[]>(() =>
    getStage(0).vehicles.map((v) => ({ r: v.r, c: v.c }))
  );
  const [undoStack, setUndoStack] = useState<Pos[][]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [stageTimes, setStageTimes] = useState<number[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [count, setCount] = useState(3);
  const [drag, setDrag] = useState<{ idx: number; offset: number } | null>(null);
  const [exiting, setExiting] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /* A11y: polite live region — every slide (and undo) is announced
     with the vehicle, direction and move count. */
  const [moveMsg, setMoveMsg] = useState("");
  const [finalMs, setFinalMs] = useState(0);
  const [finalStages, setFinalStages] = useState(0);
  const [finalMoves, setFinalMoves] = useState(0);
  const [bestRun, setBestRun] = useState<BestRun | null>(null);
  const [isNewBestRun, setIsNewBestRun] = useState(false);
  /* Fun pass: consecutive stages solved at or under par. */
  const [sharpStreak, setSharpStreak] = useState(0);
  /* Fun pass: the exit-open moment is announced once per stage. */
  const [exitOpenToastShown, setExitOpenToastShown] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const bankedRef = useRef(0);
  /* H11: pause — the cumulative clock is banked on pause and resumes
     from the banked total, so hidden-tab time never counts. */
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const totalMovesRef = useRef(0);
  const playStartRef = useRef(0);
  const stageTimesRef = useRef<number[]>([]);
  const timeoutsRef = useRef<number[]>([]);
  const toastTimeoutRef = useRef<number | null>(null);
  const { play } = useGameSound();

  const stage = getStage(stageIdx);
  const vehicles = stage.vehicles;

  /* Fun pass: par = the BFS-optimal move count for this stage (the
     generator already proves every stage solvable; solving once per
     stage here is the same search it runs at generation time). */
  const par = useMemo(() => {
    const r = solveRushHour(vehicles);
    return r.moves > 0 ? r.moves : null;
  }, [vehicles]);

  /* Fun pass: the exit lane is open when no vehicle blocks the cells
     between the red car's nose and the right edge of row 3. */
  const exitOpen = useMemo(() => {
    if (phase !== "playing") return false;
    const ti = vehicles.findIndex((v) => v.target);
    if (ti < 0) return false;
    const t = vehicles[ti];
    const p = positions[ti];
    const occ = occupiedSet(vehicles, positions, ti);
    for (let c = p.c + t.len; c < SIZE; c++) {
      if (occ.has(`${EXIT_ROW},${c}`)) return false;
    }
    return true;
  }, [vehicles, positions, phase]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BEST_KEY);
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) setBest(n);
      }
    } catch {
      // storage unavailable — best time just won't persist
    }
    try {
      const rawRun = window.localStorage.getItem(BEST_RUN_KEY);
      if (rawRun) {
        const parsed = JSON.parse(rawRun) as BestRun;
        if (Number.isFinite(parsed?.stages) && Number.isFinite(parsed?.ms)) setBestRun(parsed);
      }
    } catch {
      // storage unavailable — best run just won't persist
    }
    const timeouts = timeoutsRef.current;
    return () => {
      timeouts.forEach((t) => window.clearTimeout(t));
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // Cumulative timer — runs only while playing (pauses for the
  // countdown and stage splashes), never resets mid-run. Frozen
  // while paused (H11): the interval is torn down and the banked
  // total is the clock until Resume re-anchors playStartRef.
  useEffect(() => {
    if (phase !== "playing" || paused) return;
    playStartRef.current = Date.now();
    const id = window.setInterval(() => {
      setElapsed(bankedRef.current + (Date.now() - playStartRef.current));
    }, 47);
    return () => window.clearInterval(id);
  }, [phase, paused]);

  const pauseGame = useCallback(() => {
    if (phase !== "playing" || pausedRef.current) return;
    bankedRef.current =
      bankedRef.current + (Date.now() - playStartRef.current);
    setElapsed(bankedRef.current);
    /* a drag in progress can't survive a hidden tab — drop it */
    dragRef.current = null;
    setDrag(null);
    setSelected(null);
    pausedRef.current = true;
    setPaused(true);
  }, [phase]);

  const resumeGame = useCallback(() => {
    pausedRef.current = false;
    setPaused(false);
  }, []);

  useVisibilityPause(phase === "playing", pauseGame);

  // 3-2-1-GO countdown before each stage.
  useEffect(() => {
    if (phase !== "countdown") return;
    setCount(3);
    const ids = [
      window.setTimeout(() => setCount(2), 650),
      window.setTimeout(() => setCount(1), 1300),
      window.setTimeout(() => setCount(0), 1950), // GO!
      window.setTimeout(() => setPhase("playing"), 2500),
    ];
    timeoutsRef.current.push(...ids);
    return () => ids.forEach((t) => window.clearTimeout(t));
  }, [phase, stageIdx]);

  // Pre-generate the next stage while the player plays this one, so
  // advancing to a generated stage never hitches. getStage caches,
  // so this runs once per stage.
  useEffect(() => {
    if (phase !== "countdown" && phase !== "playing") return;
    const t = window.setTimeout(() => getStage(stageIdx + 1), 100);
    return () => window.clearTimeout(t);
  }, [phase, stageIdx]);

  const showToast = useCallback((text: string, ms = 1800) => {
    setToast(text);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  // Fun pass: the moment the lane opens, say so once — that is the
  // near-miss payoff the player has been working toward.
  useEffect(() => {
    if (exitOpen && !exitOpenToastShown) {
      setExitOpenToastShown(true);
      play("good");
      showToast("Exit is open — drive out!");
    }
  }, [exitOpen, exitOpenToastShown, play, showToast]);

  const startGame = useCallback(() => {
    play("click");
    bankedRef.current = 0;
    stageTimesRef.current = [];
    setStageTimes([]);
    setElapsed(0);
    setIsNewBest(false);
    totalMovesRef.current = 0;
    setIsNewBestRun(false);
    setStageIdx(0);
    setPositions(getStage(0).vehicles.map((v) => ({ r: v.r, c: v.c })));
    setUndoStack([]);
    setMoves(0);
    setExiting(false);
    setSelected(null);
    setToast(null);
    setSharpStreak(0);
    setExitOpenToastShown(false);
    setPhase("countdown");
  }, [play]);

  const completeStage = useCallback(() => {
    if (pausedRef.current) return;
    const total = bankedRef.current + (Date.now() - playStartRef.current);
    bankedRef.current = total;
    setElapsed(total);
    const prev = stageTimesRef.current.reduce((a, b) => a + b, 0);
    stageTimesRef.current = [...stageTimesRef.current, total - prev];
    setStageTimes(stageTimesRef.current);
    setExiting(false);
    // The run never ends — stages keep coming. The best time is the
    // best total for the three hand-designed stages, banked when
    // Stage 3 is cleared.
    if (stageIdx === 2 && (best == null || total < best)) {
      setIsNewBest(true);
      setBest(total);
      try {
        window.localStorage.setItem(BEST_KEY, String(total));
      } catch {
        // storage unavailable
      }
    }
    play("good");
    // Fun pass: solving at or under par extends the sharp streak —
    // the reason to replay a stage efficiently instead of just
    // shoving cars around until the exit opens.
    if (par != null && moves <= par) setSharpStreak((s) => s + 1);
    else setSharpStreak(0);
    setPhase("stageClear");
    const t = window.setTimeout(() => {
      const next = stageIdx + 1;
      setStageIdx(next);
      setPositions(getStage(next).vehicles.map((v) => ({ r: v.r, c: v.c })));
      setUndoStack([]);
      setMoves(0);
      setSelected(null);
      setExitOpenToastShown(false);
      setPhase("countdown");
    }, 1800);
    timeoutsRef.current.push(t);
  }, [stageIdx, play, best, moves, par]);

  /** Commit one slide (drag or arrow key). The target sliding to
   *  anchor col 5+ has left through the exit. */
  const commitMove = useCallback(
    (idx: number, cells: number) => {
      if (cells === 0) return;
      totalMovesRef.current += 1;
      const v = vehicles[idx];
      const p = positions[idx];
      const np = v.horiz ? { r: p.r, c: p.c + cells } : { r: p.r + cells, c: p.c };
      /* A11y: announce the slide — vehicle, direction, move count. */
      const vName = v.target
        ? "Red target car"
        : `${v.kind === "truck" ? "Truck" : "Car"} ${v.id}`;
      const dir = v.horiz ? (cells > 0 ? "right" : "left") : cells > 0 ? "down" : "up";
      if (v.target && np.c >= 5) {
        play("swoosh");
        setExiting(true);
        setMoveMsg(
          `Red target car drove out through the exit — stage cleared in ${totalMovesRef.current} moves.`
        );
        const t = window.setTimeout(() => completeStage(), 430);
        timeoutsRef.current.push(t);
        return;
      }
      setMoveMsg(
        `${vName} slid ${dir} ${Math.abs(cells)} cell${Math.abs(cells) === 1 ? "" : "s"} — move ${totalMovesRef.current}.`
      );
      setUndoStack((s) => [...s.slice(-199), positions]);
      setPositions((prev) => prev.map((q, j) => (j === idx ? np : q)));
      setMoves((m) => m + 1);
      play("pop");
    },
    [vehicles, positions, play, completeStage]
  );

  /* ---- pointer drag (mouse + touch) ---- */

  const onPointerDown = (e: React.PointerEvent, idx: number) => {
    if (phase !== "playing" || exiting || dragRef.current) return;
    if (pausedRef.current) return;
    e.preventDefault();
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const limits = slideLimits(vehicles, positions, idx);
    dragRef.current = {
      idx,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      cell: rect.width / SIZE,
      neg: limits.neg,
      pos: limits.pos,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // capture unavailable (e.g. pointer already released) — the
      // drag still tracks while the pointer stays over the vehicle
    }
    setDrag({ idx, offset: 0 });
    setSelected(idx);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const v = vehicles[d.idx];
    const deltaPx = v.horiz ? e.clientX - d.startX : e.clientY - d.startY;
    const raw = deltaPx / d.cell;
    const clamped = Math.max(-d.neg, Math.min(d.pos, raw));
    setDrag({ idx: d.idx, offset: clamped });
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    const v = vehicles[d.idx];
    const deltaPx = v.horiz ? e.clientX - d.startX : e.clientY - d.startY;
    const raw = deltaPx / d.cell;
    const clamped = Math.max(-d.neg, Math.min(d.pos, raw));
    commitMove(d.idx, Math.round(clamped));
  };

  /* ---- keyboard: tap a vehicle to select it, arrow keys slide it ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== "playing" || exiting || selected == null) return;
      if (pausedRef.current) return;
      const v = vehicles[selected];
      const step = v.horiz
        ? e.key === "ArrowLeft"
          ? -1
          : e.key === "ArrowRight"
            ? 1
            : null
        : e.key === "ArrowUp"
          ? -1
          : e.key === "ArrowDown"
            ? 1
            : null;
      if (step == null) return;
      e.preventDefault();
      const limits = slideLimits(vehicles, positions, selected);
      if ((step < 0 && limits.neg < 1) || (step > 0 && limits.pos < 1)) return;
      commitMove(selected, step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, exiting, selected, vehicles, positions, commitMove]);

  /** Undo restores the previous board — a player can never get stuck. */
  const undo = () => {
    if (phase !== "playing" || exiting || undoStack.length === 0) return;
    if (pausedRef.current) return;
    play("click");
    setPositions(undoStack[undoStack.length - 1]);
    setUndoStack((s) => s.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
    setMoveMsg("Undid one move.");
  };

  /** Reset restores the current stage's starting positions (timer NOT reset). */
  const resetStage = () => {
    if (phase !== "playing" || exiting) return;
    if (pausedRef.current) return;
    play("click");
    setPositions(vehicles.map((v) => ({ r: v.r, c: v.c })));
    setUndoStack([]);
    setMoves(0);
    setSelected(null);
    showToast("Stage reset — the clock keeps running");
  };

  /** Finish the run: bank the clock, stop the timer and show the run summary. */
  const finishRun = () => {
    if (phase !== "playing" || pausedRef.current) return;
    play("click");
    timeoutsRef.current.forEach((t) => window.clearTimeout(t));
    timeoutsRef.current = [];
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    const total = bankedRef.current + (Date.now() - playStartRef.current);
    bankedRef.current = total;
    setElapsed(total);
    const stagesCleared = stageIdx;
    const movesTotal = totalMovesRef.current;
    setFinalMs(total);
    setFinalStages(stagesCleared);
    setFinalMoves(movesTotal);
    const prev = bestRun;
    const isBest =
      stagesCleared > 0 &&
      (prev == null ||
        stagesCleared > prev.stages ||
        (stagesCleared === prev.stages && total < prev.ms));
    setIsNewBestRun(isBest);
    if (isBest) {
      const next: BestRun = { stages: stagesCleared, ms: total, moves: movesTotal };
      setBestRun(next);
      try {
        window.localStorage.setItem(BEST_RUN_KEY, JSON.stringify(next));
      } catch {
        // storage unavailable
      }
    }
    setExiting(false);
    setToast(null);
    setPhase("finished");
  };

  const chipCls =
    "inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl border border-[#E5D9B8] bg-white/75 px-4 shadow-sm backdrop-blur-md";

  return (
    <section
      className="relative w-full"
      style={{
        minHeight: "max(620px, calc(100vh - 76px))",
        background:
          "radial-gradient(720px 420px at 50% -80px, rgba(255,176,32,0.20), transparent 65%), linear-gradient(180deg,#FFF9E8 0%,#FDF0CE 55%,#FBEEC4 100%)",
      }}
      aria-label="Traffic Jam sliding-block puzzle game"
    >
      <style>{`@keyframes tj-pop { 0% { opacity: 0; transform: translate(-50%, -8px) scale(0.92); } 100% { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes tj-count { 0% { opacity: 0; transform: scale(1.6); } 100% { opacity: 1; transform: scale(1); } }`}</style>
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-4 py-6 sm:py-8">
        <h2 className="font-game-ui text-[30px] font-black tracking-tight text-stone-900">
          Traffic Jam
        </h2>
        <p className="mt-1 text-center font-game-ui text-[15px] font-medium text-stone-600">
          Slide the cars aside and drive the red car out of the grid.
        </p>

        {/* A11y: polite live region — every slide and undo is announced. */}
        <p aria-live="polite" className="sr-only">
          {moveMsg}
        </p>

        {/* HUD */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <span className={chipCls}>
            <span className="font-game-ui text-[13px] font-black leading-none text-stone-900 tabular-nums">
              {stageIdx + 1} · {stage.label}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-stone-500">
              STAGE
            </span>
          </span>
          <span className={chipCls}>
            <span className="font-game-mono text-[17px] font-bold leading-none text-[#E8490F] tabular-nums">
              {formatTime(elapsed)}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-stone-500">
              TIME
            </span>
          </span>
          <span className={chipCls}>
            <span className="font-game-ui text-[17px] font-black leading-none text-stone-900 tabular-nums">
              {moves}
            </span>
            <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-stone-500">
              MOVES{par != null ? ` · PAR ${par}` : ""}
            </span>
          </span>
          {sharpStreak >= 2 && (
            <span className={chipCls} role="status" aria-label={`Sharp streak: ${sharpStreak} stages at or under par`}>
              <span className="font-game-ui text-[17px] font-black leading-none text-[#E8490F] tabular-nums">
                🔥 ×{sharpStreak}
              </span>
              <span className="mt-1 font-game-ui text-[11px] font-extrabold tracking-[0.22em] text-stone-500">
                SHARP STREAK
              </span>
            </span>
          )}
          {/* H14: mute — this game plays sounds but had no mute control. */}
          <SoundButton clean />
        </div>

        {/* board */}
        <div
          className="relative mt-4 w-full max-w-[500px] overflow-hidden rounded-[22px] border border-[#C9B586]/60 p-[2.5%] shadow-[0_24px_50px_-20px_rgba(120,90,20,0.45)]"
          style={{ background: "linear-gradient(180deg,#E2D3AC 0%,#D3BF8D 100%)" }}
        >
          <div ref={boardRef} className="relative aspect-square w-full">
            {/* cells */}
            <div className="absolute inset-0 overflow-hidden rounded-[14px]">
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
                  const isLane = r === EXIT_ROW;
                  return (
                    <div
                      key={i}
                      style={{
                        backgroundColor: isLane
                          ? "#F6EED6"
                          : (r + c) % 2 === 0
                            ? "#EFE6CE"
                            : "#E9DFC6",
                        boxShadow: "inset 0 0 0 1px rgba(120,96,50,0.10)",
                      }}
                    />
                  );
                })}
              </div>
              {/* dashed centre line down the exit lane */}
              <div
                className="absolute left-0 right-0 border-t-[3px] border-dashed border-[#D9A441]"
                style={{ top: "41.6667%" }}
                aria-hidden="true"
              />
            </div>

            {/* vehicles */}
            <div className="absolute inset-0">
              {vehicles.map((v, i) => {
                const p = positions[i];
                const isDragging = drag != null && drag.idx === i;
                const offsetCells =
                  drag != null && drag.idx === i
                    ? drag.offset
                    : exiting && v.target
                      ? SIZE - p.c
                      : 0;
                const translate = v.horiz
                  ? `translateX(${(offsetCells / v.len) * 100}%)`
                  : `translateY(${(offsetCells / v.len) * 100}%)`;
                const scale = isDragging ? " scale(1.04)" : "";
                return (
                  <div
                    key={v.id}
                    role="button"
                    tabIndex={phase === "playing" ? 0 : -1}
                    aria-label={
                      v.target
                        ? "Red target car — drag it out the right exit"
                        : `${v.kind === "truck" ? "Truck" : "Car"} — drag along its long axis`
                    }
                    aria-pressed={selected === i}
                    onKeyDown={(e) => {
                      if (phase !== "playing" || exiting) return;
                      if (pausedRef.current) return;
                      if (e.key === "Enter" || e.key === " ") {
                        /* M27: keyboard users can now select a vehicle —
                           the window arrow-key handler then slides it. */
                        e.preventDefault();
                        setSelected(i);
                      }
                    }}
                    onFocus={() => {
                      if (phase === "playing" && !exiting && !pausedRef.current) setSelected(i);
                    }}
                    onPointerDown={(e) => onPointerDown(e, i)}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`absolute select-none outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#E8490F] ${
                      phase === "playing" && !exiting
                        ? "cursor-grab touch-none active:cursor-grabbing"
                        : "pointer-events-none"
                    } ${selected === i && phase === "playing" ? "z-20 ring-2 ring-white/90" : "z-10"}`}
                    style={{
                      left: `${(p.c / SIZE) * 100}%`,
                      top: `${(p.r / SIZE) * 100}%`,
                      width: v.horiz ? `${(v.len / SIZE) * 100}%` : `${(1 / SIZE) * 100}%`,
                      height: v.horiz ? `${(1 / SIZE) * 100}%` : `${(v.len / SIZE) * 100}%`,
                      transform: `${translate}${scale}`,
                      transition: isDragging
                        ? "none"
                        : exiting && v.target
                          ? "transform 420ms ease-in"
                          : "transform 180ms cubic-bezier(0.3, 1.2, 0.4, 1)",
                      zIndex: isDragging ? 30 : undefined,
                      borderRadius: "10px",
                    }}
                  >
                    <VehicleArt v={v} />
                  </div>
                );
              })}
            </div>

            {/* EXIT marker on the right edge of the exit lane — pulses
                once the lane is clear so the payoff is visible. */}
            <div
              className={`absolute z-30 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#1F9D55] font-game-ui text-[15px] font-black text-white shadow-md ring-2 ring-white/80${exitOpen ? " animate-pulse" : ""}`}
              style={{ top: "41.6667%", right: "-9px" }}
              aria-label="Exit — row 3, right edge"
            >
              →
            </div>

            {/* toast */}
            {toast && phase === "playing" && (
              <div
                className="absolute left-1/2 top-3 z-40 whitespace-nowrap rounded-full border border-amber-300/60 bg-white/95 px-4 py-2 font-game-ui text-[13px] font-extrabold text-stone-800 shadow-lg"
                style={{ animation: "tj-pop 0.25s ease-out both" }}
                role="status"
              >
                {toast}
              </div>
            )}

            {/* ready overlay */}
            {phase === "ready" && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 rounded-[14px] bg-[#FFF9E8]/88 p-6 text-center backdrop-blur-[3px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-[#B45309]">
                  Sliding-block puzzle · endless stages
                </p>
                <p className="max-w-[300px] font-game-ui text-[16px] font-semibold leading-relaxed text-stone-800">
                  Every car slides only along its own length. Clear a path
                  through the jam and drive the red car out the right exit.
                  Stages 1–3 are fixed — after that a fresh jam is generated
                  for every stage, and it never runs out.
                </p>
                {best != null && (
                  <p className="font-game-mono text-[13px] font-bold text-[#B45309] tabular-nums">
                    Best time (stages 1–3): {formatTime(best)}
                  </p>
                )}
                {bestRun != null && (
                  <p className="font-game-mono text-[13px] font-bold text-[#B45309] tabular-nums">
                    Best run: {bestRun.stages} stage{bestRun.stages === 1 ? "" : "s"} cleared in {formatTime(bestRun.ms)}
                  </p>
                )}
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex min-h-[54px] touch-manipulation items-center justify-center rounded-full bg-gradient-to-b from-[#FF6A3D] to-[#F43F1E] px-10 font-game-ui text-[16px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(244,63,30,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
                >
                  ▶&nbsp; Play
                </button>
                <p className="font-game-ui text-[12px] font-semibold text-stone-500">
                  Drag with mouse or finger · Tab to a car, Enter to select it, then use arrow keys
                </p>
              </div>
            )}

            {/* countdown overlay */}
            {phase === "countdown" && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 rounded-[14px] bg-[#FFF9E8]/78 text-center backdrop-blur-[2px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-[#B45309]">
                  {stage.name}
                </p>
                <p className="font-game-ui text-4xl font-black text-stone-900">{stage.label}</p>
                <p className="mt-1 max-w-[260px] font-game-ui text-[13px] font-semibold text-stone-500">
                  {stage.blurb}
                </p>
                {par != null && (
                  <p className="font-game-ui text-[13px] font-extrabold text-[#B45309] tabular-nums">
                    Par: {par} moves — match it to keep a sharp streak
                  </p>
                )}
                <p
                  key={count}
                  className="mt-3 font-game-ui text-6xl font-black text-[#E8490F]"
                  style={{ animation: "tj-count 0.3s ease-out both" }}
                  aria-live="polite"
                >
                  {count === 0 ? "GO!" : count}
                </p>
              </div>
            )}

            {/* stage clear overlay */}
            {phase === "stageClear" && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 rounded-[14px] bg-[#FFF9E8]/85 p-6 text-center backdrop-blur-[3px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-[#1F9D55]">
                  {stage.name} cleared
                </p>
                <p className="font-game-mono text-4xl font-black text-stone-900 tabular-nums">
                  {formatTime(stageTimes[stageTimes.length - 1] ?? 0)}
                </p>
                <p className="font-game-ui text-[15px] font-extrabold text-stone-800 tabular-nums">
                  {par != null
                    ? moves <= par
                      ? `★ Perfect — ${moves} moves, par ${par}${sharpStreak >= 2 ? ` · sharp streak ×${sharpStreak}` : ""}`
                      : `${moves} moves · par ${par} (${moves - par} over)`
                    : `${moves} moves`}
                </p>
                <p className="font-game-ui text-[13px] font-semibold text-stone-500">
                  Total so far: {formatTime(elapsed)}
                </p>
                {stageIdx === 2 && isNewBest && (
                  <p className="rounded-full border border-amber-400/70 bg-amber-300/25 px-4 py-1.5 font-game-ui text-[13px] font-extrabold text-amber-700">
                    ★ New best time for stages 1–3!
                  </p>
                )}
                <p className="mt-2 font-game-ui text-[14px] font-bold text-stone-700">
                  Next: {getStage(stageIdx + 1).name} · {getStage(stageIdx + 1).label}
                </p>
              </div>
            )}

            {/* run summary overlay */}
            {phase === "finished" && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 overflow-y-auto rounded-[14px] bg-[#FFF9E8]/92 p-6 text-center backdrop-blur-[3px]">
                <p className="font-game-ui text-[11px] font-extrabold uppercase tracking-[0.3em] text-[#1F9D55]">
                  Run finished
                </p>
                <p className="font-game-ui text-4xl font-black text-stone-900">
                  {finalStages} stage{finalStages === 1 ? "" : "s"} cleared
                </p>
                <p className="font-game-mono text-[15px] font-bold text-stone-700 tabular-nums">
                  Time {formatTime(finalMs)} · {finalMoves} moves
                </p>
                {stageTimes.length > 0 && (
                  <p className="font-game-ui text-[12px] font-semibold text-stone-500">
                    {stageTimes.map((t, i) => `Stage ${i + 1}: ${formatTime(t)}`).join(" · ")}
                  </p>
                )}
                {isNewBestRun && (
                  <p className="rounded-full border border-amber-400/70 bg-amber-300/25 px-4 py-1.5 font-game-ui text-[13px] font-extrabold text-amber-700">
                    ★ New best run!
                  </p>
                )}
                {!isNewBestRun && bestRun != null && (
                  <p className="font-game-ui text-[12px] font-semibold text-stone-500">
                    Best run: {bestRun.stages} stage{bestRun.stages === 1 ? "" : "s"} in {formatTime(bestRun.ms)}
                  </p>
                )}
                <div className="mt-1 w-full max-w-[360px] text-left">
                  <ShareBox text={trafficJamShare(finalStages, finalMs, finalMoves, isNewBestRun)} label="Share your run" />
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="mt-2 inline-flex min-h-[54px] touch-manipulation items-center justify-center rounded-full bg-gradient-to-b from-[#FF6A3D] to-[#F43F1E] px-10 font-game-ui text-[16px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(244,63,30,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
                >
                  ▶&nbsp; Play again
                </button>
              </div>
            )}

          </div>
        </div>

        {/* controls */}
        {(phase === "playing" || phase === "countdown" || phase === "stageClear") && (
          <div className="mt-5 flex w-full max-w-[500px] flex-col items-center gap-2">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={pauseGame}
                disabled={phase !== "playing" || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-[#E5D9B8] bg-white/80 px-5 font-game-ui text-[13px] font-extrabold text-stone-800 shadow-sm backdrop-blur-md transition-all hover:bg-white active:scale-95 disabled:opacity-40"
              >
                ❚❚ Pause
              </button>
              <button
                type="button"
                onClick={undo}
                disabled={phase !== "playing" || undoStack.length === 0 || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-[#E5D9B8] bg-white/80 px-5 font-game-ui text-[13px] font-extrabold text-stone-800 shadow-sm backdrop-blur-md transition-all hover:bg-white active:scale-95 disabled:opacity-40"
              >
                ↩ Undo
              </button>
              <button
                type="button"
                onClick={resetStage}
                disabled={phase !== "playing" || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-[#E5D9B8] bg-white/80 px-5 font-game-ui text-[13px] font-extrabold text-stone-800 shadow-sm backdrop-blur-md transition-all hover:bg-white active:scale-95 disabled:opacity-40"
              >
                ↺ Reset stage
              </button>
              <button
                type="button"
                onClick={finishRun}
                disabled={phase !== "playing" || paused}
                className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-full border border-[#E5D9B8] bg-white/80 px-5 font-game-ui text-[13px] font-extrabold text-stone-800 shadow-sm backdrop-blur-md transition-all hover:bg-white active:scale-95 disabled:opacity-40"
              >
                🏁 Finish run
              </button>
            </div>
            <p className="text-center font-game-ui text-[11px] font-semibold text-stone-500">
              Undo steps back as far as you like — you can never get stuck. Reset
              restores this stage; the clock keeps running. Finish run stops the
              clock and shows your summary.
            </p>
          </div>
        )}

        {phase === "ready" && (
          <p className="mt-5 text-center font-game-ui text-[13px] font-semibold text-stone-500">
            No lives, no score, no time limit — just you, the traffic, and the clock.
          </p>
        )}
      </div>

      {/* H11: paused overlay — the clock is frozen until Resume. */}
      {paused && phase === "playing" && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#2B1D12]/80 px-5 text-center"
          role="status"
          aria-live="polite"
        >
          <p className="font-game-ui text-[24px] font-black tracking-[0.08em] text-white">
            ❚❚ PAUSED
          </p>
          <p className="max-w-sm font-game-ui text-[13px] font-semibold leading-relaxed text-white/75">
            Your timer is stopped — take your time, then drive back in.
          </p>
          <button
            type="button"
            onClick={resumeGame}
            className="inline-flex min-h-[48px] touch-manipulation items-center justify-center rounded-full bg-[#E8490F] px-8 font-game-ui text-[14px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(232,73,15,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
          >
            RESUME
          </button>
        </div>
      )}
    </section>
  );
}

export function TrafficJamGame() {
  return (
    <SoundProvider>
      <TrafficJamInner />
    </SoundProvider>
  );
}
