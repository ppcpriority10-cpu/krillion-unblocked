"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  TIPPING_OBJECTS,
  type Shape,
  type TippingObject,
} from "@/data/tipping-objects";
import { loadBest, readJSON, saveBestIfHigher, writeJSON } from "@/lib/storage";
import { SITE_URL, clipboardCopy, scoreSquare } from "@/lib/share";
import {
  NavyButton,
  PixelCta,
  SoundButton,
  SoundProvider,
  useGameSound,
} from "@/components/game/ArcadeUI";

/**
 * Tipping Point — find where an object balances on a fulcrum.
 *
 *   slide the object left/right (drag, arrow keys or the slider)
 *   until you think the fulcrum is under its balance point, then
 *   TEST BALANCE. The fulcrum's flat top narrows from 40% of the
 *   object's length down to a 4% point: while the true balance
 *   point is over the top the object stands; the moment the top's
 *   edge passes under it, the object tips and falls. Within 2%
 *   of the point when the top stops narrowing, it holds.
 *
 *   5 rounds a run, unlimited runs, no timer. Each round scored
 *   out of 100 by how far the pivot is from the true balance
 *   point as a share of the object's length, then multiplied by
 *   the round's weight (×1, ×1, ×2, ×3, ×3). Perfect run = 1,000.
 *   Best score is kept on the device; objects are dealt from a
 *   shuffled deck of the whole catalogue, so no object repeats
 *   until every one has been dealt, then the deck is reshuffled.
 *   Fun pass (2026-12-10): balance-streak chip in the HUD, a
 *   SO CLOSE callout (2–5% off), a run-total progress bar, an
 *   AHEAD OF BEST pace chip, and a run grade on the results screen.
 *   Scoring itself is unchanged — the streak and grade are display
 *   only, and a balanced hold now sounds "good" while a tip sounds
 *   "bad" instead of the same "pop" for both.
 */

/* ---------- scene geometry (viewBox 0 0 940 430) ---------- */
const SCENE_W = 940;
const FULCRUM_X = 470; // the fulcrum never moves; the object slides
const TOP_Y = 238; // top of the fulcrum's flat bar
const GROUND_Y = 370;
const OBJ_W = 480; // on-screen width of the 600-unit object drawing
const OBJ_H = 112;
const OBJ_SCALE = OBJ_W / 600; // object drawing (600 units) scaled to screen
const OBJ_SPAN = 448; // on-screen length of the object (x 20–580 of 600)
const OBJ_INSET = 16; // 20 object units × 0.8 scale
const TOP_HALF_START = OBJ_SPAN * 0.2; // top starts 40% of the length wide
const TOP_HALF_END = OBJ_SPAN * 0.02; // …and narrows to a 4% point
const PIVOT_MIN = 0.02;
const PIVOT_MAX = 0.98;
const ROUND_WEIGHTS = [1, 1, 2, 3, 3];
const ROUNDS = 5;
const DECK_KEY = "krillion:tipping-point:deck";

const NARROW_MS = 1800;
const TIP_MS = 700;
const BOUNCE_MS = 300;
const WOBBLE_MS = 700;
const TIP_FALL = GROUND_Y - TOP_Y; // how far the falling end can drop
const TIP_MAX_DEG = 44; // steepest the object ever leans when it falls

type Phase = "ready" | "aim" | "verdict" | "reveal" | "finished";

interface Dealt {
  obj: TippingObject;
  mirrored: boolean;
}

interface RoundResult {
  name: string;
  offPct: number;
  score: number;
  weight: number;
  points: number;
  balanced: boolean;
}

interface Verdict {
  offPct: number;
  score: number;
  balanced: boolean;
}

/* ---------- scoring: smooth curve through the anchor points ---------- */
const SCORE_ANCHORS: [number, number][] = [
  [0, 100],
  [2, 100],
  [3, 92],
  [5, 76],
  [10, 41],
  [15, 15],
  [20, 0],
];

/** Points (0–100) for a miss of `offPct` percent of the object's length. */
function scoreForOff(offPct: number): number {
  if (offPct <= 2) return 100;
  if (offPct >= 20) return 0;
  for (let i = 0; i < SCORE_ANCHORS.length - 1; i++) {
    const [x0, y0] = SCORE_ANCHORS[i];
    const [x1, y1] = SCORE_ANCHORS[i + 1];
    if (offPct >= x0 && offPct <= x1) {
      const t = (offPct - x0) / (x1 - x0);
      const s = t * t * (3 - 2 * t); // smoothstep — smooth through the anchors
      return Math.round(y0 + (y1 - y0) * s);
    }
  }
  return 0;
}

function verdictLabel(v: Verdict): string {
  if (v.balanced) return "Balanced!";
  if (v.offPct <= 5) return "So close — it tipped at the last moment";
  if (v.offPct <= 10) return "Close, but it tipped over";
  if (v.offPct <= 15) return "It tipped over";
  return "Way off — it went over at once";
}

/** Fun pass (2026-12-10): balance streaks, derived from the results so
    far — the current run of balanced rounds, and the best run this run. */
function streakOf(rs: RoundResult[]): { current: number; best: number } {
  let cur = 0;
  let best = 0;
  for (const r of rs) {
    cur = r.balanced ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return { current: cur, best };
}

/** Fun pass (2026-12-10): a grade for the finished run — display only,
    the scoring itself is unchanged. */
function runGrade(total: number): [string, string] {
  if (total >= 900) return ["S", "Steady hands — a master balancer."];
  if (total >= 750) return ["A", "Sharp eye — nearly always on the point."];
  if (total >= 550) return ["B", "Solid feel — the point is coming to you."];
  if (total >= 350) return ["C", "Getting there — watch the ghost reveal."];
  return ["D", "Keep sliding — every round teaches the feel."];
}

/* ---------- dealing ---------- */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deal 5 objects from a shuffled deck of the whole catalogue: no
    object repeats until every object has been dealt once, then the
    deck is reshuffled for the next cycle. Later rounds favour
    objects whose weight sits far from the middle. */
function dealRun(): Dealt[] {
  const byId = new Map(TIPPING_OBJECTS.map((o) => [o.id, o]));
  // the stored deck is the undealt remainder of the current cycle
  let deck = readJSON<string[]>(DECK_KEY, []).filter((id) => byId.has(id));
  // catalogue grew since the deck was built: new objects join the
  // back of the deck so they appear before anything repeats
  const missing = shuffle(
    TIPPING_OBJECTS.filter((o) => !deck.includes(o.id)).map((o) => o.id)
  );
  deck = [...deck, ...missing];
  if (deck.length < ROUNDS) {
    // fewer than a run left in this cycle: the undealt remainder
    // stays at the front, then a fresh shuffle of everything else,
    // so the run completes the old cycle before any object repeats
    const rest = deck;
    const others = shuffle(
      TIPPING_OBJECTS.filter((o) => !rest.includes(o.id)).map((o) => o.id)
    );
    deck = [...rest, ...others];
  }
  const pickedIds = deck.slice(0, ROUNDS);
  writeJSON(DECK_KEY, deck.slice(ROUNDS));
  const picked = pickedIds
    .map((id) => byId.get(id))
    .filter((o): o is TippingObject => o !== undefined);
  // most central balance first, most extreme last
  picked.sort((a, b) => Math.abs(a.balance - 0.5) - Math.abs(b.balance - 0.5));
  return picked.map((obj) => ({ obj, mirrored: Math.random() < 0.5 }));
}

/** The balance point as the player sees it (mirroring flips it). */
function effectiveBalance(d: Dealt): number {
  return d.mirrored ? 1 - d.obj.balance : d.obj.balance;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** Scene x of the object's left edge for a given pivot fraction. */
function objLeftX(pivot: number): number {
  return FULCRUM_X - OBJ_INSET - pivot * OBJ_SPAN;
}

/** Lowest point (in object units, 0–140) of one shape, stroke included. */
function shapeBottom(s: Shape): number {
  switch (s.k) {
    case "rect":
      return s.y + s.h;
    case "ellipse":
      return s.cy + s.ry;
    case "circle":
      return s.cy + s.r;
    case "line":
      return Math.max(s.y1, s.y2) + (s.sw ?? 0) / 2;
    case "polygon": {
      const nums = s.points.split(/[\s,]+/).map(Number);
      let m = 0;
      for (let i = 1; i < nums.length; i += 2) m = Math.max(m, nums[i]);
      return m + (s.sw ?? 0) / 2;
    }
    case "path": {
      // path data here is only M/L/Q/C commands, whose numbers come in
      // x,y pairs — so the y values sit at the odd indices
      const nums = s.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
      let m = 0;
      for (let i = 1; i < nums.length; i += 2) m = Math.max(m, nums[i]);
      return m + (s.sw ?? 0) / 2;
    }
  }
}

/** Lowest point of the whole object drawing (object units). */
function objectBottom(obj: TippingObject): number {
  return Math.max(...obj.shapes.map(shapeBottom));
}

/* ---------- object art ---------- */
function ShapeEl({ s }: { s: Shape }) {
  switch (s.k) {
    case "rect":
      return (
        <rect
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={s.rx}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.sw}
          opacity={s.o}
        />
      );
    case "ellipse":
      return (
        <ellipse
          cx={s.cx}
          cy={s.cy}
          rx={s.rx}
          ry={s.ry}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.sw}
          opacity={s.o}
        />
      );
    case "circle":
      return (
        <circle
          cx={s.cx}
          cy={s.cy}
          r={s.r}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.sw}
          opacity={s.o}
        />
      );
    case "path":
      return (
        <path
          d={s.d}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.sw}
          strokeLinecap={s.lc}
          opacity={s.o}
        />
      );
    case "line":
      return (
        <line
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.stroke}
          strokeWidth={s.sw}
          strokeLinecap={s.lc}
          opacity={s.o}
        />
      );
    case "polygon":
      return (
        <polygon
          points={s.points}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.sw}
          opacity={s.o}
        />
      );
  }
}

function ObjectArt({
  obj,
  mirrored,
  opacity,
}: {
  obj: TippingObject;
  mirrored: boolean;
  opacity?: number;
}) {
  return (
    <svg
      width={OBJ_W}
      height={OBJ_H}
      viewBox="0 0 600 140"
      role="img"
      aria-label={obj.name}
      style={{ overflow: "visible", display: "block" }}
    >
      <g
        transform={mirrored ? "translate(600 0) scale(-1 1)" : undefined}
        opacity={opacity}
      >
        {obj.shapes.map((s, i) => (
          <ShapeEl key={i} s={s} />
        ))}
      </g>
    </svg>
  );
}

/* ---------- the balance scene ---------- */
interface SceneProps {
  obj: TippingObject;
  mirrored: boolean;
  pivot: number;
  topHalf: number;
  tipAngle: number;
  tipDrop: number;
  rotCx: number;
  /** reveal mode: ghost object + balance markers instead of the live object */
  ghost: boolean;
  showPivotLine: boolean;
  balanceX: number;
  gapPct: number;
  gapCm: number;
}

function BalanceScene({
  obj,
  mirrored,
  pivot,
  topHalf,
  tipAngle,
  tipDrop,
  rotCx,
  ghost,
  showPivotLine,
  balanceX,
  gapPct,
  gapCm,
}: SceneProps) {
  const left = objLeftX(pivot);
  // the object's own lowest point rests on the top bar — the drawings
  // vary in height, so a fixed y left thin objects floating above it
  const objY = TOP_Y - objectBottom(obj) * OBJ_SCALE;
  const gapLo = Math.min(FULCRUM_X, balanceX);
  const gapHi = Math.max(FULCRUM_X, balanceX);
  const gapMid = (gapLo + gapHi) / 2;
  return (
    <svg
      viewBox={`0 0 ${SCENE_W} 430`}
      className="font-game-ui block h-auto w-full select-none"
      role="img"
      aria-label={`${obj.name} on a fulcrum`}
    >
      <defs>
        <linearGradient id="tp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9F1F7" />
          <stop offset="100%" stopColor="#FBF8F1" />
        </linearGradient>
        <linearGradient id="tp-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A9804E" />
          <stop offset="100%" stopColor="#8A6A3A" />
        </linearGradient>
      </defs>

      {/* backdrop + floor */}
      <rect x="0" y="0" width={SCENE_W} height="430" fill="url(#tp-sky)" />
      <rect x="0" y={GROUND_Y} width={SCENE_W} height="60" fill="url(#tp-floor)" />
      <line x1="0" y1={GROUND_Y} x2={SCENE_W} y2={GROUND_Y} stroke="#5B3A1E" strokeWidth="2" />
      <line x1="0" y1="392" x2={SCENE_W} y2="392" stroke="#6E5233" strokeWidth="1" opacity="0.5" />
      <line x1="0" y1="412" x2={SCENE_W} y2="412" stroke="#6E5233" strokeWidth="1" opacity="0.5" />

      {/* fulcrum shadow + stand */}
      <ellipse cx={FULCRUM_X} cy="368" rx="120" ry="8" fill="#000000" opacity="0.12" />
      <path
        d="M398 356 L470 252 L542 356 Z"
        fill="#8A6A3A"
        stroke="#5B3A1E"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="384" y="352" width="172" height="16" rx="6" fill="#6E5233" />
      <circle cx={FULCRUM_X} cy="330" r="5" fill="#5B3A1E" opacity="0.5" />

      {/* the flat top — narrows from 40% of the length to a 4% point */}
      <rect
        x={FULCRUM_X - topHalf}
        y={TOP_Y}
        width={topHalf * 2}
        height="14"
        rx="7"
        fill="#F5C242"
        stroke="#C9930A"
        strokeWidth="1.5"
      />

      {/* pivot guide while aiming / testing */}
      {showPivotLine && !ghost && (
        <g>
          <line
            x1={FULCRUM_X}
            y1="104"
            x2={FULCRUM_X}
            y2={TOP_Y}
            stroke="#D97706"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <polygon points="470,88 461,104 479,104" fill="#D97706" />
          <text
            x={FULCRUM_X}
            y="80"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            letterSpacing="2"
            fill="#B45309"
            style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 5, strokeLinejoin: "round" }}
          >
            PIVOT
          </text>
        </g>
      )}

      {/* the object — live (tips and falls) or ghost (reveal) */}
      {ghost ? (
        <g transform={`translate(${left} ${objY})`}>
          <ObjectArt obj={obj} mirrored={mirrored} opacity={0.45} />
        </g>
      ) : (
        <g transform={`translate(0 ${tipDrop}) rotate(${tipAngle} ${rotCx} ${TOP_Y})`}>
          <g transform={`translate(${left} ${objY})`}>
            <ObjectArt obj={obj} mirrored={mirrored} />
          </g>
        </g>
      )}

      {/* reveal markers: true balance point + the gap to the player's pivot */}
      {ghost && (
        <g>
          {/* true balance point */}
          <line
            x1={balanceX}
            y1="112"
            x2={balanceX}
            y2={GROUND_Y - 2}
            stroke="#1E9E62"
            strokeWidth="2.5"
            strokeDasharray="7 5"
          />
          <circle cx={balanceX} cy="112" r="6" fill="#1E9E62" stroke="#FFFFFF" strokeWidth="2" />
          <text
            x={balanceX}
            y="100"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            letterSpacing="1.5"
            fill="#177A4C"
            style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 5, strokeLinejoin: "round" }}
          >
            TRUE BALANCE
          </text>
          {/* player's pivot, below the bar so it never crosses the object */}
          <line
            x1={FULCRUM_X}
            y1="256"
            x2={FULCRUM_X}
            y2={GROUND_Y - 2}
            stroke="#D97706"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <polygon points="470,62 461,78 479,78" fill="#D97706" />
          <text
            x={FULCRUM_X}
            y="54"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            letterSpacing="2"
            fill="#B45309"
            style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 5, strokeLinejoin: "round" }}
          >
            YOUR PIVOT
          </text>
          {/* gap bracket on the floor */}
          {gapPct >= 0.05 ? (
            <g>
              <line x1={gapLo} y1="398" x2={gapHi} y2="398" stroke="#FFFFFF" strokeWidth="2.5" />
              <line x1={gapLo} y1="392" x2={gapLo} y2="404" stroke="#FFFFFF" strokeWidth="2.5" />
              <line x1={gapHi} y1="392" x2={gapHi} y2="404" stroke="#FFFFFF" strokeWidth="2.5" />
              <text
                x={gapMid}
                y="386"
                textAnchor="middle"
                fontSize="14"
                fontWeight="800"
                fill="#FFFFFF"
                style={{ paintOrder: "stroke", stroke: "#6E5233", strokeWidth: 5, strokeLinejoin: "round" }}
              >
                {`${gapPct.toFixed(1)}% off · ${gapCm.toFixed(1)} cm`}
              </text>
            </g>
          ) : (
            <text
              x={FULCRUM_X}
              y="398"
              textAnchor="middle"
              fontSize="14"
              fontWeight="800"
              fill="#FFFFFF"
              style={{ paintOrder: "stroke", stroke: "#6E5233", strokeWidth: 5, strokeLinejoin: "round" }}
            >
              Dead on — 0.0% off
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

/* ---------- the game ---------- */
interface AnimState {
  t0: number;
  tipStarted: boolean;
  tipStart: number;
  tipDir: number;
  /** final lean (degrees) and drop (px) for this tip, from the geometry */
  tipAngleFinal: number;
  tipDropFinal: number;
  wobbling: boolean;
  wobbleStart: number;
  finished: boolean;
}

function TippingPointInner() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [dealt, setDealt] = useState<Dealt[]>([]);
  const [round, setRound] = useState(0);
  const [pivot, setPivot] = useState(0.5);
  const [topHalf, setTopHalf] = useState(TOP_HALF_START);
  const [tipAngle, setTipAngle] = useState(0);
  const [tipDrop, setTipDrop] = useState(0);
  const [rotCx, setRotCx] = useState(FULCRUM_X);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [copied, setCopied] = useState(false);
  const { play } = useGameSound();

  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const animRef = useRef<AnimState | null>(null);
  const dragRef = useRef<{ active: boolean; grabOffset: number }>({
    active: false,
    grabOffset: 0,
  });
  const sceneRef = useRef<HTMLDivElement>(null);

  const current = dealt[round];
  const total = results.reduce((a, r) => a + r.points, 0);
  const effBalance = current ? effectiveBalance(current) : 0.5;
  const balanceX = FULCRUM_X + (effBalance - pivot) * OBJ_SPAN;

  /* best score lives on the device */
  useEffect(() => {
    setBest(loadBest("tipping-point"));
  }, []);

  /* stop the animation loop and pending timers on unmount */
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const resetAim = useCallback(() => {
    setPivot(0.5);
    setTopHalf(TOP_HALF_START);
    setTipAngle(0);
    setTipDrop(0);
    setRotCx(FULCRUM_X);
    setVerdict(null);
  }, []);

  const startRun = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    play("click");
    setDealt(dealRun());
    setRound(0);
    setResults([]);
    setNewBest(false);
    setCopied(false);
    resetAim();
    setBest(loadBest("tipping-point"));
    setPhase("aim");
  }, [play, resetAim]);

  /* ---------- the verdict: narrow the top, tip or hold ---------- */
  const startTest = useCallback(() => {
    if (phase !== "aim" || !current) return;
    const offPct = Math.abs(effBalance - pivot) * 100;
    const score = scoreForOff(offPct);
    const balanced = offPct <= 2;
    const weight = ROUND_WEIGHTS[round];
    const v: Verdict = { offPct, score, balanced };
    setVerdict(v);
    setResults((rs) => [
      ...rs,
      {
        name: current.obj.name,
        offPct,
        score,
        weight,
        points: score * weight,
        balanced,
      },
    ]);
    setPhase("verdict");
    play("click");

    const balX = FULCRUM_X + (effBalance - pivot) * OBJ_SPAN;
    animRef.current = {
      t0: performance.now(),
      tipStarted: false,
      tipStart: 0,
      tipDir: 0,
      tipAngleFinal: 0,
      tipDropFinal: 0,
      wobbling: false,
      wobbleStart: 0,
      finished: false,
    };

    const finish = () => {
      const a = animRef.current;
      if (!a || a.finished) return;
      a.finished = true;
      timeoutRef.current = window.setTimeout(() => {
        setTopHalf(TOP_HALF_END);
        setTipAngle(0);
        setTipDrop(0);
        setPhase("reveal");
      }, 400);
    };

    const tick = (now: number) => {
      const a = animRef.current;
      if (!a) return;
      const elapsed = now - a.t0;

      if (!a.tipStarted && !a.wobbling) {
        // the top narrows from 40% of the length to a 4% point
        const p = Math.min(1, elapsed / NARROW_MS);
        const th = lerp(TOP_HALF_START, TOP_HALF_END, easeInOutCubic(p));
        setTopHalf(th);
        if (!balanced && Math.abs(balX - FULCRUM_X) > th) {
          // the top's edge passed under the balance point — it tips
          a.tipStarted = true;
          a.tipStart = now;
          a.tipDir = balX > FULCRUM_X ? 1 : -1;
          setRotCx(FULCRUM_X + a.tipDir * th);
          // the falling end must land on the floor: work out how far
          // the object leans (and drops) for its lowest corner to
          // touch it exactly — a fixed angle sank it through the floor
          const cornerX =
            objLeftX(pivot) +
            (a.tipDir > 0 ? OBJ_INSET + OBJ_SPAN : OBJ_INSET);
          const d = Math.abs(cornerX - (FULCRUM_X + a.tipDir * th));
          const sinMax = Math.sin((TIP_MAX_DEG * Math.PI) / 180);
          if (d * sinMax >= TIP_FALL) {
            a.tipAngleFinal = (Math.asin(TIP_FALL / d) * 180) / Math.PI;
            a.tipDropFinal = 0;
          } else {
            a.tipAngleFinal = TIP_MAX_DEG;
            a.tipDropFinal = TIP_FALL - d * sinMax;
          }
          play("whoosh");
        } else if (balanced && p >= 1) {
          a.wobbling = true;
          a.wobbleStart = now;
        }
      }

      if (a.tipStarted) {
        // rotate off the edge and drop to the floor, with one small bounce
        const tp = (now - a.tipStart) / TIP_MS;
        if (tp < 1) {
          const e = tp * tp;
          setTipAngle(e * a.tipAngleFinal * a.tipDir);
          setTipDrop(e * a.tipDropFinal);
        } else {
          const bp = (now - a.tipStart - TIP_MS) / BOUNCE_MS;
          if (bp < 1) {
            // the end hits the floor and rebounds a touch before settling
            const lift = Math.sin(bp * Math.PI);
            setTipAngle(a.tipAngleFinal * a.tipDir - lift * 2 * a.tipDir);
            setTipDrop(a.tipDropFinal - lift * 8);
          } else {
            setTipAngle(a.tipAngleFinal * a.tipDir);
            setTipDrop(a.tipDropFinal);
            play("bad");
            finish();
          }
        }
      } else if (a.wobbling) {
        // it holds — a gentle wobble, then it settles
        const wp = (now - a.wobbleStart) / WOBBLE_MS;
        if (wp < 1) {
          setTipAngle(Math.sin(wp * Math.PI * 3) * 2.5 * (1 - wp));
        } else {
          setTipAngle(0);
          play("good");
          finish();
        }
      }

      if (!a.finished) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [phase, current, effBalance, pivot, round, play]);

  const nextRound = useCallback(() => {
    play("click");
    if (round + 1 >= ROUNDS) {
      const finalTotal = results.reduce((a, r) => a + r.points, 0);
      const prevBest = loadBest("tipping-point");
      const nb = saveBestIfHigher("tipping-point", finalTotal);
      setBest(nb);
      if (finalTotal > prevBest && finalTotal > 0) {
        setNewBest(true);
        play("chime");
      }
      setPhase("finished");
      return;
    }
    setRound((r) => r + 1);
    resetAim();
    setPhase("aim");
  }, [round, results, play, resetAim]);

  const share = useCallback(async () => {
    // Spoiler-free grid, one square per round (200 pts max each).
    const grid = results.map((r) => scoreSquare(r.points, 200)).join("");
    const text =
      `Tipping Point — I scored ${total}/1,000\n${grid}\n` +
      `Play free at ${SITE_URL}/tipping-point`;
    const ok = await clipboardCopy(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }, [results, total]);

  /* ---------- drag / keyboard / slider ---------- */
  const pointerToPivot = useCallback((clientX: number): number => {
    const el = sceneRef.current;
    if (!el) return 0.5;
    const rect = el.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * SCENE_W;
    const left = vx - dragRef.current.grabOffset;
    return clamp((FULCRUM_X - OBJ_INSET - left) / OBJ_SPAN, PIVOT_MIN, PIVOT_MAX);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "aim") return;
    const el = sceneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * SCENE_W;
    dragRef.current = { active: true, grabOffset: vx - objLeftX(pivot) };
    el.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || phase !== "aim") return;
    setPivot(pointerToPivot(e.clientX));
  };

  const endDrag = () => {
    dragRef.current.active = false;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (phase === "aim") {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 0.02 : 0.005;
        setPivot((p) =>
          clamp(p + (e.key === "ArrowRight" ? step : -step), PIVOT_MIN, PIVOT_MAX)
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        startTest();
      }
    } else if ((e.key === "Enter" || e.key === " ") && phase === "reveal") {
      e.preventDefault();
      nextRound();
    }
  };

  const playing = phase === "aim" || phase === "verdict" || phase === "reveal";
  const pivotPct = Math.round(pivot * 100);
  /* Fun pass: the balance streak so far this run, and the run's grade. */
  const balRun = streakOf(results);
  const [grade, gradeLine] = runGrade(total);

  /* M22: polite live region — the reveal verdict and the run total. */
  const tipAnnounce =
    phase === "reveal" && verdict
      ? verdict.balanced
        ? `It held! ${verdict.score} points out of 100, times weight ${ROUND_WEIGHTS[round]} is ${verdict.score * ROUND_WEIGHTS[round]} points. Running total ${total} out of 1,000.`
        : `It tipped — you were ${verdict.offPct.toFixed(1)}% of the length off. ${verdict.score} points out of 100, times weight ${ROUND_WEIGHTS[round]} is ${verdict.score * ROUND_WEIGHTS[round]} points. Running total ${total} out of 1,000.`
      : phase === "finished"
        ? `Run complete — ${total} points out of 1,000. ${results.filter((r) => r.balanced).length} of ${ROUNDS} objects balanced${newBest ? ", a new best score" : ""}.`
        : "";

  return (
    <section
      className="font-game-ui relative w-full"
      style={{
        background:
          "linear-gradient(180deg, #22384E 0%, #2C4A66 55%, #35597A 100%)",
      }}
      aria-label="Tipping Point game"
    >
      {/* M22: polite live region — reveal verdicts and the run total. */}
      <p aria-live="polite" className="sr-only">
        {tipAnnounce}
      </p>
      <style>{`
        @keyframes tpFadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes tpPop { 0% { transform: scale(0.92); } 60% { transform: scale(1.04); } 100% { transform: scale(1); } }
        .tp-fade-in { animation: tpFadeIn 0.45s ease both; }
        .tp-pop { animation: tpPop 0.4s ease both; }
        input[type="range"].tp-slider { accent-color: #F5C242; }
      `}</style>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {/* ---------- HUD ---------- */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="game-glass inline-flex h-10 items-center gap-2 rounded-full px-4 text-[11px] font-bold tracking-[0.15em] text-white/85">
            ⚖️ TIPPING POINT
            {playing && (
              <span className="text-[#FFD98A]">
                · ROUND {round + 1} OF {ROUNDS}
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            {playing && (
              <span className="game-glass inline-flex h-10 items-center rounded-full px-4 text-[11px] font-bold tracking-[0.12em] text-white/85">
                SCORE <span className="ml-1.5 text-[#FFD98A]">{total}</span>
                <span className="ml-2 text-white/50">/ 1,000</span>
              </span>
            )}
            {playing && balRun.current >= 2 && (
              <span className="game-glass inline-flex h-10 items-center rounded-full px-4 text-[11px] font-bold tracking-[0.12em] text-white/85">
                🔥 <span className="ml-1.5 text-[#FFD98A]">{balRun.current} IN A ROW</span>
              </span>
            )}
            {playing && best > 0 && total > best && (
              <span className="inline-flex h-10 items-center rounded-full bg-[#F5C242] px-4 text-[11px] font-extrabold tracking-[0.12em] text-[#0B2233]">
                ★ AHEAD OF BEST
              </span>
            )}
            <span className="game-glass inline-flex h-10 items-center rounded-full px-4 text-[11px] font-bold tracking-[0.12em] text-white/85">
              BEST <span className="ml-1.5 text-[#FFD98A]">{best}</span>
            </span>
            <SoundButton clean />
          </div>
        </div>

        {/* round pips */}
        {playing && (
          <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
            {ROUND_WEIGHTS.map((w, i) => (
              <span
                key={i}
                className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                  i < round
                    ? "bg-[#F5C242] text-[#0B2233]"
                    : i === round
                      ? "bg-white text-[#0B2233] ring-2 ring-[#F5C242]"
                      : "bg-white/15 text-white/75"
                }`}
              >
                ×{w}
              </span>
            ))}
          </div>
        )}

        {/* ---------- ready screen ---------- */}
        {phase === "ready" && (
          <div className="tp-fade-in mx-auto max-w-2xl pt-4 text-center sm:pt-10">
            <h2 className="game-logo font-black text-white">Tipping Point</h2>
            <p className="mt-3 text-[13px] font-extrabold tracking-[0.3em] text-[#FFD98A]">
              FIND WHERE IT BALANCES
            </p>
            <p className="game-glass mx-auto mt-4 max-w-lg rounded-2xl px-5 py-3 text-[14px] font-semibold leading-relaxed text-white/90 sm:mt-6">
              Every object has one spot where it balances on a point. Slide it
              over the fulcrum, find that spot by feel, and hold your nerve
              while the top narrows beneath it.
            </p>

            {/* demo scene — the hammer, waiting to be balanced */}
            <div className="mx-auto mt-4 max-w-[300px] overflow-hidden rounded-3xl shadow-[0_16px_40px_rgba(0,0,0,0.35)] sm:mt-6 sm:max-w-xl">
              <BalanceScene
                obj={TIPPING_OBJECTS[0]}
                mirrored={false}
                pivot={0.5}
                topHalf={TOP_HALF_START}
                tipAngle={0}
                tipDrop={0}
                rotCx={FULCRUM_X}
                ghost={false}
                showPivotLine={false}
                balanceX={FULCRUM_X}
                gapPct={0}
                gapCm={0}
              />
            </div>

            {/* F-mobile: the three steps sit side by side on narrow
                screens with titles only (descriptions stay on sm+),
                so START A RUN fits above the fold. */}
            <div className="mx-auto mt-4 grid max-w-lg grid-cols-3 gap-2 text-left sm:mt-6">
              {[
                ["1. Slide", "Drag the object — or use the arrow keys — until the fulcrum sits under its balance point."],
                ["2. Test", "The top narrows to a point. Tip late and you were close; tip at once and you were far off."],
                ["3. Learn", "The ghost reveal shows the true balance point, so every round makes you better."],
              ].map(([t, b]) => (
                <div key={t} className="game-glass rounded-2xl px-3 py-3 sm:px-4">
                  <p className="text-[13px] font-extrabold text-[#FFD98A]">{t}</p>
                  <p className="mt-1 hidden text-[12.5px] font-semibold leading-relaxed text-white/85 sm:block">{b}</p>
                </div>
              ))}
            </div>

            <div className="mx-auto mt-5 w-full max-w-md sm:mt-7">
              <PixelCta onClick={startRun} className="w-full" clean>
                START A RUN
              </PixelCta>
            </div>
            <p className="mt-4 text-[11px] font-bold tracking-[0.2em] text-white/75 sm:mt-5">
              5 ROUNDS · NO TIMER · UNLIMITED RUNS · FREE
            </p>
          </div>
        )}

        {/* ---------- play area ---------- */}
        {playing && current && (
          <div className="pt-5">
            {/* object card */}
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 text-center">
              <h2 className="text-[22px] font-black leading-tight text-white sm:text-[26px]">
                {current.obj.name}
              </h2>
              <span className="game-glass rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.15em] text-white/75">
                {current.obj.category.toUpperCase()}
              </span>
              <span className="game-glass rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.15em] text-white/75">
                {current.obj.lengthCm} CM LONG
              </span>
            </div>
            <p className="mt-2 text-center text-[13px] font-semibold text-white/70">
              {phase === "aim" &&
                "Slide the object until the fulcrum is under its balance point — then test it."}
              {phase === "verdict" && "The top is narrowing… hold your nerve."}
              {phase === "reveal" && verdict && verdictLabel(verdict)}
            </p>

            {/* the scene — draggable, keyboard accessible */}
            <div
              ref={sceneRef}
              role="slider"
              tabIndex={phase === "aim" ? 0 : -1}
              aria-label={`Slide the ${current.obj.name} to its balance point`}
              aria-valuemin={2}
              aria-valuemax={98}
              aria-valuenow={pivotPct}
              aria-valuetext={`Pivot at ${pivotPct}% of the object's length`}
              aria-orientation="horizontal"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={onKeyDown}
              className={`mx-auto mt-4 max-w-3xl overflow-hidden rounded-3xl shadow-[0_16px_40px_rgba(0,0,0,0.35)] outline-none focus-visible:ring-4 focus-visible:ring-[#F5C242] ${
                phase === "aim" ? "cursor-grab active:cursor-grabbing" : ""
              }`}
              style={{ touchAction: phase === "aim" ? "pan-y" : "auto" }}
            >
              <BalanceScene
                key={`${current.obj.id}-${round}`}
                obj={current.obj}
                mirrored={current.mirrored}
                pivot={pivot}
                topHalf={topHalf}
                tipAngle={tipAngle}
                tipDrop={tipDrop}
                rotCx={rotCx}
                ghost={phase === "reveal"}
                showPivotLine={phase === "aim" || phase === "verdict"}
                balanceX={balanceX}
                gapPct={verdict ? verdict.offPct : 0}
                gapCm={verdict ? (verdict.offPct / 100) * current.obj.lengthCm : 0}
              />
            </div>

            {/* ---------- aim controls ---------- */}
            {phase === "aim" && (
              <div className="tp-fade-in mx-auto mt-4 max-w-3xl">
                <div className="game-glass flex flex-col items-center gap-3 rounded-3xl px-5 py-4 sm:flex-row">
                  <span className="hidden text-[11px] font-bold tracking-[0.15em] text-white/75 sm:block">
                    ◀ LEFT
                  </span>
                  <input
                    type="range"
                    min={PIVOT_MIN * 100}
                    max={PIVOT_MAX * 100}
                    value={pivotPct}
                    onChange={(e) => setPivot(Number(e.target.value) / 100)}
                    className="tp-slider w-full flex-1"
                    aria-label="Pivot position along the object"
                  />
                  <span className="hidden text-[11px] font-bold tracking-[0.15em] text-white/75 sm:block">
                    RIGHT ▶
                  </span>
                  <span className="whitespace-nowrap rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-extrabold text-[#FFD98A]">
                    PIVOT {pivotPct}%
                  </span>
                </div>
                <p className="mt-2 text-center text-[11px] font-semibold tracking-wide text-white/75">
                  Drag the object, use the slider, or press ← → (Shift for bigger steps)
                </p>
                <div className="mx-auto mt-4 max-w-md">
                  <PixelCta onClick={startTest} className="w-full" clean>
                    TEST BALANCE
                  </PixelCta>
                </div>
              </div>
            )}

            {/* ---------- verdict status ---------- */}
            {phase === "verdict" && (
              <div className="mx-auto mt-4 max-w-md text-center">
                <p className="game-glass inline-block rounded-full px-5 py-2.5 text-[13px] font-bold text-white/85">
                  The fulcrum top is narrowing to a point…
                </p>
              </div>
            )}

            {/* ---------- reveal panel ---------- */}
            {phase === "reveal" && verdict && (
              <div className="tp-fade-in mx-auto mt-4 max-w-3xl">
                <div className="game-glass rounded-3xl px-5 py-5 sm:px-7">
                  <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-center">
                    <div className="tp-pop">
                      <p
                        className={`text-[44px] font-black leading-none ${
                          verdict.balanced ? "text-[#7BE3A8]" : "text-[#FFD98A]"
                        }`}
                      >
                        {verdict.score}
                      </p>
                      <p className="mt-1 text-[11px] font-bold tracking-[0.2em] text-white/75">
                        POINTS / 100
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-[15px] font-extrabold text-white">
                        {verdict.balanced
                          ? "It held! The balance point was on the point."
                          : `It tipped — you were ${verdict.offPct.toFixed(1)}% of the length off.`}
                      </p>
                      <p className="mt-1 text-[13px] font-semibold text-white/75">
                        Round weight ×{ROUND_WEIGHTS[round]} →{" "}
                        <strong className="text-[#FFD98A]">
                          {verdict.score * ROUND_WEIGHTS[round]} points
                        </strong>{" "}
                        · Running total {total} / 1,000
                      </p>
                      {!verdict.balanced && verdict.offPct <= 5 && (
                        <p className="mt-2 inline-block rounded-full bg-[#F5C242]/20 px-3 py-1 text-[12px] font-extrabold text-[#FFD98A]">
                          SO CLOSE — just {verdict.offPct.toFixed(1)}% off the point
                        </p>
                      )}
                      <div
                        className="mt-3 h-2 max-w-md overflow-hidden rounded-full bg-white/10"
                        role="img"
                        aria-label={`Run total ${total} out of 1,000`}
                      >
                        <div
                          className="h-full rounded-full bg-[#F5C242]"
                          style={{ width: `${Math.min(100, total / 10)}%` }}
                        />
                      </div>
                      <p className="mt-2 max-w-md text-[13px] font-semibold leading-relaxed text-white/70">
                        {current.obj.why}
                      </p>
                    </div>
                  </div>
                  <div className="mx-auto mt-5 max-w-md">
                    <PixelCta onClick={nextRound} className="w-full" clean>
                      {round + 1 >= ROUNDS ? "SEE RESULTS" : "NEXT OBJECT"}
                    </PixelCta>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------- finished: the run summary ---------- */}
        {phase === "finished" && (
          <div className="tp-fade-in mx-auto max-w-xl pt-8">
            <div className="game-glass rounded-3xl px-5 py-6 sm:px-7">
              <div className="text-center">
                <p className="text-[12px] font-extrabold tracking-[0.25em] text-white/75">
                  RUN COMPLETE
                </p>
                <p className="tp-pop mt-2 text-[56px] font-black leading-none text-[#FFD98A]">
                  {total}
                  <span className="text-[24px] text-white/50"> / 1,000</span>
                </p>
                {newBest ? (
                  <p className="mt-3 inline-block rounded-full bg-[#F5C242] px-4 py-1.5 text-[12px] font-extrabold tracking-[0.12em] text-[#0B2233]">
                    ★ NEW BEST SCORE
                  </p>
                ) : (
                  <p className="mt-3 text-[13px] font-bold text-white/70">
                    Best score: {best} / 1,000
                  </p>
                )}
                <p className="mt-2 text-[13px] font-bold text-white/70">
                  {results.filter((r) => r.balanced).length} of {ROUNDS}{" "}
                  objects balanced
                </p>
                <p className="mt-3 text-[15px] font-extrabold text-white">
                  Grade {grade} — {gradeLine}
                </p>
                <p className="mt-1 text-[13px] font-bold text-white/70">
                  Best balance streak this run: {balRun.best}{" "}
                  {balRun.best === 1 ? "round" : "rounds"}
                </p>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] font-semibold ${
                      i % 2 === 0 ? "bg-white/5" : "bg-transparent"
                    }`}
                  >
                    <span className="text-white/90">
                      {r.balanced ? "✅ " : "〰️ "}
                      {r.name}
                      <span className="ml-2 text-[11px] font-bold text-white/75">
                        {r.offPct.toFixed(1)}% off
                      </span>
                    </span>
                    <span className="whitespace-nowrap text-white/85">
                      {r.score} × {r.weight} ={" "}
                      <strong className="text-[#FFD98A]">{r.points}</strong>
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <PixelCta onClick={startRun} className="!min-h-[48px] !text-[12px]" clean>
                  PLAY AGAIN
                </PixelCta>
                <NavyButton className="justify-center" onClick={share} clean>
                  {copied ? "COPIED ✓" : "SHARE SCORE"}
                </NavyButton>
              </div>
            </div>
            <p className="mt-4 text-center text-[11px] font-bold tracking-[0.2em] text-white/75">
              A NEW SET OF OBJECTS EVERY RUN · YOUR BEST STAYS ON THIS DEVICE
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export function TippingPointGame() {
  return (
    <SoundProvider>
      <TippingPointInner />
    </SoundProvider>
  );
}
