"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mulberry32, seedFromString, shuffled } from "@/lib/daily";
import { readJSON, writeJSON } from "@/lib/storage";
import { SITE_URL } from "@/lib/share";
import { ShareBox } from "@/components/game/ShareBox";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";

/* ============================================================
   Coin Maze — garden slide puzzle.
   Slide through a hedge maze, gather every sun coin, and stay
   ahead of the violet chaser, which replays the exact route
   you took, eight seconds behind you. Three stages, one clock,
   no points, no lives — your only score is your time.
   ============================================================ */

type Phase = "ready" | "playing" | "stage-complete" | "finished";
type DirKey = "up" | "down" | "left" | "right";

interface Vec {
  x: number;
  y: number;
}

interface Maze {
  cols: number;
  rows: number;
  /** walls[row][col] — true is a hedge, false is open path */
  walls: boolean[][];
  start: Vec;
  /** "x,y" keys of the coin cells */
  coins: string[];
  totalCoins: number;
}

interface StageCfg {
  name: string;
  blurb: string;
  cols: number;
  rows: number;
  /** corridor cells including the start cell; coins = targetCells - 1 */
  targetCells: number;
  /** Easy: one long winding snake path instead of a branching maze */
  snake: boolean;
  /** loop paths to route between corners (Medium / Hard only) */
  loops: number;
  /** minimum coins an accepted maze must have (growth stalls below
   *  the target on crowded draws, so Medium / Hard accept a range) */
  minCoins: number;
}

const STAGES: StageCfg[] = [
  { name: "Easy", blurb: "One long winding path", cols: 13, rows: 11, targetCells: 30, snake: true, loops: 0, minCoins: 29 },
  { name: "Medium", blurb: "A real maze, with loops", cols: 19, rows: 17, targetCells: 72, snake: false, loops: 3, minCoins: 60 },
  { name: "Hard", blurb: "Bigger, denser, twistier", cols: 23, rows: 19, targetCells: 100, snake: false, loops: 4, minCoins: 90 },
];

/** How far behind the player the chaser replays the route (ms). */
const CHASER_LAG_MS = 8000;
const BEST_KEY = "krillion-coin-maze-best";

const DIRS: Record<DirKey, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

/**
 * Procedural segment maze.
 *
 * WHY SEGMENTS, NOT A ROOM GRID: with slide-until-wall movement, a
 * spanning-tree room maze leaves most coins unreachable — a branch
 * attached to the middle of a straight run can never be turned onto,
 * because a slide passes its junction without stopping. So this
 * generator builds the maze out of straight segments that meet ONLY
 * at endpoints: every junction is the end of every segment meeting
 * there, so the player can always stop at a junction and turn. Every
 * corridor cell is therefore reachable by sliding, and every coin is
 * collectable. Verified by the /tmp/coin-maze-verify.mjs script
 * (slide-closure check over hundreds of seeds).
 *
 * Rules the generator keeps:
 *  - a new segment starts at an existing endpoint, in a direction
 *    perpendicular to the segments already meeting there (or, at a
 *    single-segment endpoint, continuing that segment's line);
 *  - a segment never runs adjacent to existing corridor (that would
 *    merge two runs and hide a junction mid-segment);
 *  - a segment may JOIN an existing endpoint head-on, but only from
 *    a perpendicular direction — that is what creates loops.
 *  - a segment's far end only counts as an endpoint if the cell
 *    beyond it is a wall. If the run continues into a joined cell,
 *    the far end is interior to the merged run, not an endpoint —
 *    treating it as one would let a branch start mid-segment, and
 *    that branch would be unreachable by sliding (found by the
 *    slide-closure check in /tmp/coin-maze-verify.mjs).
 * Easy grows one chain (a snake, from either end); Medium/Hard
 * branch from random open endpoints. Coins sit on every corridor
 * cell except the start.
 *
 * ON LOOPS AND JUNCTIONS: a slide maze cannot branch the way a
 * normal maze does — a branch attached mid-run can never be turned
 * onto, because a slide passes its junction without stopping. So
 * this generator grows a single winding path, then routes LOOP paths
 * between pairs of its corners: each loop is a Manhattan path that
 * leaves one corner, winds through open hedge, and rejoins the maze
 * at another corner, creating a genuine cycle (an alternative route)
 * and two three-way junctions. A junction's branch arm is always
 * part of a cycle, so every cell stays reachable by sliding — the
 * slide-closure check in /tmp/coin-maze-verify.mjs proves it over
 * hundreds of seeds. (One-way turns exist at junctions: from the
 * through-run you slide past a branch opening, and must come around
 * the loop to take it. That is inherent to slide movement, and the
 * competitor's maze has the same property.)
 */
function generateMaze(cfg: StageCfg, rng: () => number): Maze {
  let best: Maze | null = null; // largest fully slide-traversable maze seen
  let anyBest: Maze | null = null; // largest maze seen, whatever its shape
  for (let attempt = 0; attempt < 200; attempt++) {
    const m = tryGenerateMaze(cfg, rng);
    const playable = slideClosureOK(m);
    if (playable && (!best || m.totalCoins > best.totalCoins)) best = m;
    if (!anyBest || m.totalCoins > anyBest.totalCoins) anyBest = m;
    if (m.totalCoins < cfg.minCoins || !playable) continue;
    // The snake must stay one single path (and hit its exact count);
    // branching mazes must have at least one junction (a cell with
    // three or more corridor neighbours — only a routed loop creates
    // one; a bare ring has a cycle but no junction, and is not a
    // network) so they are real networks with junctions.
    if (cfg.snake ? m.totalCoins === cfg.targetCells - 1 && isSinglePath(m) : countJunctions(m) > 0) {
      return m;
    }
  }
  // Extremely unlikely fallback (never seen in testing): the largest
  // fully slide-traversable maze found, else the largest maze.
  return (best ?? anyBest) as Maze;
}

/**
 * True if every coin can be collected by sliding alone. The player
 * can only stop (and turn) at slide endpoints, so a coin is
 * reachable only when some slide from a reachable stop passes over
 * it. Routed loop paths can orphan a cell when two loops attach at
 * the two ends of one short arm, so every maze is checked here and
 * rejected when it is not fully slide-traversable.
 */
function slideClosureOK(maze: Maze): boolean {
  const key = (x: number, y: number) => `${x},${y}`;
  const stops = new Set<string>([key(maze.start.x, maze.start.y)]);
  const covered = new Set<string>([key(maze.start.x, maze.start.y)]);
  const queue: Vec[] = [maze.start];
  const dirs: Vec[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  while (queue.length > 0) {
    const cur = queue.shift() as Vec;
    for (const d of dirs) {
      const { end, path } = slideFrom(maze, cur, d);
      for (const c of path) covered.add(key(c.x, c.y));
      const ek = key(end.x, end.y);
      if (!stops.has(ek)) {
        stops.add(ek);
        queue.push(end);
      }
    }
  }
  return maze.coins.every((c) => covered.has(c));
}

/** Cells with three or more corridor neighbours (T-junctions). */
function countJunctions(maze: Maze): number {
  let n = 0;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.walls[y][x]) continue;
      let d = 0;
      if (x > 0 && !maze.walls[y][x - 1]) d++;
      if (x < maze.cols - 1 && !maze.walls[y][x + 1]) d++;
      if (y > 0 && !maze.walls[y - 1][x]) d++;
      if (y < maze.rows - 1 && !maze.walls[y + 1][x]) d++;
      if (d >= 3) n++;
    }
  }
  return n;
}

/** True if the corridor is one single path (max degree 2, 2 ends). */
function isSinglePath(maze: Maze): boolean {
  let endpoints = 0;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.walls[y][x]) continue;
      let d = 0;
      if (x > 0 && !maze.walls[y][x - 1]) d++;
      if (x < maze.cols - 1 && !maze.walls[y][x + 1]) d++;
      if (y > 0 && !maze.walls[y - 1][x]) d++;
      if (y < maze.rows - 1 && !maze.walls[y + 1][x]) d++;
      if (d > 2) return false;
      if (d === 1) endpoints++;
    }
  }
  return endpoints === 2;
}

type Axis = "h" | "v";

function tryGenerateMaze(cfg: StageCfg, rng: () => number): Maze {
  const { cols, rows, targetCells } = cfg;
  const walls: boolean[][] = Array.from({ length: rows }, () =>
    Array<boolean>(cols).fill(true)
  );
  const corridor = new Set<string>();
  /** endpoint cell -> the segment axes meeting there (1 = open, 2 = closed) */
  const endpointDirs = new Map<string, Set<Axis>>();
  const openEndpoints = new Set<string>();

  // The maze keeps a one-cell hedge border around itself.
  const inset = (x: number, y: number) => x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1;
  const isCorridor = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < cols && y < rows && !walls[y][x];
  const carve = (x: number, y: number) => {
    walls[y][x] = false;
    corridor.add(keyOf(x, y));
  };
  const axisOf = (d: Vec): Axis => (d.x !== 0 ? "h" : "v");

  // M19: shuffle comes from @/lib/daily (shared) — the local
  // Fisher-Yates copy is gone; rng is generateMaze's seeded rng.

  // First segment: start at a random cell, random direction, 2–5 cells.
  const start: Vec = {
    x: 1 + Math.floor(rng() * (cols - 2)),
    y: 1 + Math.floor(rng() * (rows - 2)),
  };
  const firstDir = shuffled(
    [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ],
    rng,
  )[0];
  const firstAxis = axisOf(firstDir);
  const firstLen = 2 + Math.floor(rng() * 3);
  carve(start.x, start.y);
  endpointDirs.set(keyOf(start.x, start.y), new Set([firstAxis]));
  openEndpoints.add(keyOf(start.x, start.y));
  let tip: Vec = start;
  for (let i = 0; i < firstLen; i++) {
    const nx = tip.x + firstDir.x;
    const ny = tip.y + firstDir.y;
    if (!inset(nx, ny)) break;
    carve(nx, ny);
    tip = { x: nx, y: ny };
  }
  if (tip !== start) {
    endpointDirs.set(keyOf(tip.x, tip.y), new Set([firstAxis]));
    openEndpoints.add(keyOf(tip.x, tip.y));
  }

  /** Directions a new segment may leave endpoint E in, turns first. */
  const candidateDirs = (e: Vec): Vec[] => {
    const dirs = endpointDirs.get(keyOf(e.x, e.y));
    if (!dirs || dirs.size !== 1) return [];
    const axis = [...dirs][0];
    // The continuation direction points away from E's own segment.
    const back: Vec | null =
      axis === "h"
        ? isCorridor(e.x - 1, e.y)
          ? { x: 1, y: 0 }
          : isCorridor(e.x + 1, e.y)
            ? { x: -1, y: 0 }
            : null
        : isCorridor(e.x, e.y - 1)
          ? { x: 0, y: 1 }
          : isCorridor(e.x, e.y + 1)
            ? { x: 0, y: -1 }
            : null;
    const turns =
      axis === "h"
        ? shuffled(
            [
              { x: 0, y: 1 },
              { x: 0, y: -1 },
            ],
            rng,
          )
        : shuffled(
            [
              { x: 1, y: 0 },
              { x: -1, y: 0 },
            ],
            rng,
          );
    return back ? [...turns, back] : turns;
  };

  /**
   * Walk from E in `dir`, returning the cells that could be carved
   * (up to maxLen), whether the walk ends in a join, and whether it
   * ends in a side-connection (see below). Used by extendFrom.
   *
   * SIDE-CONNECTIONS (branching mazes only): when the walk is blocked
   * because the next cell C sits beside an existing one-axis endpoint
   * S — with a wall beyond C and a wall on C's other side — the walk
   * carves C anyway and ends there. C becomes a genuine junction of
   * the new segment and S's run (both end at C), which closes a loop.
   * This is the main source of loops: growth-time joins alone almost
   * never fire, because a clear straight run into an endpoint is rare
   * once the maze fills in.
   */
  const walkSegment = (
    e: Vec,
    dir: Vec,
    maxLen: number
  ): {
    cells: Vec[];
    joinedAt: Vec | null;
    sideConnect: { cell: Vec; target: Vec } | null;
  } => {
    const axis = axisOf(dir);
    /** A head-on join target: an endpoint whose segments run
     *  perpendicular to this one, so the junction stays an endpoint. */
    const isJoinTarget = (x: number, y: number): boolean => {
      const jDirs = endpointDirs.get(keyOf(x, y));
      return !!jDirs && !jDirs.has(axis);
    };
    const cells: Vec[] = [];
    let prev: Vec = e;
    let joinedAt: Vec | null = null;
    let sideConnect: { cell: Vec; target: Vec } | null = null;
    for (let step = 0; step < maxLen; step++) {
      if (corridor.size + cells.length >= targetCells) break;
      const cx = prev.x + dir.x;
      const cy = prev.y + dir.y;
      if (!inset(cx, cy)) break;
      if (isCorridor(cx, cy)) {
        // Head-on join: only onto an endpoint, from a perpendicular
        // direction — that is what creates a loop without breaking the
        // "junctions are endpoints" invariant.
        if (isJoinTarget(cx, cy)) joinedAt = { x: cx, y: cy };
        break;
      }
      // Corridor neighbours of C other than the cell we came from.
      // A join target straight ahead is fine (the walk joins it next
      // step); anything else blocks the walk — unless it is exactly
      // one side neighbour that can take a side-connection.
      const blocking: Vec[] = [];
      let travelJoinOk = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx === prev.x && ny === prev.y) continue;
        if (!isCorridor(nx, ny)) continue;
        if (nx === cx + dir.x && ny === cy + dir.y && isJoinTarget(nx, ny)) {
          travelJoinOk = true;
          continue;
        }
        blocking.push({ x: nx, y: ny });
      }
      if (blocking.length === 0) {
        cells.push({ x: cx, y: cy });
        prev = { x: cx, y: cy };
        continue;
      }
      if (!cfg.snake && !travelJoinOk && blocking.length === 1) {
        const s = blocking[0];
        const ahead = s.x === cx + dir.x && s.y === cy + dir.y;
        const sDirs = endpointDirs.get(keyOf(s.x, s.y));
        const beyond = { x: cx + dir.x, y: cy + dir.y };
        const opposite = { x: cx - (s.x - cx), y: cy - (s.y - cy) };
        if (
          !ahead &&
          sDirs &&
          sDirs.size === 1 &&
          !isCorridor(beyond.x, beyond.y) &&
          !isCorridor(opposite.x, opposite.y)
        ) {
          cells.push({ x: cx, y: cy });
          sideConnect = { cell: { x: cx, y: cy }, target: s };
        }
      }
      break;
    }
    return { cells, joinedAt, sideConnect };
  };

  /**
   * Grow one segment out of endpoint E in direction `dir`.
   * Returns whether it grew (carved ≥1 cell or joined) and, when it
   * carved a genuine new endpoint, that far-end cell (null when the
   * segment joined, or when its far end runs into a joined cell and
   * is therefore interior to the merged run, not an endpoint).
   */
  const extendFrom = (
    e: Vec,
    dir: Vec
  ): { grew: boolean; farEnd: Vec | null } => {
    const axis = axisOf(dir);
    const maxLen = 2 + Math.floor(rng() * 3);
    const { cells: newCells, joinedAt, sideConnect } = walkSegment(e, dir, maxLen);
    if (newCells.length === 0 && !joinedAt) return { grew: false, farEnd: null };
    for (const c of newCells) carve(c.x, c.y);
    // Bookkeeping at E: a perpendicular turn closes it (both axes now
    // meet there); a collinear continuation removes it as an endpoint.
    const eKey = keyOf(e.x, e.y);
    const eDirs = endpointDirs.get(eKey);
    if (eDirs) {
      if (eDirs.has(axis)) {
        endpointDirs.delete(eKey);
      } else {
        eDirs.add(axis);
      }
    }
    openEndpoints.delete(eKey);
    if (joinedAt) {
      const jKey = keyOf(joinedAt.x, joinedAt.y);
      endpointDirs.get(jKey)?.add(axis);
      openEndpoints.delete(jKey);
      return { grew: true, farEnd: null };
    }
    if (sideConnect) {
      // C is a junction of the new segment (axis) and the connection
      // to S (the perpendicular axis) — both runs end at C, so C is
      // closed. S either extends its run to C (same axis) or gains
      // the connection axis; either way it is closed too.
      const connAxis: Axis = axis === "h" ? "v" : "h";
      const cKey = keyOf(sideConnect.cell.x, sideConnect.cell.y);
      endpointDirs.set(cKey, new Set([axis, connAxis]));
      const sKey = keyOf(sideConnect.target.x, sideConnect.target.y);
      const sDirs = endpointDirs.get(sKey);
      if (sDirs) {
        if (sDirs.has(connAxis)) endpointDirs.delete(sKey);
        else sDirs.add(connAxis);
      }
      openEndpoints.delete(sKey);
      return { grew: true, farEnd: null };
    }
    const f = newCells[newCells.length - 1];
    // The far end is a genuine endpoint only if the cell beyond it is
    // a wall. If the run continues into a joined cell, F is interior
    // to the merged run — record the join there instead and leave F
    // unregistered, so no branch can ever start mid-segment.
    const beyond = { x: f.x + dir.x, y: f.y + dir.y };
    const bDirs = endpointDirs.get(keyOf(beyond.x, beyond.y));
    if (isCorridor(beyond.x, beyond.y) && bDirs && !bDirs.has(axis)) {
      const bKey = keyOf(beyond.x, beyond.y);
      endpointDirs.get(bKey)?.add(axis);
      openEndpoints.delete(bKey);
      return { grew: true, farEnd: null };
    }
    endpointDirs.set(keyOf(f.x, f.y), new Set([axis]));
    openEndpoints.add(keyOf(f.x, f.y));
    return { grew: true, farEnd: f };
  };

  /** Branching growth: extend random open endpoints until `limit`
   *  corridor cells exist (or no endpoint can grow any more). */
  const growBranching = (limit: number) => {
    let guard = 0;
    while (corridor.size < limit && openEndpoints.size > 0 && guard++ < 10000) {
      const list = [...openEndpoints];
      const eKey = list[Math.floor(rng() * list.length)];
      const [ex, ey] = eKey.split(",").map(Number);
      const e: Vec = { x: ex, y: ey };
      let grew = false;
      for (const dir of candidateDirs(e)) {
        if (extendFrom(e, dir).grew) {
          grew = true;
          break;
        }
      }
      if (!grew) openEndpoints.delete(eKey);
    }
  };

  /**
   * Find one loop path between two corner cells (degree-2 turns),
   * creating a genuine cycle and two three-way junctions. The path
   * is a Manhattan route through open hedge (BFS, max 14 cells) that
   * leaves one corner and rejoins the maze at another; every cell on
   * it must be a wall whose neighbours are walls except for its own
   * path neighbours, so the loop touches the maze only at its two
   * ends. Returns the path cells, or null when no route fits the
   * remaining cell budget. Does NOT carve — the caller carves it,
   * checks slide closure, and reverts it when the loop would orphan
   * a cell (a loop can remove a corner as a slide-stop, and whether
   * the corner's other arm stays reachable is a global property, so
   * it is verified, not predicted).
   */
  const routeLoop = (): Vec[] | null => {
    const DIRS: Vec[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];
    // Corner cells: corridor cells with exactly two neighbours that
    // are perpendicular to each other (a turn, not a straight run).
    const corners: Vec[] = [];
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (walls[y][x]) continue;
        const nbs = DIRS.filter((d) => isCorridor(x + d.x, y + d.y));
        if (nbs.length !== 2) continue;
        const [a, b] = nbs;
        if (a.x + b.x === 0 && a.y + b.y === 0) continue;
        corners.push({ x, y });
      }
    }
    if (corners.length < 2) return null;
    const budget = targetCells - corridor.size;
    if (budget < 2) return null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const c1 = corners[Math.floor(rng() * corners.length)];
      const c2 = corners[Math.floor(rng() * corners.length)];
      if (c1.x === c2.x && c1.y === c2.y) continue;
      // BFS over wall cells from c1's wall-neighbours to c2.
      const prev = new Map<string, Vec | null>();
      const queue: Vec[] = [];
      for (const d of DIRS) {
        const sx = c1.x + d.x;
        const sy = c1.y + d.y;
        if (!inset(sx, sy) || isCorridor(sx, sy)) continue;
        const k = keyOf(sx, sy);
        if (!prev.has(k)) {
          prev.set(k, null);
          queue.push({ x: sx, y: sy });
        }
      }
      let found: Vec | null = null;
      const depth = new Map<string, number>();
      queue.forEach((q) => depth.set(keyOf(q.x, q.y), 1));
      while (queue.length > 0 && !found) {
        const cur = queue.shift() as Vec;
        const curDepth = depth.get(keyOf(cur.x, cur.y)) as number;
        if (curDepth >= 14) continue;
        for (const d of DIRS) {
          const nx = cur.x + d.x;
          const ny = cur.y + d.y;
          if (nx === c2.x && ny === c2.y) {
            found = cur;
            break;
          }
          if (!inset(nx, ny) || isCorridor(nx, ny)) continue;
          const k = keyOf(nx, ny);
          if (prev.has(k)) continue;
          prev.set(k, cur);
          depth.set(k, curDepth + 1);
          queue.push({ x: nx, y: ny });
        }
      }
      if (!found) continue;
      // Reconstruct the path (cells between c1 and c2).
      const path: Vec[] = [];
      let node: Vec | null = found;
      while (node) {
        path.unshift(node);
        node = prev.get(keyOf(node.x, node.y)) ?? null;
      }
      if (path.length === 0 || path.length > budget) continue;
      // Verify clearance: each path cell's neighbours must be walls
      // except its own path neighbours (c1/c2 at the ends).
      const pathKeys = new Set(path.map((c) => keyOf(c.x, c.y)));
      let ok = true;
      for (let i = 0; i < path.length && ok; i++) {
        const p = path[i];
        const prevCell = i === 0 ? c1 : path[i - 1];
        const nextCell = i === path.length - 1 ? c2 : path[i + 1];
        for (const d of DIRS) {
          const nx = p.x + d.x;
          const ny = p.y + d.y;
          if ((nx === prevCell.x && ny === prevCell.y) || (nx === nextCell.x && ny === nextCell.y)) {
            continue;
          }
          if (isCorridor(nx, ny) || pathKeys.has(keyOf(nx, ny))) {
            ok = false;
            break;
          }
        }
      }
      if (!ok) continue;
      return path;
    }
    return null;
  };

  /** Undo a carve (used when a loop path fails the closure check). */
  const uncarve = (x: number, y: number) => {
    walls[y][x] = true;
    corridor.delete(keyOf(x, y));
  };

  /** True if every corridor cell so far is reachable by sliding alone. */
  const closureOK = (): boolean => {
    const coins: string[] = [];
    for (const k of corridor) {
      if (k !== keyOf(start.x, start.y)) coins.push(k);
    }
    return slideClosureOK({ cols, rows, walls, start, coins, totalCoins: coins.length });
  };

  if (cfg.snake) {
    // One chain, grown from either end (the tip or the start) — it
    // stays a single path either way.
    let ends: Vec[] = tip !== start ? [tip, start] : [start];
    let guard = 0;
    while (corridor.size < targetCells && guard++ < 10000) {
      let grew = false;
      for (let i = 0; i < ends.length; i++) {
        const end = ends[i];
        for (const dir of candidateDirs(end)) {
          const res = extendFrom(end, dir);
          if (res.grew) {
            if (res.farEnd) ends[i] = res.farEnd;
            else ends.splice(i, 1); // joined — this end is closed
            grew = true;
            break;
          }
        }
        if (grew) break;
      }
      if (!grew) break; // boxed in — the caller retries with a fresh draw
    }
  } else {
    // Grow most of the path, route loop paths between its corners,
    // then top up to the exact cell target. The reserve leaves room
    // for the loop paths (about 5 cells each); a bigger reserve
    // starves the top-up, which then stalls in a crowded grid.
    // Each routed loop is verified: carve it, check that every cell
    // is still reachable by sliding alone, and revert it when the
    // loop would orphan a cell. Up to 8 tries per loop slot.
    const reserve = cfg.loops * 5;
    growBranching(targetCells - reserve);
    for (let i = 0; i < cfg.loops; i++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const path = routeLoop();
        if (!path) break;
        for (const c of path) carve(c.x, c.y);
        if (closureOK()) break;
        for (const c of path) uncarve(c.x, c.y);
      }
    }
    growBranching(targetCells);
  }

  const coins: string[] = [];
  for (const k of corridor) {
    if (k !== keyOf(start.x, start.y)) coins.push(k);
  }
  return { cols, rows, walls, start, coins, totalCoins: coins.length };
}

/** Slide from `from` in `dir` until a hedge is straight ahead. */
function slideFrom(maze: Maze, from: Vec, dir: Vec): { end: Vec; path: Vec[] } {
  const path: Vec[] = [];
  let x = from.x;
  let y = from.y;
  for (;;) {
    const nx = x + dir.x;
    const ny = y + dir.y;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows || maze.walls[ny][nx]) {
      break;
    }
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  return { end: path.length > 0 ? path[path.length - 1] : from, path };
}

/** m:ss.hh — the competitor-style cumulative clock. */
function formatTime(ms: number): string {
  const totalHundredths = Math.max(0, Math.floor(ms / 10));
  const m = Math.floor(totalHundredths / 6000);
  const s = Math.floor((totalHundredths % 6000) / 100);
  const h = totalHundredths % 100;
  return `${m}:${String(s).padStart(2, "0")}.${String(h).padStart(2, "0")}`;
}

/* ---------------- board rendering ---------------- */

/** Terracotta hedge shades, varied deterministically per cell. */
const HEDGE_SHADES = ["#C05B33", "#B9512C", "#CB6840"];

function HedgeCell({ x, y }: { x: number; y: number }) {
  const shade = HEDGE_SHADES[(x * 7 + y * 13) % 3];
  return (
    <span
      className="block h-full w-full"
      style={{
        background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.18), rgba(255,255,255,0) 62%), ${shade}`,
      }}
    />
  );
}

function PathCell({ x, y }: { x: number; y: number }) {
  return (
    <span
      className="block h-full w-full"
      style={{
        background: (x + y) % 2 === 0 ? "#FFF9E8" : "#FDF1D3",
        boxShadow: "inset 0 0 0 1px rgba(180,120,60,0.05)",
      }}
    />
  );
}

/** A glossy coral sun coin. */
function CoinDisc() {
  return (
    <span
      className="relative flex h-full w-full items-center justify-center rounded-full"
      style={{
        background:
          "radial-gradient(circle at 34% 30%, #FFD9A0 0%, #FF8A3D 52%, #F2622E 100%)",
        boxShadow:
          "inset 0 -2px 3px rgba(120,40,0,0.35), inset 0 2px 2px rgba(255,255,255,0.55), 0 1px 3px rgba(90,40,10,0.35)",
      }}
    >
      <span className="block h-[34%] w-[34%] rounded-full bg-[#FFF3D6] opacity-90" />
    </span>
  );
}

/** The emerald player — a friendly round gardener. */
function PlayerDisc() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full drop-shadow-[0_2px_3px_rgba(0,60,30,0.45)]" aria-hidden="true">
      <circle cx="20" cy="20" r="17.5" fill="#10B981" />
      <circle cx="20" cy="20" r="17.5" fill="none" stroke="#047857" strokeWidth="2" />
      <ellipse cx="14" cy="11" rx="6" ry="3.5" fill="#A7F3D0" opacity="0.85" transform="rotate(-18 14 11)" />
      <circle cx="14" cy="18" r="4.6" fill="#fff" />
      <circle cx="26" cy="18" r="4.6" fill="#fff" />
      <circle cx="14.8" cy="18.6" r="2.3" fill="#052E22" />
      <circle cx="26.8" cy="18.6" r="2.3" fill="#052E22" />
      <path d="M13.5 26.5 Q20 31.5 26.5 26.5" fill="none" stroke="#052E22" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** The violet chaser — grumpy, and gaining on you. */
function ChaserDisc() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full drop-shadow-[0_2px_4px_rgba(60,10,90,0.5)]" aria-hidden="true">
      <circle cx="20" cy="20" r="17.5" fill="#7C3AED" />
      <circle cx="20" cy="20" r="17.5" fill="none" stroke="#4C1D95" strokeWidth="2" />
      <ellipse cx="14" cy="11" rx="6" ry="3.5" fill="#DDD6FE" opacity="0.8" transform="rotate(-18 14 11)" />
      <circle cx="14" cy="19" r="4.6" fill="#fff" />
      <circle cx="26" cy="19" r="4.6" fill="#fff" />
      <circle cx="13.2" cy="19.6" r="2.3" fill="#1E0B3B" />
      <circle cx="25.2" cy="19.6" r="2.3" fill="#1E0B3B" />
      <path d="M10.5 12.5 L17.5 14.5 M29.5 12.5 L22.5 14.5" stroke="#1E0B3B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M14.5 29 Q20 24.5 25.5 29" fill="none" stroke="#1E0B3B" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

interface Pop {
  id: number;
  x: number;
  y: number;
}

function MazeBoard({
  maze,
  coins,
  player,
  chaser,
  pops,
  slideMs,
}: {
  maze: Maze;
  coins: ReadonlySet<string>;
  player: Vec | null;
  chaser: Vec | null;
  pops: Pop[];
  slideMs: number;
}) {
  const cellW = 100 / maze.cols;
  const cellH = 100 / maze.rows;
  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl"
      style={{ aspectRatio: `${maze.cols} / ${maze.rows}` }}
      role="img"
      aria-label="Garden hedge maze"
    >
      {/* hedges + paths */}
      <div
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `repeat(${maze.cols}, minmax(0,1fr))`,
          gridTemplateRows: `repeat(${maze.rows}, minmax(0,1fr))`,
        }}
      >
        {maze.walls.map((row, y) =>
          row.map((isWall, x) =>
            isWall ? <HedgeCell key={`${x},${y}`} x={x} y={y} /> : <PathCell key={`${x},${y}`} x={x} y={y} />
          )
        )}
      </div>

      {/* coins */}
      {maze.coins.map((k) => {
        if (!coins.has(k)) return null;
        const [x, y] = k.split(",").map(Number);
        return (
          <span
            key={k}
            className="absolute"
            style={{
              left: `${(x + 0.5) * cellW}%`,
              top: `${(y + 0.5) * cellH}%`,
              width: `${cellW * 0.62}%`,
              aspectRatio: "1",
              transform: "translate(-50%, -50%)",
            }}
          >
            <CoinDisc />
          </span>
        );
      })}

      {/* coin pop bursts */}
      {pops.map((p) => (
        <span
          key={p.id}
          className="ku-anim-pop pointer-events-none absolute z-10"
          style={{
            left: `${(p.x + 0.5) * cellW}%`,
            top: `${(p.y + 0.5) * cellH}%`,
            width: `${cellW * 1.1}%`,
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
          }}
          aria-hidden="true"
        >
          <span className="block h-full w-full rounded-full border-[3px] border-[#FF8A3D] bg-[#FFD9A0]/50" />
        </span>
      ))}

      {/* chaser */}
      {chaser && (
        <span
          className="absolute z-20"
          style={{
            left: `${(chaser.x + 0.5) * cellW}%`,
            top: `${(chaser.y + 0.5) * cellH}%`,
            width: `${cellW * 0.92}%`,
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            transition: "left 140ms linear, top 140ms linear",
          }}
        >
          <span className="absolute -inset-1 animate-pulse rounded-full border-2 border-[#7C3AED]/50" aria-hidden="true" />
          <ChaserDisc />
        </span>
      )}

      {/* player */}
      {player && (
        <span
          className="absolute z-30"
          style={{
            left: `${(player.x + 0.5) * cellW}%`,
            top: `${(player.y + 0.5) * cellH}%`,
            width: `${cellW * 0.92}%`,
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            transition: `left ${slideMs}ms ease-in-out, top ${slideMs}ms ease-in-out`,
          }}
        >
          <PlayerDisc />
        </span>
      )}
    </div>
  );
}

/* ---------------- game ---------------- */

interface TrailEntry {
  x: number;
  y: number;
  /** run-clock ms when the player occupied this cell */
  t: number;
}

function CoinMazeInner() {
  const { play } = useGameSound();
  const [phase, setPhase] = useState<Phase>("ready");
  const [mazes, setMazes] = useState<Maze[] | null>(null);
  const [stageIdx, setStageIdx] = useState(0);
  const [player, setPlayer] = useState<Vec>({ x: 1, y: 1 });
  const [coinsLeft, setCoinsLeft] = useState<ReadonlySet<string>>(new Set());
  const [chaserPos, setChaserPos] = useState<Vec | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const [bestMs, setBestMs] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [slideMs, setSlideMs] = useState(150);
  const [countdown, setCountdown] = useState(3);
  /* Fun pass: per-stage splits, chaser proximity, catches count. */
  const [stageTimes, setStageTimes] = useState<number[]>([]);
  const [lastStageMs, setLastStageMs] = useState(0);
  const [chaserGap, setChaserGap] = useState<number | null>(null);
  const [chaserLoose, setChaserLoose] = useState(false);
  const [catches, setCatches] = useState(0);
  const stageStartMsRef = useRef(0);
  // H11 + M36: pause — freezes the cumulative clock AND the chaser.
  // The clock is run-clock time (nowMs), so freezing nowMs freezes
  // both. `pauseReason` tells the overlay what happened.
  const [paused, setPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState<"caught" | "manual" | null>(null);

  const startAtRef = useRef(0);
  const pausedRef = useRef(false);
  // performance.now() at the moment the pause began — nowMs() returns
  // this frozen value while paused.
  const pauseStartedAtRef = useRef(0);
  const trailRef = useRef<TrailEntry[]>([]);
  const slidingRef = useRef(false);
  const chaserLooseRef = useRef(false);
  const toastTimeoutRef = useRef<number | null>(null);
  const popIdRef = useRef(0);
  const toastIdRef = useRef(0);

  // Ref mirrors so timers / intervals always see fresh values.
  const phaseRef = useRef(phase);
  const stageIdxRef = useRef(stageIdx);
  const mazesRef = useRef(mazes);
  const playerRef = useRef(player);
  const chaserRef = useRef(chaserPos);
  useEffect(() => {
    phaseRef.current = phase;
    stageIdxRef.current = stageIdx;
    mazesRef.current = mazes;
    playerRef.current = player;
    chaserRef.current = chaserPos;
  }, [phase, stageIdx, mazes, player, chaserPos]);

  // A fixed-seed maze behind the ready screen, purely decorative.
  const demoMaze = useMemo(
    () => generateMaze(STAGES[0], mulberry32(seedFromString("coin-maze:demo"))),
    []
  );
  const demoCoins = useMemo(() => new Set(demoMaze.coins), [demoMaze]);

  useEffect(() => {
    setBestMs(readJSON<number | null>(BEST_KEY, null));
  }, []);

  // Run-clock ms. While paused it returns the frozen value, so the
  // cumulative clock, the chaser's 8s lag and the trail timestamps all
  // stop together; resuming shifts startAt by the paused duration so
  // the clock continues from exactly where it stopped.
  const nowMs = useCallback(
    () =>
      (pausedRef.current ? pauseStartedAtRef.current : performance.now()) -
      startAtRef.current,
    []
  );

  const pauseGame = useCallback((reason: "caught" | "manual") => {
    if (pausedRef.current) return;
    if (phaseRef.current !== "playing" && phaseRef.current !== "stage-complete")
      return;
    pausedRef.current = true;
    pauseStartedAtRef.current = performance.now();
    setPauseReason(reason);
    setPaused(true);
  }, []);

  const resumeGame = useCallback(() => {
    if (!pausedRef.current) return;
    startAtRef.current += performance.now() - pauseStartedAtRef.current;
    pausedRef.current = false;
    setPaused(false);
    setPauseReason(null);
  }, []);

  const showToast = useCallback((text: string) => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastIdRef.current += 1;
    setToast({ text, id: toastIdRef.current });
    toastTimeoutRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  /** (Re)start a stage: player home, coins restored, chaser reset.
   *  The clock is deliberately untouched. */
  const setupStage = useCallback(
    (maze: Maze) => {
      setPlayer(maze.start);
      playerRef.current = maze.start;
      setCoinsLeft(new Set(maze.coins));
      setChaserPos(null);
      chaserRef.current = null;
      chaserLooseRef.current = false;
      setChaserGap(null);
      setChaserLoose(false);
      slidingRef.current = false;
      setPops([]);
      setSlideMs(150);
      // Fun pass: the stage clock restarts with the stage — a catch or
      // a reset re-runs the same maze, so the split is honest.
      stageStartMsRef.current = nowMs();
      trailRef.current = [{ x: maze.start.x, y: maze.start.y, t: nowMs() }];
    },
    [nowMs]
  );

  const finishRun = useCallback(() => {
    const total = nowMs();
    setFinalMs(total);
    setElapsedMs(total);
    setTimerRunning(false);
    const prev = readJSON<number | null>(BEST_KEY, null);
    if (prev == null || total < prev) {
      writeJSON(BEST_KEY, total);
      setBestMs(total);
      setIsNewBest(true);
    } else {
      setIsNewBest(false);
    }
    play("chime");
    setPhase("finished");
  }, [nowMs, play]);

  const completeStage = useCallback(() => {
    play("good");
    // Fun pass: bank this stage's split before moving on.
    const stageMs = Math.max(0, nowMs() - stageStartMsRef.current);
    setLastStageMs(stageMs);
    setStageTimes((t) => [...t, stageMs]);
    if (stageIdxRef.current >= STAGES.length - 1) {
      finishRun();
      return;
    }
    setCountdown(3);
    setPhase("stage-complete");
  }, [finishRun, play, nowMs]);

  const caught = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const list = mazesRef.current;
    if (!list) return;
    play("bad");
    setCatches((c) => c + 1);
    // M36: the clock STOPS on a catch — the game pauses (stage
    // restarted below) and only resumes when the player taps Resume,
    // so a catch no longer silently eats the best-time chase.
    pauseGame("caught");
    showToast("Caught! The clock is stopped — resume when ready.");
    setupStage(list[stageIdxRef.current]);
  }, [play, pauseGame, setupStage, showToast]);

  const advanceStage = useCallback(() => {
    const list = mazesRef.current;
    if (!list) return;
    const next = stageIdxRef.current + 1;
    if (next >= list.length) return;
    setStageIdx(next);
    stageIdxRef.current = next;
    setupStage(list[next]);
    setPhase("playing");
  }, [setupStage]);

  const startRun = useCallback(() => {
    // One seed per run: all three mazes are fixed for the run, so a
    // stage restarts with the same layout after a catch.
    const runSeed = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    const generated = STAGES.map((cfg, i) =>
      generateMaze(cfg, mulberry32(seedFromString(`coin-maze:${runSeed}:stage${i}`)))
    );
    startAtRef.current = performance.now();
    setMazes(generated);
    mazesRef.current = generated;
    setStageIdx(0);
    stageIdxRef.current = 0;
    setElapsedMs(0);
    setFinalMs(0);
    setIsNewBest(false);
    setStageTimes([]);
    setLastStageMs(0);
    setCatches(0);
    setChaserGap(null);
    setChaserLoose(false);
    setTimerRunning(true);
    pausedRef.current = false;
    setPaused(false);
    setPauseReason(null);
    setupStage(generated[0]);
    setPhase("playing");
    play("pop");
  }, [play, setupStage]);

  const resetStage = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const list = mazesRef.current;
    if (!list) return;
    play("click");
    showToast("Stage reset — the clock keeps running.");
    setupStage(list[stageIdxRef.current]);
  }, [play, setupStage, showToast]);

  const trySlide = useCallback(
    (dirKey: DirKey) => {
      if (pausedRef.current) return; // frozen while paused
      if (phase !== "playing" || !mazes) return;
      if (slidingRef.current) return;
      const maze = mazes[stageIdx];
      const { end, path } = slideFrom(maze, player, DIRS[dirKey]);
      if (path.length === 0) return; // pressed into a hedge — nothing happens
      slidingRef.current = true;
      const duration = Math.min(520, 110 + path.length * 42);
      const t0 = nowMs();
      for (let i = 0; i < path.length; i++) {
        trailRef.current.push({
          x: path[i].x,
          y: path[i].y,
          t: t0 + ((i + 1) / path.length) * duration,
        });
      }
      const hitCoins = path
        .map((c) => keyOf(c.x, c.y))
        .filter((k) => coinsLeft.has(k));
      let coinsAfter = coinsLeft.size;
      if (hitCoins.length > 0) {
        const next = new Set(coinsLeft);
        hitCoins.forEach((k) => next.delete(k));
        coinsAfter = next.size;
        setCoinsLeft(next);
        // Fun pass: the last coin is the rush — call it out.
        if (coinsAfter === 1) showToast("Last coin!");
        const newPops: Pop[] = hitCoins.map((k) => {
          const [x, y] = k.split(",").map(Number);
          popIdRef.current += 1;
          return { id: popIdRef.current, x, y };
        });
        setPops((p) => [...p.slice(-11), ...newPops]);
        const ids = new Set(newPops.map((p) => p.id));
        window.setTimeout(
          () => setPops((p) => p.filter((pp) => !ids.has(pp.id))),
          450
        );
        play("coin");
      } else {
        play("swoosh");
      }
      // Sliding through the chaser's cell counts as being caught.
      const chaser = chaserPos;
      const hitChaser =
        !!chaser && path.some((c) => c.x === chaser.x && c.y === chaser.y);
      setSlideMs(duration);
      setPlayer(end);
      window.setTimeout(() => {
        slidingRef.current = false;
        if (hitChaser) {
          caught();
          return;
        }
        if (coinsAfter === 0) completeStage();
      }, duration + 20);
    },
    [phase, mazes, stageIdx, player, coinsLeft, chaserPos, nowMs, play, caught, completeStage, showToast]
  );

  // Refs for the stable keyboard listener.
  const trySlideRef = useRef(trySlide);
  trySlideRef.current = trySlide;
  // M35: swipe start point — a swipe on the board slides like the D-pad.
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const startRunRef = useRef(startRun);
  startRunRef.current = startRun;
  const resumeGameRef = useRef(resumeGame);
  resumeGameRef.current = resumeGame;
  const pauseGameRef = useRef(pauseGame);
  pauseGameRef.current = pauseGame;

  // Keyboard: arrows + WASD slide; Enter/Space starts a run.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // H11: while paused, Enter/Space resumes; movement is ignored.
      if (pausedRef.current) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          resumeGameRef.current();
        }
        return;
      }
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (phaseRef.current === "playing" || phaseRef.current === "stage-complete") {
          e.preventDefault();
          pauseGameRef.current("manual");
          return;
        }
      }
      if (phaseRef.current === "playing") {
        const map: Record<string, DirKey> = {
          ArrowUp: "up",
          w: "up",
          W: "up",
          ArrowDown: "down",
          s: "down",
          S: "down",
          ArrowLeft: "left",
          a: "left",
          A: "left",
          ArrowRight: "right",
          d: "right",
          D: "right",
        };
        const dir = map[e.key];
        if (dir) {
          e.preventDefault();
          trySlideRef.current(dir);
        }
      } else if (
        (phaseRef.current === "ready" || phaseRef.current === "finished") &&
        (e.key === "Enter" || e.key === " ")
      ) {
        e.preventDefault();
        startRunRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Cumulative clock — runs from Play through every stage and
  // interstitial, and only stops on the finished screen or while
  // paused (M36: a catch pauses it; H11: hiding the tab pauses it).
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedMs(nowMs()), 47);
    return () => window.clearInterval(id);
  }, [timerRunning, nowMs]);

  // The chaser replays the player's recorded route with an 8-second
  // lag. It only exists once the player has actually moved — a
  // player who never leaves the start is never caught.
  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => {
      if (pausedRef.current) return; // frozen while paused
      const trail = trailRef.current;
      if (trail.length < 2) return;
      const target = nowMs() - CHASER_LAG_MS;
      let idx = -1;
      for (let i = trail.length - 1; i >= 0; i--) {
        if (trail[i].t <= target) {
          idx = i;
          break;
        }
      }
      if (idx < 0) return; // the lag window hasn't opened yet
      const pos = trail[idx];
      // Fun pass: how many trail cells behind the player the chaser
      // sits — the live tension meter. The gap shrinks whenever the
      // player stops to think, which is exactly the danger.
      setChaserGap(trail.length - 1 - idx);
      if (!chaserLooseRef.current) {
        chaserLooseRef.current = true;
        setChaserLoose(true);
        showToast("The chaser is loose — keep moving!");
        play("tick");
      }
      setChaserPos({ x: pos.x, y: pos.y });
      if (
        !slidingRef.current &&
        pos.x === playerRef.current.x &&
        pos.y === playerRef.current.y
      ) {
        caught();
      }
    }, 90);
    return () => window.clearInterval(id);
  }, [phase, nowMs, play, showToast, caught]);

  // Stage-complete interstitial auto-advances after 3 seconds
  // (frozen while paused).
  useEffect(() => {
    if (phase !== "stage-complete") return;
    if (paused) return;
    if (countdown <= 0) {
      advanceStage();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, countdown, advanceStage, paused]);

  const maze = mazes?.[stageIdx] ?? null;
  const stage = STAGES[stageIdx];
  const collected = maze ? maze.totalCoins - coinsLeft.size : 0;
  const inRun = phase === "playing" || phase === "stage-complete";

  // H11: hiding the tab mid-run pauses the clock and the chaser; the
  // run only resumes when the player taps Resume (or Enter/Space).
  useVisibilityPause(inRun, () => pauseGame("manual"));
  const shareText = `🪙 Coin Maze — I cleared all 3 garden mazes in ${formatTime(finalMs)}${isNewBest ? " — a new personal best!" : bestMs != null ? ` (best: ${formatTime(bestMs)})` : ""}\n🟩🟩🟩\nCan you outrun the chaser? Play: ${SITE_URL}/coin-maze`;

  return (
    <section
      className="relative w-full bg-[#FDF6E3]"
      style={{ minHeight: "max(560px, calc(100vh - 76px))" }}
      aria-label="Coin Maze game"
    >
      {/* soft garden backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(520px 260px at 12% 8%, rgba(255,180,110,0.25), transparent 70%), radial-gradient(560px 300px at 88% 20%, rgba(16,185,129,0.12), transparent 70%), radial-gradient(700px 380px at 50% 110%, rgba(192,91,51,0.14), transparent 70%)",
        }}
      />
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-6 sm:py-8">
        <h2 className="font-game-ui text-[34px] font-black tracking-tight text-[#5B2E1E]">
          Coin Maze
        </h2>
        <p className="mt-1 text-center font-game-ui text-[15px] font-semibold text-[#8A5A3B]">
          Slide through the hedge maze, gather every sun coin — and don&apos;t let the
          chaser catch up.
        </p>

        {/* HUD */}
        {inRun && maze && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl border border-[#E8C9A8] bg-white/80 px-4 shadow-sm">
              <span className="font-game-ui text-[15px] font-black leading-none text-[#5B2E1E]">
                {stageIdx + 1} / 3 · {stage.name}
              </span>
              <span className="mt-1 font-game-ui text-[10px] font-extrabold tracking-[0.18em] text-[#B07B4F]">
                STAGE
              </span>
            </span>
            <span className="inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl border border-[#E8C9A8] bg-white/80 px-4 shadow-sm">
              <span className="font-game-ui text-[19px] font-black leading-none tabular-nums text-[#C05B33]">
                {formatTime(elapsedMs)}
              </span>
              <span className="mt-1 font-game-ui text-[10px] font-extrabold tracking-[0.18em] text-[#B07B4F]">
                TIME
              </span>
            </span>
            <span className="inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl border border-[#E8C9A8] bg-white/80 px-4 shadow-sm">
              <span className="font-game-ui text-[19px] font-black leading-none tabular-nums text-[#D96C2B]">
                {collected} / {maze.totalCoins}
              </span>
              <span className="mt-1 font-game-ui text-[10px] font-extrabold tracking-[0.18em] text-[#B07B4F]">
                COINS
              </span>
            </span>
            {/* Fun pass: live chaser distance — the tension meter. */}
            {chaserLoose && chaserGap != null && (
              <span
                className={`inline-flex h-12 min-w-[104px] flex-col items-center justify-center rounded-2xl border px-4 shadow-sm ${
                  chaserGap <= 12
                    ? "animate-pulse border-[#DC2626] bg-[#FEE2E2]"
                    : chaserGap <= 30
                      ? "border-[#D97706] bg-[#FEF3C7]"
                      : "border-[#E8C9A8] bg-white/80"
                }`}
                role="status"
                aria-label={`Chaser ${chaserGap} steps behind you`}
              >
                <span
                  className={`font-game-ui text-[19px] font-black leading-none tabular-nums ${
                    chaserGap <= 12
                      ? "text-[#DC2626]"
                      : chaserGap <= 30
                        ? "text-[#B45309]"
                        : "text-[#15803D]"
                  }`}
                >
                  {chaserGap <= 12 ? "⚠ " : ""}{chaserGap} behind
                </span>
                <span className="mt-1 font-game-ui text-[10px] font-extrabold tracking-[0.18em] text-[#B07B4F]">
                  CHASER
                </span>
              </span>
            )}
            {/* H14: mute — this game plays sounds but had no mute control. */}
            <SoundButton clean />
          </div>
        )}

        {/* board card */}
        <div className="relative mt-4 w-full max-w-[560px] rounded-[26px] border-2 border-[#D9A06A] bg-[#FFFDF6] p-3 shadow-[0_18px_40px_-18px_rgba(91,46,30,0.45)] sm:p-4">
          {/* toast */}
          {toast && (
            <div
              key={toast.id}
              className="ku-anim-fade-up absolute left-1/2 top-5 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#5B2E1E]/95 px-5 py-2 font-game-ui text-sm font-extrabold text-white shadow-xl"
              role="status"
            >
              {toast.text}
            </div>
          )}

          {phase === "ready" && (
            <div className="relative">
              <div className="pointer-events-none opacity-40" aria-hidden="true">
                <MazeBoard
                  maze={demoMaze}
                  coins={demoCoins}
                  player={demoMaze.start}
                  chaser={null}
                  pops={[]}
                  slideMs={150}
                />
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl bg-[#FDF6E3]/60 px-6 text-center backdrop-blur-[2px]">
                <p className="max-w-sm font-game-ui text-[16px] font-bold leading-relaxed text-[#5B2E1E]">
                  One press slides you along a whole corridor until a hedge stops you.
                  Collect every sun coin — the chaser follows your exact route, eight
                  seconds behind.
                </p>
                <button
                  type="button"
                  onClick={startRun}
                  className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-gradient-to-b from-[#E06A3A] to-[#C05B33] px-10 font-game-ui text-[16px] font-extrabold tracking-wide text-white shadow-[0_10px_24px_rgba(192,91,51,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  ▶&nbsp; Play
                </button>
                <p className="font-game-ui text-xs font-bold text-[#8A5A3B]">
                  Arrow keys, WASD, swipe, or the pad below · 3 stages · one clock
                  {bestMs != null && (
                    <>
                      {" · "}
                      best time {formatTime(bestMs)}
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {inRun && maze && (
            <div
              className="relative touch-none select-none"
              onTouchStart={(e) => {
                const t = e.changedTouches[0];
                touchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const start = touchStartRef.current;
                touchStartRef.current = null;
                if (!start) return;
                const t = e.changedTouches[0];
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                const ax = Math.abs(dx);
                const ay = Math.abs(dy);
                // M35: a swipe slides like the D-pad/arrow keys; a short
                // tap does nothing. trySlide already guards paused /
                // non-playing phases. touch-none above keeps the swipe
                // from scrolling the page while it starts on the board;
                // scrolling from anywhere outside the board is untouched.
                if (Math.max(ax, ay) < 24) return;
                trySlideRef.current(
                  ax > ay ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
                );
              }}
            >
              <MazeBoard
                maze={maze}
                coins={coinsLeft}
                player={player}
                chaser={chaserPos}
                pops={pops}
                slideMs={slideMs}
              />
              {phase === "stage-complete" && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#FDF6E3]/85 px-6 text-center backdrop-blur-[2px]">
                  <p className="ku-anim-pop font-game-ui text-[26px] font-black text-[#5B2E1E]">
                    Stage {stageIdx + 1} Complete!
                  </p>
                  <p className="font-game-ui text-[15px] font-bold text-[#8A5A3B]">
                    Every coin collected · {stage.name} in {formatTime(lastStageMs)} · total {formatTime(elapsedMs)}
                  </p>
                  <button
                    type="button"
                    onClick={advanceStage}
                    className="mt-1 inline-flex min-h-[50px] items-center justify-center rounded-full bg-gradient-to-b from-[#E06A3A] to-[#C05B33] px-8 font-game-ui text-[15px] font-extrabold text-white shadow-[0_10px_24px_rgba(192,91,51,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
                  >
                    Continue to Stage {stageIdx + 2} ›
                  </button>
                  <p className="font-game-ui text-xs font-bold text-[#B07B4F]">
                    Continuing in {countdown}… (the clock keeps running)
                  </p>
                </div>
              )}
            </div>
          )}

          {phase === "finished" && (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-4 px-4 py-8 text-center">
              <p className="ku-anim-pop font-game-ui text-[26px] font-black text-[#5B2E1E]">
                {isNewBest ? "🏆 New best time!" : "Maze cleared!"}
              </p>
              <p className="font-game-ui text-[52px] font-black leading-none tabular-nums text-[#C05B33]">
                {formatTime(finalMs)}
              </p>
              <p className="font-game-ui text-sm font-bold text-[#8A5A3B]">
                All 3 stages · {STAGES.reduce((n, s, i) => n + (mazes?.[i]?.totalCoins ?? 0), 0)} coins
                {catches > 0 && (
                  <>
                    {" · "}
                    caught {catches}×
                  </>
                )}
                {bestMs != null && (
                  <>
                    {" · "}
                    best time {formatTime(bestMs)}
                  </>
                )}
              </p>
              {stageTimes.length > 0 && (
                <p className="font-game-ui text-xs font-bold text-[#B07B4F]">
                  {stageTimes.map((t, i) => `Stage ${i + 1}: ${formatTime(t)}`).join(" · ")}
                </p>
              )}
              <div className="mt-1 w-full max-w-md text-left">
                <ShareBox text={shareText} label="Share your time" />
              </div>
              <button
                type="button"
                onClick={startRun}
                className="mt-2 inline-flex min-h-[54px] items-center justify-center rounded-full bg-gradient-to-b from-[#E06A3A] to-[#C05B33] px-10 font-game-ui text-[16px] font-extrabold text-white shadow-[0_10px_24px_rgba(192,91,51,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
              >
                ▶&nbsp; Play again — new mazes
              </button>
              <p className="font-game-ui text-xs font-bold text-[#B07B4F]">
                Every run grows three fresh mazes — no two games are alike.
              </p>
            </div>
          )}
        </div>

        {/* controls */}
        {inRun && (
          <>
            <div
              className="mt-5 grid grid-cols-3 gap-2"
              role="group"
              aria-label="Move"
            >
              <span />
              <button
                type="button"
                aria-label="Slide up"
                onPointerDown={() => trySlide("up")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C9A8] bg-white/90 font-game-ui text-lg font-black text-[#C05B33] shadow-sm transition-all hover:bg-white active:scale-90"
              >
                ↑
              </button>
              <span />
              <button
                type="button"
                aria-label="Slide left"
                onPointerDown={() => trySlide("left")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C9A8] bg-white/90 font-game-ui text-lg font-black text-[#C05B33] shadow-sm transition-all hover:bg-white active:scale-90"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Slide down"
                onPointerDown={() => trySlide("down")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C9A8] bg-white/90 font-game-ui text-lg font-black text-[#C05B33] shadow-sm transition-all hover:bg-white active:scale-90"
              >
                ↓
              </button>
              <button
                type="button"
                aria-label="Slide right"
                onPointerDown={() => trySlide("right")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C9A8] bg-white/90 font-game-ui text-lg font-black text-[#C05B33] shadow-sm transition-all hover:bg-white active:scale-90"
              >
                →
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={resetStage}
                className="inline-flex min-h-[42px] items-center justify-center rounded-full border-2 border-[#D9A06A] bg-white/80 px-6 font-game-ui text-[13px] font-extrabold text-[#8A5A3B] transition-all hover:bg-white active:scale-95"
              >
                Reset stage
              </button>
              {!paused && (
                <button
                  type="button"
                  onClick={() => pauseGame("manual")}
                  aria-label="Pause game"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-full border-2 border-[#D9A06A] bg-white/80 px-6 font-game-ui text-[13px] font-extrabold text-[#8A5A3B] transition-all hover:bg-white active:scale-95"
                >
                  ❚❚ Pause
                </button>
              )}
              <p className="font-game-ui text-xs font-bold text-[#B07B4F]">
                Reset restores the coins — the clock keeps running. Arrow keys
                or WASD slide too.
              </p>
            </div>
          </>
        )}

        {/* H11 + M36: paused overlay — clock and chaser frozen until Resume. */}
        {paused && inRun && (
          <div
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#FDF6E3]/95 px-6 text-center"
            role="status"
            aria-live="polite"
          >
            <p className="font-game-ui text-[26px] font-black text-[#5B2E1E]">
              ❚❚ Paused
            </p>
            <p className="max-w-sm font-game-ui text-[15px] font-bold leading-relaxed text-[#8A5A3B]">
              {pauseReason === "caught"
                ? "Caught! The stage has restarted and the clock is stopped — resume when you're ready."
                : "Take a breather — the clock and the chaser are stopped."}
            </p>
            <button
              type="button"
              onClick={resumeGame}
              className="inline-flex min-h-[54px] items-center justify-center rounded-full bg-gradient-to-b from-[#E06A3A] to-[#C05B33] px-10 font-game-ui text-[16px] font-extrabold text-white shadow-[0_10px_24px_rgba(192,91,51,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              ▶&nbsp; Resume
            </button>
            <p className="font-game-ui text-xs font-bold text-[#B07B4F]">
              or press Enter
            </p>
          </div>
        )}

        {phase === "ready" && (
          <p className="mt-5 max-w-md text-center font-game-ui text-[13px] font-semibold leading-relaxed text-[#B07B4F]">
            Tip: the chaser only follows where you have already been. Keep sliding and
            it can never catch you — stop to think for eight seconds and it will.
          </p>
        )}
      </div>
    </section>
  );
}

export function CoinMazeGame() {
  return (
    <SoundProvider>
      <CoinMazeInner />
    </SoundProvider>
  );
}
