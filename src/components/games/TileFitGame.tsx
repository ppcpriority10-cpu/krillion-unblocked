"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";
import { readJSON, writeJSON } from "@/lib/storage";
import { ShareBox } from "@/components/game/ShareBox";
import { tileFitShare } from "@/lib/share";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";

/* ============================================================
   Tile Fit — drag-and-drop block placement on a 9×9 board.
   Fill a row, a column or a 3×3 box to clear it. Every 10th
   placement deals a big grey block. The run ends when no tray
   piece fits anywhere. Warm sunset/jewel palette, clean
   modern hub style (Nunito, glass panels, rounded tiles).
   ============================================================ */

const SIZE = 9;
const GAP = 3; // px between board cells
const LIFT = 96; // px the dragged piece hovers above the pointer
const BEST_KEY = "krillion-tile-fit-best";
const BIG_EVERY = 10;

type Board = (string | null)[]; // 81 cells, row-major; null = empty
type Phase = "ready" | "playing" | "over";

interface Shape {
  name: string;
  cells: [number, number][]; // [row, col] offsets from the shape's top-left
  w: number;
  h: number;
}

interface Piece {
  shape: Shape;
  color: string;
  big?: boolean;
}

/** Build a shape from rows of "#" (filled) and "." (empty). */
function shapeFromRows(name: string, rows: string[]): Shape {
  const cells: [number, number][] = [];
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === "#") cells.push([r, c]);
    });
  });
  return { name, cells, w: Math.max(...rows.map((r) => r.length)), h: rows.length };
}

const SHAPES: Shape[] = [
  shapeFromRows("dot", ["#"]),
  shapeFromRows("bar-2-h", ["##"]),
  shapeFromRows("bar-2-v", ["#", "#"]),
  shapeFromRows("bar-3-h", ["###"]),
  shapeFromRows("bar-3-v", ["#", "#", "#"]),
  shapeFromRows("bar-4-h", ["####"]),
  shapeFromRows("bar-4-v", ["#", "#", "#", "#"]),
  shapeFromRows("bar-5-h", ["#####"]),
  shapeFromRows("bar-5-v", ["#", "#", "#", "#", "#"]),
  shapeFromRows("square-2", ["##", "##"]),
  shapeFromRows("corner", ["#.", "##"]),
  shapeFromRows("corner-flip", [".#", "##"]),
  shapeFromRows("ell", ["#..", "#..", "###"]),
  shapeFromRows("tee", ["###", ".#."]),
  shapeFromRows("zig", ["##.", ".##"]),
  shapeFromRows("rect-2x3", ["###", "###"]),
];

/** The big piece: a 4×4 block missing its top-left corner cell (15 tiles).
 *  Our own shape — not the competitor's inner-notch block. */
const BIG_SHAPE = shapeFromRows("grand-corner", [".###", "####", "####", "####"]);
const BIG_COLOR = "#64748B"; // slate grey — a functional marker, not a jewel

/** Warm sunset / jewel palette. One solid shade per piece. */
const PALETTE = [
  "#FF6B5E", // coral
  "#FFB020", // amber
  "#F4407A", // rose
  "#8B5CF6", // violet
  "#14B8A6", // teal
  "#F97316", // tangerine
  "#D946EF", // magenta
  "#EAB308", // gold
];

function randomPiece(): Piece {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  return { shape, color };
}

function bigPiece(): Piece {
  return { shape: BIG_SHAPE, color: BIG_COLOR, big: true };
}

function emptyBoard(): Board {
  return Array<null>(SIZE * SIZE).fill(null);
}

const at = (r: number, c: number) => r * SIZE + c;

/* ---------------- pure board logic (verified in /tmp) ---------------- */

/** True when the shape can sit at (row, col) without overlap or overflow. */
function canPlace(board: Board, shape: Shape, row: number, col: number): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
    if (board[at(r, c)] !== null) return false;
  }
  return true;
}

/** True when the shape fits ANYWHERE on the board. Decides game over. */
function fitsAnywhere(board: Board, shape: Shape): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (canPlace(board, shape, r, c)) return true;
    }
  }
  return false;
}

/** Every full row, column and 3×3 box. `lines` counts each one (each +100). */
function findClears(board: Board): { cells: Set<number>; lines: number } {
  const cells = new Set<number>();
  let lines = 0;
  for (let r = 0; r < SIZE; r++) {
    let full = true;
    for (let c = 0; c < SIZE; c++) {
      if (board[at(r, c)] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      lines++;
      for (let c = 0; c < SIZE; c++) cells.add(at(r, c));
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let full = true;
    for (let r = 0; r < SIZE; r++) {
      if (board[at(r, c)] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      lines++;
      for (let r = 0; r < SIZE; r++) cells.add(at(r, c));
    }
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      let full = true;
      outer: for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          if (board[at(br * 3 + dr, bc * 3 + dc)] === null) {
            full = false;
            break outer;
          }
        }
      }
      if (full) {
        lines++;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) cells.add(at(br * 3 + dr, bc * 3 + dc));
        }
      }
    }
  }
  return { cells, lines };
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* ---------------- piece rendering ---------------- */

function PieceView({
  piece,
  cell,
  gap = GAP,
  shadow = false,
}: {
  piece: Piece;
  cell: number;
  gap?: number;
  shadow?: boolean;
}) {
  const { shape, color } = piece;
  return (
    <div
      aria-hidden="true"
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${shape.w}, ${cell}px)`,
        gridTemplateRows: `repeat(${shape.h}, ${cell}px)`,
        gap: `${gap}px`,
        filter: shadow ? "drop-shadow(0 10px 14px rgba(60,30,10,0.35))" : undefined,
      }}
    >
      {Array.from({ length: shape.w * shape.h }).map((_, i) => {
        const r = Math.floor(i / shape.w);
        const c = i % shape.w;
        const filled = shape.cells.some(([dr, dc]) => dr === r && dc === c);
        return filled ? (
          <span
            key={i}
            style={{
              display: "block",
              background: `linear-gradient(180deg, ${color} 0%, ${color} 70%, rgba(0,0,0,0.12) 100%)`,
              borderRadius: Math.max(3, cell * 0.22),
              boxShadow: "inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.12)",
            }}
          />
        ) : (
          <span key={i} />
        );
      })}
    </div>
  );
}

/* ---------------- drag state ---------------- */

interface DragState {
  index: number;
  piece: Piece;
  pointerId: number;
  x: number; // pointer client coords
  y: number;
  fx: number; // grab point as a fraction of the piece's width/height
  fy: number;
  pieceW: number; // floating piece size in px (board scale)
  pieceH: number;
}

function TileFitInner() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [board, setBoard] = useState<Board>(emptyBoard);
  // Tray starts empty: dealing random pieces here would differ between the
  // server render and the client render (hydration mismatch). startGame()
  // deals the first 3 pieces when Play is pressed.
  const [tray, setTray] = useState<Piece[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [sinceBig, setSinceBig] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [best, setBest] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [flash, setFlash] = useState<{ cells: number[]; key: number } | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number } | null>(null);
  const [metrics, setMetrics] = useState({ cell: 40, pitch: 43 });
  /* H15 keyboard placement: the tray piece picked up with Enter, plus
     the board cell its top-left corner sits on (row/col 0–8). */
  const [kb, setKb] = useState<{ piece: number; row: number; col: number } | null>(null);
  const [kbMsg, setKbMsg] = useState("");

  const boardRef = useRef<HTMLDivElement | null>(null);
  const boardRectRef = useRef<DOMRect | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const startRef = useRef(0);
  /* H11: pause — the elapsed clock is banked on pause and resumes
     from the banked total, so hidden-tab time never counts. */
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const bankedRef = useRef(0);
  const bannerTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const { play } = useGameSound();

  /* best score + board metrics */
  useEffect(() => {
    setBest(readJSON<number>(BEST_KEY, 0));
    const el = boardRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      const cell = (w - GAP * (SIZE - 1)) / SIZE;
      setMetrics({ cell, pitch: cell + GAP });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* elapsed-time ticker while playing — frozen while paused (H11) */
  useEffect(() => {
    if (phase !== "playing" || paused) return;
    const t = window.setInterval(() => {
      setElapsed(
        Math.floor((bankedRef.current + (Date.now() - startRef.current)) / 1000)
      );
    }, 500);
    return () => window.clearInterval(t);
  }, [phase, paused]);

  const pauseGame = useCallback(() => {
    if (phase !== "playing" || pausedRef.current) return;
    bankedRef.current =
      bankedRef.current + (Date.now() - startRef.current);
    setElapsed(Math.floor(bankedRef.current / 1000));
    /* a drag in progress can't survive a hidden tab — drop it */
    dragRef.current = null;
    setDrag(null);
    pausedRef.current = true;
    setPaused(true);
  }, [phase]);

  const resumeGame = useCallback(() => {
    startRef.current = Date.now();
    pausedRef.current = false;
    setPaused(false);
  }, []);

  useVisibilityPause(phase === "playing", pauseGame);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const startGame = () => {
    setBoard(emptyBoard());
    setTray([randomPiece(), randomPiece(), randomPiece()]);
    setScore(0);
    setCombo(0);
    setSinceBig(0);
    setElapsed(0);
    setIsNewBest(false);
    setBanner(null);
    setFlash(null);
    bankedRef.current = 0;
    pausedRef.current = false;
    setPaused(false);
    startRef.current = Date.now();
    setPhase("playing");
  };

  /** Place tray piece `trayIndex` at board cell (row, col). */
  const placePiece = (trayIndex: number, row: number, col: number) => {
    if (pausedRef.current) return;
    const piece = tray[trayIndex];
    if (!piece) return;
    const next = [...board];
    for (const [dr, dc] of piece.shape.cells) {
      next[at(row + dr, col + dc)] = piece.color;
    }

    const clears = findClears(next);
    let gained = piece.shape.cells.length * 10;
    let nextCombo = 0;
    if (clears.lines > 0) {
      /* Fun pass: the combo now PAYS — before, the ×N in the HUD was
         decoration; each line is worth 100 × the combo, so clearing on
         consecutive placements is the way to a big score. */
      nextCombo = combo + 1;
      const linePts = clears.lines * 100 * nextCombo;
      gained += linePts;
      for (const i of clears.cells) next[i] = null;
      const flashCells = [...clears.cells];
      setFlash({ cells: flashCells, key: Date.now() });
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFlash(null), 450);
      const clearWord =
        clears.lines === 2 ? "Double clear!" : clears.lines >= 3 ? "Triple clear!" : "Cleared!";
      setBanner({
        text: `${clearWord} +${linePts}${nextCombo >= 2 ? ` · Combo ×${nextCombo}` : ""}`,
        key: Date.now(),
      });
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1400);
      play(clears.lines >= 2 || nextCombo >= 3 ? "chime" : "good");
    } else {
      play("click");
    }

    const nextScore = score + gained;
    setScore(nextScore);
    setCombo(nextCombo);
    setBoard(next);

    /* refill the used slot — a big piece every 10th placement */
    const nextSinceBig = sinceBig + 1;
    const bigDue = nextSinceBig >= BIG_EVERY;
    const refill = bigDue ? bigPiece() : randomPiece();
    const nextTray = tray.map((p, i) => (i === trayIndex ? refill : p));
    setTray(nextTray);
    setSinceBig(bigDue ? 0 : nextSinceBig);
    /* Fun pass: the big block's arrival gets its own moment (when it
       doesn't coincide with a clear, which already has the banner). */
    if (bigDue && clears.lines === 0) {
      setBanner({ text: "Big block incoming!", key: Date.now() });
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1400);
      play("shuffle");
    }

    /* game over only when NO tray piece fits anywhere */
    const anyFits = nextTray.some((p) => fitsAnywhere(next, p.shape));
    if (!anyFits) {
      const finalTime = Math.floor(
        (paused
          ? bankedRef.current
          : bankedRef.current + (Date.now() - startRef.current)) / 1000
      );
      setElapsed(finalTime);
      if (nextScore > best) {
        writeJSON(BEST_KEY, nextScore);
        setBest(nextScore);
        setIsNewBest(nextScore > 0);
      }
      play("bad");
      setPhase("over");
    }
  };

  /* ---------------- pointer drag ---------------- */

  /** Board cell under the floating piece's top-left corner. */
  const anchorFrom = (d: DragState, clientX: number, clientY: number) => {
    const rect = boardRectRef.current;
    const pitch = metrics.pitch;
    if (!rect) return { row: -99, col: -99 };
    const top = clientY - d.fy * d.pieceH - LIFT;
    const left = clientX - d.fx * d.pieceW;
    return {
      row: Math.round((top - rect.top) / pitch),
      col: Math.round((left - rect.left) / pitch),
    };
  };

  const onPieceDown = (e: React.PointerEvent<HTMLDivElement>, i: number) => {
    if (phase !== "playing") return;
    const piece = tray[i];
    if (!piece || !boardRef.current) return;
    e.preventDefault();
    boardRectRef.current = boardRef.current.getBoundingClientRect();
    const el = e.currentTarget.getBoundingClientRect();
    const fx = el.width > 0 ? (e.clientX - el.left) / el.width : 0.5;
    const fy = el.height > 0 ? (e.clientY - el.top) / el.height : 0.5;
    const { cell } = metrics;
    const pieceW = piece.shape.w * cell + (piece.shape.w - 1) * GAP;
    const pieceH = piece.shape.h * cell + (piece.shape.h - 1) * GAP;
    const d: DragState = {
      index: i,
      piece,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      fx,
      fy,
      pieceW,
      pieceH,
    };
    dragRef.current = d;
    setDrag(d);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture unsupported — move/up still fire on the element
    }
  };

  const onPieceMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const next = { ...d, x: e.clientX, y: e.clientY };
    dragRef.current = next;
    setDrag(next);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    if (!commit) return;
    const { row, col } = anchorFrom(d, e.clientX, e.clientY);
    if (canPlace(board, d.piece.shape, row, col)) {
      placePiece(d.index, row, col);
    } else {
      // L20: the piece still snaps back with no penalty — but now the
      // player is told why, reusing the existing clear banner.
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      setBanner({ text: "Doesn't fit there — try another spot", key: Date.now() });
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1400);
    }
  };

  /* H15 keyboard placement: arrows move the picked-up piece, Enter
     drops it, Escape puts it back in the tray. The window listener is
     only live while a piece is picked up, so arrows still scroll the
     page at every other moment. */
  useEffect(() => {
    if (!kb || phase !== "playing" || paused) return;
    const piece = tray[kb.piece];
    if (!piece) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setKb((prev) =>
          prev
            ? {
                ...prev,
                row: Math.max(0, Math.min(SIZE - 1, prev.row + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0))),
                col: Math.max(0, Math.min(SIZE - 1, prev.col + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0))),
              }
            : prev
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (canPlace(board, piece.shape, kb.row, kb.col)) {
          placePiece(kb.piece, kb.row, kb.col);
          setKb(null);
          setKbMsg("");
        } else {
          setKbMsg("Doesn't fit there — try another spot.");
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setKb(null);
        setKbMsg("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kb, phase, tray, board, paused]);

  /* drag highlight: anchor cell + validity, recomputed every render */
  const dragAnchor = drag ? anchorFrom(drag, drag.x, drag.y) : null;
  const dragValid =
    drag && dragAnchor
      ? canPlace(board, drag.piece.shape, dragAnchor.row, dragAnchor.col)
      : false;
  const dragCells =
    drag && dragAnchor
      ? drag.piece.shape.cells
          .map(([dr, dc]) => ({ r: dragAnchor.row + dr, c: dragAnchor.col + dc }))
          .filter(({ r, c }) => r >= 0 && r < SIZE && c >= 0 && c < SIZE)
      : [];

  /* keyboard cursor: the cells the picked-up piece would cover, and
     whether it fits there (same green/red treatment as the drag). */
  const kbPiece = kb ? tray[kb.piece] : undefined;
  const kbValid = kb && kbPiece ? canPlace(board, kbPiece.shape, kb.row, kb.col) : false;
  const kbCells =
    kb && kbPiece
      ? kbPiece.shape.cells
          .map(([dr, dc]) => ({ r: kb.row + dr, c: kb.col + dc }))
          .filter(({ r, c }) => r >= 0 && r < SIZE && c >= 0 && c < SIZE)
      : [];
  const kbStatus = kb
    ? kbMsg ||
      `Piece ${kb.piece + 1} picked up — row ${kb.row + 1}, column ${kb.col + 1}. ${
        kbValid ? "It fits here." : "It doesn't fit here."
      } Arrow keys move it, Enter places it, Escape puts it back.`
    : kbMsg;

  const bigInTray = tray.some((p) => p.big);
  const bigCountdown = BIG_EVERY - sinceBig;

  /* Fun pass: the death spiral made visible — tray pieces that fit
     nowhere are the real danger, and before this the player only
     found out at game over. */
  const strandedCount =
    phase === "playing"
      ? tray.filter((p) => p && !fitsAnywhere(board, p.shape)).length
      : 0;

  return (
    <section
      className="relative font-game-ui w-full bg-[#FAF6EE]"
      style={{ minHeight: "max(620px, calc(100vh - 76px))" }}
      aria-label="Tile Fit block puzzle game"
    >
      <style>{`
        @keyframes tf-pop { 0% { transform: scale(1); opacity: 0.95; } 100% { transform: scale(1.4); opacity: 0; } }
        @keyframes tf-banner { 0% { transform: translate(-50%, 10px) scale(0.9); opacity: 0; } 12% { transform: translate(-50%, 0) scale(1); opacity: 1; } 78% { opacity: 1; } 100% { transform: translate(-50%, -8px) scale(1); opacity: 0; } }
        @keyframes tf-in { 0% { transform: scale(0.94); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        .tf-pop { animation: tf-pop 0.45s ease-out forwards; }
        .tf-banner { animation: tf-banner 1.4s ease-out forwards; }
        .tf-in { animation: tf-in 0.25s ease-out both; }
      `}</style>

      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-6 sm:py-8">
        {/* H15: keyboard status, announced to screen readers */}
        <p aria-live="polite" className="sr-only">
          {kbStatus}
        </p>
        <h2 className="text-[32px] font-black tracking-tight text-[#2B1D12]">Tile Fit</h2>
        <p className="mt-1 text-center text-[15px] font-semibold text-[#6E6759]">
          Drag the pieces onto the board. Fill a row, a column or a 3×3 box to clear it.
        </p>

        {/* HUD */}
        <div className="mt-4 flex w-full max-w-[440px] items-stretch gap-2.5">
          <div className="flex-1 rounded-2xl border border-[#E7DFCB] bg-white px-3 py-2 text-center shadow-sm">
            <span className="block text-[20px] font-black tabular-nums text-[#E4572E]">{score}</span>
            <span className="block text-[10px] font-extrabold tracking-[0.18em] text-[#6E6759]">SCORE</span>
          </div>
          <div className="flex-1 rounded-2xl border border-[#E7DFCB] bg-white px-3 py-2 text-center shadow-sm">
            <span className="block text-[20px] font-black tabular-nums text-[#8B5CF6]">
              ×{combo}
            </span>
            <span className="block text-[10px] font-extrabold tracking-[0.18em] text-[#6E6759]">COMBO</span>
          </div>
          <div className="flex-1 rounded-2xl border border-[#E7DFCB] bg-white px-3 py-2 text-center shadow-sm">
            <span className="block text-[20px] font-black tabular-nums text-[#2B1D12]">
              {formatTime(elapsed)}
            </span>
            <span className="block text-[10px] font-extrabold tracking-[0.18em] text-[#6E6759]">TIME</span>
          </div>
          {/* H14: mute — this game plays sounds but had no mute control. */}
          <SoundButton clean />
        </div>

        {/* board card */}
        <div className="relative mt-3 w-full max-w-[440px] rounded-[24px] border border-[#E7DFCB] bg-white p-2.5 shadow-[0_12px_32px_-16px_rgba(60,30,10,0.35)] sm:p-3">
          <div className="relative">
            <div
              ref={boardRef}
              className="grid w-full touch-none select-none"
              style={{
                gridTemplateColumns: `repeat(${SIZE}, 1fr)`,
                gap: `${GAP}px`,
              }}
              role="grid"
              aria-label="9 by 9 board"
            >
              {board.map((color, i) => (
                <div
                  key={i}
                  className="aspect-square rounded-[6px]"
                  style={{
                    background: color
                      ? `linear-gradient(180deg, ${color} 0%, ${color} 70%, rgba(0,0,0,0.12) 100%)`
                      : "#F1EBDD",
                    boxShadow: color
                      ? "inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.12)"
                      : "inset 0 1px 2px rgba(60,30,10,0.08)",
                  }}
                />
              ))}
            </div>

            {/* thick dividers every 3 cells */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {[1, 2].map((n) => (
                <span
                  key={`v${n}`}
                  className="absolute top-0 h-full w-[3px] rounded-full bg-[#D8CDB4]"
                  style={{ left: `calc(${(n * 100) / 3}% - 1.5px)` }}
                />
              ))}
              {[1, 2].map((n) => (
                <span
                  key={`h${n}`}
                  className="absolute left-0 w-full h-[3px] rounded-full bg-[#D8CDB4]"
                  style={{ top: `calc(${(n * 100) / 3}% - 1.5px)` }}
                />
              ))}
            </div>

            {/* clear flash */}
            {flash && (
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                {flash.cells.map((i) => {
                  const r = Math.floor(i / SIZE);
                  const c = i % SIZE;
                  return (
                    <span
                      key={`${flash.key}-${i}`}
                      className="tf-pop absolute rounded-[6px] bg-white"
                      style={{
                        left: c * metrics.pitch,
                        top: r * metrics.pitch,
                        width: metrics.cell,
                        height: metrics.cell,
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* drag landing highlight */}
            {drag && dragCells.length > 0 && (
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                {dragCells.map(({ r, c }) => (
                  <span
                    key={`${r}-${c}`}
                    className="absolute rounded-[6px] border-2"
                    style={{
                      left: c * metrics.pitch,
                      top: r * metrics.pitch,
                      width: metrics.cell,
                      height: metrics.cell,
                      background: dragValid ? "rgba(34,197,94,0.35)" : "rgba(244,63,94,0.35)",
                      borderColor: dragValid ? "#22C55E" : "#F43F5E",
                    }}
                  />
                ))}
              </div>
            )}

            {/* keyboard cursor highlight (same green/red as the drag) */}
            {kb && kbCells.length > 0 && (
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                {kbCells.map(({ r, c }) => (
                  <span
                    key={`kb-${r}-${c}`}
                    className="absolute rounded-[6px] border-2"
                    style={{
                      left: c * metrics.pitch,
                      top: r * metrics.pitch,
                      width: metrics.cell,
                      height: metrics.cell,
                      background: kbValid ? "rgba(34,197,94,0.35)" : "rgba(244,63,94,0.35)",
                      borderColor: kbValid ? "#22C55E" : "#F43F5E",
                    }}
                  />
                ))}
              </div>
            )}

            {/* clear banner */}
            {banner && (
              <div
                key={banner.key}
                className="tf-banner pointer-events-none absolute left-1/2 top-4 z-20 whitespace-nowrap rounded-full bg-[#2B1D12] px-5 py-2 text-[15px] font-extrabold text-white shadow-lg"
                role="status"
              >
                {banner.text}
              </div>
            )}

            {/* ready overlay */}
            {phase === "ready" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 rounded-[14px] bg-[#FAF6EE]/95 p-6 text-center backdrop-blur-[2px]">
                <div className="flex items-end gap-2" aria-hidden="true">
                  <PieceView piece={{ shape: SHAPES[9], color: "#FF6B5E" }} cell={16} />
                  <PieceView piece={{ shape: SHAPES[13], color: "#8B5CF6" }} cell={16} />
                  <PieceView piece={{ shape: SHAPES[3], color: "#FFB020" }} cell={16} />
                </div>
                <p className="max-w-[300px] text-[15px] font-semibold leading-relaxed text-[#2B1D12]">
                  Drag each piece onto the board. Fill a whole row, column or 3×3 box and it
                  clears for +100. The run ends when nothing fits.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    startGame();
                  }}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-gradient-to-b from-[#FF7A4D] to-[#E4572E] px-10 text-[16px] font-extrabold tracking-wide text-white shadow-[0_10px_24px_rgba(228,87,46,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  ▶ Play
                </button>
                {best > 0 && (
                  <p className="text-sm font-bold text-[#6E6759]">Best score: {best}</p>
                )}
              </div>
            )}

            {/* game over overlay */}
            {phase === "over" && (
              <div className="tf-in absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-[14px] bg-[#2B1D12]/92 p-6 text-center backdrop-blur-[2px]">
                <p className="text-[22px] font-black text-white">
                  {isNewBest ? "🏆 New best score!" : "No more moves"}
                </p>
                <p className="text-[52px] font-black leading-none tabular-nums text-white">{score}</p>
                <p className="text-sm font-bold text-white/70">
                  Best {best} · Time {formatTime(elapsed)}
                </p>
                <div className="mt-1 w-full max-w-[340px] text-left">
                  <ShareBox text={tileFitShare(score, best, elapsed, isNewBest)} label="Share your score" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    startGame();
                  }}
                  className="mt-2 inline-flex min-h-[52px] items-center justify-center rounded-full bg-gradient-to-b from-[#FF7A4D] to-[#E4572E] px-10 text-[16px] font-extrabold tracking-wide text-white shadow-[0_10px_24px_rgba(228,87,46,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  Play again
                </button>
              </div>
            )}
          </div>
        </div>

        {/* big-piece progress */}
        <div className="mt-4 w-full max-w-[440px]">
          <div className="flex items-baseline justify-between">
            <p className="text-[12px] font-extrabold tracking-[0.08em] text-[#6E6759]">
              {bigInTray
                ? "The big grey block is in your tray — find it a home"
                : `Big piece in ${bigCountdown}`}
            </p>
            <p className="text-[12px] font-extrabold tabular-nums text-[#6E6759]">
              {sinceBig}/{BIG_EVERY}
            </p>
          </div>
          <div className="mt-1.5 flex gap-1" aria-label={`Big piece progress ${sinceBig} of ${BIG_EVERY}`}>
            {Array.from({ length: BIG_EVERY }).map((_, i) => (
              <span
                key={i}
                className="h-2.5 flex-1 rounded-full"
                style={{ background: i < sinceBig ? "#64748B" : "#E7DFCB" }}
              />
            ))}
          </div>
        </div>

        {/* tray */}
        <div className="mt-3 flex w-full max-w-[440px] items-stretch justify-center gap-2.5">
          {tray.map((piece, i) => {
            const isDragging = drag?.index === i;
            return (
              <div
                key={i}
                className="flex min-h-[124px] flex-1 items-center justify-center rounded-2xl border border-[#E7DFCB] bg-white px-2 py-3 shadow-sm"
              >
                {piece && (
                  <div
                    role="button"
                    tabIndex={phase === "playing" ? 0 : -1}
                    aria-label={`Tray piece ${i + 1}: ${piece.shape.name}${piece.big ? ", big piece" : ""}. Drag onto the board, or press Enter to pick it up, then arrow keys to choose a spot and Enter to place it.`}
                    aria-pressed={kb?.piece === i}
                    onKeyDown={(e) => {
                      if (phase !== "playing") return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (kb?.piece !== i) {
                          setKb({ piece: i, row: 0, col: 0 });
                          setKbMsg(
                            `Picked up tray piece ${i + 1}, ${piece.shape.name}. Use the arrow keys to choose a spot, Enter to place it, Escape to put it back.`
                          );
                        }
                        /* Enter on the already-picked-up piece is handled
                           by the window key handler, which drops it. */
                      } else if (e.key === "Escape") {
                        setKb(null);
                        setKbMsg("");
                      }
                    }}
                    onPointerDown={(e) => onPieceDown(e, i)}
                    onPointerMove={onPieceMove}
                    onPointerUp={(e) => endDrag(e, true)}
                    onPointerCancel={(e) => endDrag(e, false)}
                    className={`cursor-grab touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-[#E4572E] active:cursor-grabbing ${kb?.piece === i ? "rounded-xl ring-2 ring-[#E4572E]" : ""}`}
                    style={{
                      opacity: isDragging ? 0.25 : 1,
                      transform: isDragging ? "scale(0.92)" : undefined,
                      transition: "opacity 0.12s ease, transform 0.12s ease",
                    }}
                  >
                    <PieceView piece={piece} cell={19} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* stranded-piece warning — clear a line before it's too late */}
        {strandedCount > 0 && phase === "playing" && (
          <p className="mt-2 w-full max-w-[440px] rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-center text-[13px] font-extrabold text-[#B91C1C]" role="status">
            ⚠ {strandedCount} tray piece{strandedCount === 1 ? "" : "s"} can&apos;t fit anywhere — clear a line to free space!
          </p>
        )}

        {/* restart */}
        {phase === "playing" && (
          <div className="mt-4 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={pauseGame}
              disabled={paused}
              className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#E7DFCB] bg-white px-6 text-[13px] font-extrabold text-[#6E6759] shadow-sm transition-all hover:text-[#2B1D12] active:scale-95 disabled:opacity-40"
            >
              ❚❚ Pause
            </button>
            <button
              type="button"
              onClick={() => {
                play("click");
                startGame();
              }}
              disabled={paused}
              className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#E7DFCB] bg-white px-6 text-[13px] font-extrabold text-[#6E6759] shadow-sm transition-all hover:text-[#2B1D12] active:scale-95 disabled:opacity-40"
            >
              ↻ Restart
            </button>
          </div>
        )}

        <p className="mt-3 max-w-[440px] text-center text-[13px] font-semibold leading-relaxed text-[#6E6759]">
          No rotation, no timer pressure — just fit the pieces. Every 10 placements a big grey
          block joins the tray. Your best score is saved on this device. Keyboard: Tab to a piece
          and press Enter to pick it up, arrow keys to move it, Enter to place it, Esc to put it
          back.
        </p>
      </div>

      {/* floating dragged piece */}
      {drag && (
        <div
          className="pointer-events-none fixed left-0 top-0 z-50"
          style={{
            transform: `translate(${drag.x - drag.fx * drag.pieceW}px, ${drag.y - drag.fy * drag.pieceH - LIFT}px)`,
          }}
          aria-hidden="true"
        >
          <PieceView piece={drag.piece} cell={metrics.cell} shadow />
        </div>
      )}

      {/* H11: paused overlay — the clock is frozen until Resume. */}
      {paused && phase === "playing" && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#2B1D12]/80 px-5 text-center"
          role="status"
          aria-live="polite"
        >
          <p className="text-[24px] font-black tracking-[0.08em] text-white">
            ❚❚ PAUSED
          </p>
          <p className="max-w-sm text-[13px] font-semibold leading-relaxed text-white/75">
            Your timer is stopped — take your time, then fit back in.
          </p>
          <button
            type="button"
            onClick={resumeGame}
            className="inline-flex min-h-[48px] touch-manipulation items-center justify-center rounded-full bg-[#E4572E] px-8 text-[14px] font-black tracking-[0.08em] text-white shadow-[0_10px_28px_rgba(228,87,46,0.4)] transition-all hover:brightness-110 active:scale-[0.97]"
          >
            RESUME
          </button>
        </div>
      )}
    </section>
  );
}

export function TileFitGame() {
  return (
    <SoundProvider>
      <TileFitInner />
    </SoundProvider>
  );
}
