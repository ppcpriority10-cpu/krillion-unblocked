/* ============================================================
   Air Hockey — stage data, BFS solver, procedural generator.
   (Pure logic, no React — the component imports from here and
   the generator test in ~/workspace/shot imports from here too.)

   The board is a 12×12 ice grid. A slide moves the puck in a
   straight line until it hits a wall, an obstacle or the board
   edge. Each stage has 3 keys in a fixed order; the exit (one
   edge tile) only completes the stage when the puck STOPS on it
   with all 3 keys collected.

   Stages 1–3 are the original hand-designed layouts (BFS-proven
   solvable, shortest solution 4 slides each). Stage 4+ is
   procedurally generated: random layouts are BFS-verified and
   only accepted when the shortest solution is 4–10 slides, so
   generated stages stay comparable in difficulty to the
   hand-designed ones. Generation is seeded (run seed + stage
   number + attempt), so a stage is stable once generated within
   a run, and no layout repeats within a run. If random search
   ever fails, the fallback is a dihedral transform (rotation /
   reflection) of a hand-designed stage — transforms preserve
   solvability and solution length exactly.
   ============================================================ */

import { mulberry32 } from "@/lib/daily";

export interface Cell {
  r: number;
  c: number;
}

export interface StageDef {
  name: string;
  label: string;
  grid: string[];
}

export interface ParsedStage {
  name: string;
  label: string;
  start: Cell;
  exit: Cell;
  keys: Cell[]; // index 0..2 = key 1..3, in collection order
  walls: Set<string>;
  /** Shortest solution in slides, when known (BFS-verified). */
  solutionLength?: number;
}

export type Dir = "up" | "down" | "left" | "right";

export const SIZE = 12;

/** Shortest-solution window accepted for generated stages. */
export const MIN_SOLUTION = 4;
export const MAX_SOLUTION = 10;

/** Random attempts per stage before falling back to transforms. */
export const MAX_ATTEMPTS = 400;

/* Legend: S = puck start, E = exit, 1/2/3 = keys in order, # = obstacle.
   All three layouts were proven solvable by BFS over slide-states
   (puck position × keys collected) — shortest solution 4 slides each. */
export const HAND_STAGES: StageDef[] = [
  {
    name: "Stage 1",
    label: "Easy",
    grid: [
      "S....1..#...",
      "............",
      "............",
      "...#........",
      "............",
      ".......2..#.",
      "............",
      "............",
      "...3........",
      ".......#....",
      ".....#......",
      "E...........",
    ],
  },
  {
    name: "Stage 2",
    label: "Medium",
    grid: [
      "S........1#.",
      "............",
      "....##......",
      ".#..........",
      "...........#",
      ".....#......",
      ".........2..",
      ".#3.........",
      ".........#..",
      "....#.......",
      "......#.....",
      "..E.........",
    ],
  },
  {
    name: "Stage 3",
    label: "Hard",
    grid: [
      ".....#......",
      ".......#....",
      "..#........#",
      "...#.2......",
      "...........1",
      "........#...",
      ".#..........",
      "..........#.",
      "......#.....",
      "E...3.......",
      "....#.......",
      ".....#.....S",
    ],
  },
];

export function parseStage(def: StageDef): ParsedStage {
  const walls = new Set<string>();
  let start: Cell = { r: 0, c: 0 };
  let exit: Cell = { r: 0, c: 0 };
  const keys: Cell[] = [];
  def.grid.forEach((row, r) => {
    row.split("").forEach((ch, c) => {
      if (ch === "#") walls.add(`${r},${c}`);
      else if (ch === "S") start = { r, c };
      else if (ch === "E") exit = { r, c };
      else if (ch === "1" || ch === "2" || ch === "3") keys[Number(ch) - 1] = { r, c };
    });
  });
  return { name: def.name, label: def.label, start, exit, keys, walls };
}

const DIRS: Record<Dir, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const ALL_DIRS: Dir[] = ["up", "down", "left", "right"];

/** Slide from `from` in `dir` until a wall, an obstacle or the board
 *  edge. Returns the destination, the keys collected along the path
 *  (in fixed order — passing through a later key early does not
 *  collect it), and the distance travelled. Null if it cannot move. */
export function computeSlide(
  stage: ParsedStage,
  from: Cell,
  collected: number,
  dir: Dir
): { to: Cell; collected: number; dist: number } | null {
  const { dr, dc } = DIRS[dir];
  let { r, c } = from;
  let k = collected;
  let dist = 0;
  for (;;) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break;
    if (stage.walls.has(`${nr},${nc}`)) break;
    r = nr;
    c = nc;
    dist++;
    const next = stage.keys[k];
    if (next && next.r === r && next.c === c) k++;
  }
  if (dist === 0) return null;
  return { to: { r, c }, collected: k, dist };
}

/** BFS over slide-states (puck position × keys collected).
 *  Returns the shortest solution in slides, or null if the stage
 *  is unsolvable. A solution must collect all 3 keys in order and
 *  STOP on the exit — sliding through it does not count, exactly
 *  like the game itself. */
export function solveStage(stage: ParsedStage): number | null {
  const visited = new Set<string>();
  const queue: Array<{ cell: Cell; collected: number; depth: number }> = [
    { cell: stage.start, collected: 0, depth: 0 },
  ];
  visited.add(`${stage.start.r},${stage.start.c},0`);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const dir of ALL_DIRS) {
      const res = computeSlide(stage, cur.cell, cur.collected, dir);
      if (!res) continue;
      const nd = cur.depth + 1;
      if (
        res.to.r === stage.exit.r &&
        res.to.c === stage.exit.c &&
        res.collected >= 3
      ) {
        return nd;
      }
      const key = `${res.to.r},${res.to.c},${res.collected}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ cell: res.to, collected: res.collected, depth: nd });
      }
    }
  }
  return null;
}

/** Canonical layout string (grid rows joined) — used to de-duplicate
 *  stages within a run. */
export function layoutKey(stage: ParsedStage): string {
  const rows: string[] = [];
  for (let r = 0; r < SIZE; r++) {
    let row = "";
    for (let c = 0; c < SIZE; c++) {
      if (stage.walls.has(`${r},${c}`)) row += "#";
      else if (stage.start.r === r && stage.start.c === c) row += "S";
      else if (stage.exit.r === r && stage.exit.c === c) row += "E";
      else {
        const ki = stage.keys.findIndex((k) => k.r === r && k.c === c);
        row += ki >= 0 ? String(ki + 1) : ".";
      }
    }
    rows.push(row);
  }
  return rows.join("/");
}

/* ---------------- seeded RNG ---------------- */
// Canonical implementation lives in src/lib/daily.ts — imported above
// and re-exported here so existing importers keep working.
export { mulberry32 };

function hashSeeds(...nums: number[]): number {
  let h = 2166136261;
  for (const n of nums) {
    h ^= n >>> 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------------- dihedral transforms ---------------- */

/** One of the 8 symmetries of the square, applied to a cell.
 *  Transforms preserve solvability and solution length exactly. */
function transformCell(cell: Cell, t: number): Cell {
  const { r, c } = cell;
  const N = SIZE - 1;
  switch (t % 8) {
    case 0:
      return { r, c };
    case 1:
      return { r: c, c: N - r }; // rot 90
    case 2:
      return { r: N - r, c: N - c }; // rot 180
    case 3:
      return { r: N - c, c: r }; // rot 270
    case 4:
      return { r, c: N - c }; // flip horizontal
    case 5:
      return { r: N - r, c }; // flip vertical
    case 6:
      return { r: c, c: r }; // transpose
    default:
      return { r: N - c, c: N - r }; // anti-transpose
  }
}

export function transformStage(stage: ParsedStage, t: number): ParsedStage {
  const walls = new Set<string>();
  stage.walls.forEach((w) => {
    const [r, c] = w.split(",").map(Number);
    const tc = transformCell({ r, c }, t);
    walls.add(`${tc.r},${tc.c}`);
  });
  return {
    name: stage.name,
    label: stage.label,
    start: transformCell(stage.start, t),
    exit: transformCell(stage.exit, t),
    keys: stage.keys.map((k) => transformCell(k, t)),
    walls,
    solutionLength: stage.solutionLength,
  };
}

/* ---------------- random layout generation ---------------- */

function labelForLength(len: number): string {
  if (len <= 5) return "Easy";
  if (len <= 7) return "Medium";
  return "Hard";
}

/** One random layout attempt. Exit on an edge (like the hand-designed
 *  stages), 6–10 obstacles, start anywhere, keys biased toward cells
 *  a slide can actually stop on (next to a wall or an edge) so the
 *  layout has a fair chance of being solvable. */
function randomAttempt(rng: () => number): ParsedStage {
  const taken = new Set<string>();
  const claim = (cell: Cell): boolean => {
    const k = `${cell.r},${cell.c}`;
    if (taken.has(k)) return false;
    taken.add(k);
    return true;
  };
  const randomCell = (): Cell => ({
    r: Math.floor(rng() * SIZE),
    c: Math.floor(rng() * SIZE),
  });

  // Exit: a random edge tile.
  const edge = Math.floor(rng() * 4);
  const along = Math.floor(rng() * SIZE);
  const exit: Cell =
    edge === 0
      ? { r: 0, c: along }
      : edge === 1
        ? { r: SIZE - 1, c: along }
        : edge === 2
          ? { r: along, c: 0 }
          : { r: along, c: SIZE - 1 };
  claim(exit);

  // Start: any free cell.
  let start = randomCell();
  while (!claim(start)) start = randomCell();

  // Obstacles: 6–10 free cells.
  const walls = new Set<string>();
  const obstacleCount = 6 + Math.floor(rng() * 5);
  for (let i = 0; i < obstacleCount; i++) {
    let cell = randomCell();
    let guard = 0;
    while (!claim(cell) && guard++ < 50) cell = randomCell();
    if (guard < 50) walls.add(`${cell.r},${cell.c}`);
  }

  // Keys: prefer "stoppable" cells (a wall or the board edge in at
  // least one neighbouring direction) — slides can stop there, so
  // the key is far more likely to lie on a real slide path.
  const stoppable: Cell[] = [];
  const anywhere: Cell[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (taken.has(`${r},${c}`)) continue;
      const cell = { r, c };
      anywhere.push(cell);
      const blocked =
        r === 0 ||
        r === SIZE - 1 ||
        c === 0 ||
        c === SIZE - 1 ||
        walls.has(`${r - 1},${c}`) ||
        walls.has(`${r + 1},${c}`) ||
        walls.has(`${r},${c - 1}`) ||
        walls.has(`${r},${c + 1}`);
      if (blocked) stoppable.push(cell);
    }
  }
  const keys: Cell[] = [];
  for (let i = 0; i < 3; i++) {
    const pool = rng() < 0.85 && stoppable.length > 0 ? stoppable : anywhere;
    let idx = Math.floor(rng() * pool.length);
    let cell = pool[idx];
    let guard = 0;
    while (taken.has(`${cell.r},${cell.c}`) && guard++ < 100) {
      idx = Math.floor(rng() * pool.length);
      cell = pool[idx];
    }
    if (taken.has(`${cell.r},${cell.c}`)) {
      // Fallback: first free cell anywhere.
      const free = anywhere.find((cc) => !taken.has(`${cc.r},${cc.c}`));
      if (!free) break;
      cell = free;
    }
    claim(cell);
    keys.push(cell);
  }

  return { name: "", label: "", start, exit, keys, walls };
}

export interface GenerateStats {
  /** Random attempts used (0..MAX_ATTEMPTS; MAX_ATTEMPTS = fell back to transforms). */
  attempts: number;
  /** True when the stage came from the transform fallback, not random search. */
  fallback: boolean;
}

/** Generate stage `stageNumber` (1-based; 4+) for a run identified by
 *  `runSeed`. Deterministic: the same (runSeed, stageNumber, seen)
 *  always yields the same stage. Every returned stage is BFS-verified
 *  solvable with a shortest solution of MIN_SOLUTION–MAX_SOLUTION
 *  slides, and its layout is added to `seen` so no layout repeats
 *  within a run. */
export function generateStage(
  stageNumber: number,
  runSeed: number,
  seen: Set<string>,
  stats?: GenerateStats
): ParsedStage {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = mulberry32(hashSeeds(runSeed, stageNumber, attempt));
    const cand = randomAttempt(rng);
    if (cand.keys.length < 3) continue;
    const key = layoutKey(cand);
    if (seen.has(key)) continue;
    const len = solveStage(cand);
    if (len == null || len < MIN_SOLUTION || len > MAX_SOLUTION) continue;
    cand.name = `Stage ${stageNumber}`;
    cand.label = labelForLength(len);
    cand.solutionLength = len;
    seen.add(key);
    if (stats) {
      stats.attempts = attempt + 1;
      stats.fallback = false;
    }
    return cand;
  }

  // Fallback: a dihedral transform of a hand-designed stage. Solvable
  // by construction (shortest solution 4 slides), just rotated /
  // reflected so it plays differently.
  for (let t = 0; t < 24; t++) {
    const rng = mulberry32(hashSeeds(runSeed, stageNumber, 1000 + t));
    const base = HAND_STAGES[Math.floor(rng() * HAND_STAGES.length)];
    const transformed = transformStage(parseStage(base), Math.floor(rng() * 8));
    const key = layoutKey(transformed);
    if (seen.has(key)) continue;
    transformed.name = `Stage ${stageNumber}`;
    transformed.label = "Easy";
    transformed.solutionLength = solveStage(transformed) ?? 4;
    seen.add(key);
    if (stats) {
      stats.attempts = MAX_ATTEMPTS;
      stats.fallback = true;
    }
    return transformed;
  }

  // Last resort (only if all 24 transforms are already seen — not
  // reachable in any realistic run): return a transform anyway.
  const transformed = transformStage(
    parseStage(HAND_STAGES[stageNumber % HAND_STAGES.length]),
    stageNumber % 8
  );
  transformed.name = `Stage ${stageNumber}`;
  transformed.label = "Easy";
  transformed.solutionLength = solveStage(transformed) ?? 4;
  if (stats) {
    stats.attempts = MAX_ATTEMPTS;
    stats.fallback = true;
  }
  return transformed;
}
