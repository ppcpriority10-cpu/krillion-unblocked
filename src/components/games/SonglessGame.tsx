"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SONGLESS_TRACKS, TIER_NAMES, type SonglessTrack } from "@/data/songless-tracks";
import { loadBest, readJSON, saveBestIfHigher, writeJSON } from "@/lib/storage";
import { clipboardCopy } from "@/lib/share";
import { SITE } from "@/lib/site";
import { useVisibilityPause } from "@/hooks/useVisibilityPause";

/**
 * Songless — name the song from the shortest clip you dare.
 *
 * A run is 5 songs, one per familiarity tier (Easy → Brutal). Each
 * song starts with only the first 0.1s of its 30-second preview
 * unlocked. Dragging the scrubber is FREE; PLAYING a longer length
 * is what costs points — once a length has been played it is "paid
 * for" and replays free, and dragging back never refunds points.
 *
 * Audio: 30-second previews from the free iTunes Search API, fetched
 * client-side at runtime (never at build time) and cached in memory
 * + localStorage. The top iTunes hit is verified against the track's
 * title (and artist as a tiebreak) before it is accepted, so a cover
 * or a different song by the same artist never plays as the answer.
 * No audio files live in the repo. If a clip cannot be fetched, the
 * game quietly deals another song from the same tier and never
 * hard-crashes.
 *
 * CLUE-ROUND FALLBACK (v69): Songless is 100% dependent on Apple at
 * runtime, so an Apple outage, a region block or a dead network used
 * to kill the whole game. Now, after 2 consecutive NETWORK clip-load
 * failures in a run (a failed fetch that is Apple's fault or the
 * network's — not a "no matching song" miss, which still just deals
 * another song), the run switches to clue mode instead of dying: the
 * song's year, genre and title first-letters are shown, and the
 * player picks from 4 options (the song + 3 distractors from the
 * same tier, same genre first) drawn from the existing 595-track
 * bank. No new audio source, no new dependency.
 *
 * FALLBACK SCORING (fairness): a clue round is always worth LESS
 * than any correct audio guess. Audio pays 3,500 (full 30s heard)
 * to 10,000 (0.1s) per song; a clue round pays at most 2,500 for a
 * first-pick correct answer, minus 250 per wrong pick (audio wrong
 * picks cost 500), floored at 0. A skipped clue song scores 0, like
 * a skipped audio song. The UI says this in plain words on every
 * clue round — no jargon, no "fallback" talk to the player.
 *
 * LATCHING: once clue mode starts it stays on for the rest of the
 * run (and into the next run, until the sound is tried again) — the
 * game never flaps between sound and clues, and never re-pays the
 * ~26s of retries on every song while Apple is down. Each clue
 * round has a "Try sound again" button: one manual retry that, if
 * a clip loads, brings that song back to audio and unlatches the
 * run (wrong picks from the clue round don't carry over). If the
 * retry fails, the song stays a clue round. Retries are never
 * looped: fetchPreview's existing retry/backoff stays as-is, and
 * the clue round is what happens when retries are exhausted.
 *
 * Solo only, no timer, unlimited runs. A song is never dealt twice
 * until its whole tier has been played through: dealt songs are
 * remembered (localStorage, same key as before) and a tier only
 * starts a fresh cycle once every song in it has been dealt.
 */

type Phase = "ready" | "playing" | "results";
type SongPhase = "loading" | "guessing" | "revealed" | "error" | "clue";

interface PreviewInfo {
  url: string;
  artwork: string | null;
}

interface SongResult {
  track: SonglessTrack;
  heard: number; // longest length actually played, seconds (0 for clue rounds)
  wrong: number;
  score: number;
  skipped: boolean;
  clue: boolean; // true when this song was answered as a clue round
}

const CLIP_SECONDS = 30;
const START_SECONDS = 0.1;
const SONGS_PER_RUN = 5;
const MAX_SCORE = 50000;
const WRONG_GUESS_PENALTY = 500;
/* Clue-round fallback (v69) — see the header comment. A clue-round
   correct answer is deliberately worth less than the WORST audio
   score (3,500 for the full 30s): 2,500 on the first pick, minus
   250 per wrong pick, floored at 0. The threshold counts consecutive
   NETWORK failures only — "no matching song" misses don't count. */
const FALLBACK_FAILURE_THRESHOLD = 2;
const FALLBACK_CORRECT_SCORE = 2500;
const FALLBACK_WRONG_PENALTY = 250;
const FALLBACK_OPTION_COUNT = 4;
const RECENT_KEY = "krillion:songless:recent";
const PREVIEW_CACHE_KEY = "krillion:songless:previews";
/* Fun pass: a "blip" is naming the song from the 0.1s start clip —
   the hardest thing in the game. Lifetime blips are remembered on
   the device and shown on the ready screen. Scoring is untouched. */
const BLIPS_KEY = "krillion:songless:blips";
/* The recent list holds the whole library, so a song can only repeat
   once its tier is exhausted (see pruneExhaustedTiers below) — never
   just because the window slid past it. */
const RECENT_KEEP = SONGLESS_TRACKS.length;
const QUICK_JUMPS = [0.1, 0.5, 1, 3];

/* Score anchors — the value falls on a logarithmic curve through
   these points (interpolated linearly in log-seconds between them),
   steepest at the start: 0.1s is worth 10,000, the full 30s 3,500. */
const SCORE_ANCHORS: Array<[number, number]> = [
  [0.1, 10000],
  [0.5, 7388],
  [1, 6417],
  [3, 5093],
  [10, 4006],
  [30, 3500],
];

function valueFor(seconds: number): number {
  const s = Math.min(CLIP_SECONDS, Math.max(START_SECONDS, seconds));
  for (let i = 0; i < SCORE_ANCHORS.length - 1; i++) {
    const [s0, v0] = SCORE_ANCHORS[i];
    const [s1, v1] = SCORE_ANCHORS[i + 1];
    if (s <= s1) {
      const t = (Math.log(s) - Math.log(s0)) / (Math.log(s1) - Math.log(s0));
      return Math.round(v0 + (v1 - v0) * t);
    }
  }
  return 3500;
}

function runTitle(total: number): string {
  if (total >= 45000) return "Music Genius";
  if (total >= 35000) return "Music Expert";
  if (total >= 25000) return "Music Buff";
  if (total >= 15000) return "Radio Regular";
  if (total > 0) return "Shower Singer";
  return "Silence Enjoyer";
}

/** A song counts as "clean" when it was answered right, first guess, no skip. */
function isClean(r: SongResult): boolean {
  return !r.skipped && r.wrong === 0;
}

/** Trailing run of clean songs. */
function trailingClean(rs: SongResult[]): number {
  let n = 0;
  for (let i = rs.length - 1; i >= 0; i--) {
    if (isClean(rs[i])) n++;
    else break;
  }
  return n;
}

/** Longest run of clean songs anywhere in the list. */
function longestClean(rs: SongResult[]): number {
  let best = 0;
  let cur = 0;
  for (const r of rs) {
    cur = isClean(r) ? cur + 1 : 0;
    if (cur > best) best = cur;
  }
  return best;
}

/** "0.10s" under one second, "3.0s" above. */
function formatLen(seconds: number): string {
  return seconds < 1 ? `${seconds.toFixed(2)}s` : `${seconds.toFixed(1)}s`;
}

/** Accent- and punctuation-insensitive match text for the search box. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ---------- iTunes preview lookup (client-side, cached) ---------- */

/* M18: the preview cache is per-component (a ref) now, not module-level
   mutable state — two Songless mounts no longer share one cache. */
type PreviewCache = {
  previews: Map<string, PreviewInfo>;
  misses: Set<string>;
};

function readPreviewCache(): Record<string, PreviewInfo> {
  return readJSON<Record<string, PreviewInfo>>(PREVIEW_CACHE_KEY, {});
}

function writePreviewCacheEntry(id: string, info: PreviewInfo): void {
  const cache = readPreviewCache();
  cache[id] = info;
  const keys = Object.keys(cache);
  if (keys.length > 200) delete cache[keys[0]]; // keep the cache small
  writeJSON(PREVIEW_CACHE_KEY, cache);
}

/* What a preview lookup came back with. The distinction matters
   for the clue-round fallback: "network" means Apple or the
   connection failed (counts toward the fallback threshold),
   "miss" means the lookup worked but no clip matched this track
   (a per-track problem — the game just deals another song). */
interface PreviewResult {
  info: PreviewInfo | null;
  kind: "ok" | "miss" | "network";
}

async function fetchPreview(
  track: SonglessTrack,
  cache: PreviewCache,
): Promise<PreviewResult> {
  const cached = cache.previews.get(track.id);
  if (cached) return { info: cached, kind: "ok" };
  if (cache.misses.has(track.id)) return { info: null, kind: "miss" };
  const disk = readPreviewCache()[track.id];
  if (disk?.url) {
    cache.previews.set(track.id, disk);
    return { info: disk, kind: "ok" };
  }
  /* H17: retry with backoff on retryable failures. Apple's 429
     rate-limiting was already observed during verification, and the
     old single-shot 9s fetch meant a bad stretch cost up to 54s
     before the error UI. Now: at most 2 attempts per track — the
     first with the 9s timeout, the retry with a shorter 3.5s timeout
     (once a miss is established, waiting the full 9s again buys
     nothing) and a ~600ms backoff between them. Only 429/5xx and
     network errors retry; a 4xx or a no-title-match is a real miss
     and returns immediately. Worst case per track is now ~13s. */
  const timeoutsMs = [9000, 3500];
  for (let attempt = 0; attempt < timeoutsMs.length; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => window.setTimeout(r, 600 * attempt));
    }
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), timeoutsMs[attempt]);
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(
          `${track.artist} ${track.title}`
        )}&media=music&entity=song&limit=5`,
        { signal: ctrl.signal }
      );
      window.clearTimeout(timer);
      if (!res.ok) {
        // 429 / 5xx: retryable — loop around for the next attempt.
        if (res.status === 429 || res.status >= 500) continue;
        return { info: null, kind: "miss" }; // other 4xx: a real failure, not worth retrying
      }
    const json = (await res.json()) as {
      results?: Array<{
        trackName?: string;
        artistName?: string;
        previewUrl?: string;
        artworkUrl100?: string;
      }>;
    };
    const results = json?.results ?? [];
    /* iTunes ranks by relevance, not exactness — the top hit can be
       a cover, a live cut or a different song by the same artist.
       Score the top 5 and take the best title match (exact beats a
       "Remastered"-style suffix; the artist breaks ties). No title
       match at all means the wrong song would play, so treat it as
       a miss and let the caller deal another song instead. */
    const wantTitle = norm(track.title);
    const wantArtist = norm(track.artist);
    let bestHit: (typeof results)[number] | null = null;
    let bestScore = -1;
    for (const hit of results) {
      if (!hit?.previewUrl || typeof hit.trackName !== "string") continue;
      const hitTitle = norm(hit.trackName);
      let score = -1;
      if (hitTitle === wantTitle) score = 2;
      else if (hitTitle.startsWith(wantTitle)) score = 1;
      else if (wantTitle.startsWith(hitTitle) && hitTitle.length >= 4) score = 1;
      if (score < 0) continue;
      const hitArtist = norm(hit.artistName ?? "");
      if (
        hitArtist &&
        (hitArtist.includes(wantArtist) || wantArtist.includes(hitArtist))
      ) {
        score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestHit = hit;
      }
    }
    if (!bestHit?.previewUrl) {
      cache.misses.add(track.id);
      return { info: null, kind: "miss" };
    }
    const artwork =
      typeof bestHit.artworkUrl100 === "string"
        ? bestHit.artworkUrl100.replace("100x100bb.jpg", "600x600bb.jpg")
        : null;
      const info: PreviewInfo = { url: bestHit.previewUrl, artwork };
      cache.previews.set(track.id, info);
      writePreviewCacheEntry(track.id, info);
      return { info, kind: "ok" };
    } catch {
      // offline / timeout / API unreachable — retry once (above), then
      // give up and let the caller deal another song.
      continue;
    }
  }
  // Retries exhausted on a network / rate-limit / server failure.
  return { info: null, kind: "network" };
}

/* ---------- dealing ---------- */

function dealSong(tier: number, exclude: Set<string>, recent: string[]): SonglessTrack | null {
  const pool = SONGLESS_TRACKS.filter((t) => t.tier === tier && !exclude.has(t.id));
  if (pool.length === 0) return null;
  const fresh = pool.filter((t) => !recent.includes(t.id));
  const pickFrom = fresh.length > 0 ? fresh : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

function dealRun(recent: string[]): SonglessTrack[] {
  const used = new Set<string>();
  const run: SonglessTrack[] = [];
  for (let tier = 1; tier <= SONGS_PER_RUN; tier++) {
    const pick = dealSong(tier, used, recent);
    if (!pick) continue;
    used.add(pick.id);
    run.push(pick);
  }
  return run;
}

/* A tier whose every song has been dealt is exhausted: drop that
   tier's ids from recent so the tier starts a fresh cycle. Without
   this, dealSong's "fresh pool empty → fall back to the whole pool"
   would repeat a song from an exhausted tier while other tiers
   still had unplayed songs — and a too-short recent window would
   let a song repeat before its tier was played through. */
function pruneExhaustedTiers(recent: string[]): string[] {
  const recentSet = new Set(recent);
  const exhausted = new Set<string>();
  for (let tier = 1; tier <= SONGS_PER_RUN; tier++) {
    const ids = SONGLESS_TRACKS.filter((t) => t.tier === tier).map((t) => t.id);
    if (ids.length > 0 && ids.every((id) => recentSet.has(id))) {
      ids.forEach((id) => exhausted.add(id));
    }
  }
  if (exhausted.size === 0) return recent;
  return recent.filter((id) => !exhausted.has(id));
}

/** Dealt-song history (same localStorage key as before), with any
    exhausted tier reset so it can start a fresh cycle. */
function readRecent(): string[] {
  return pruneExhaustedTiers(readJSON<string[]>(RECENT_KEY, []));
}

/* ---------- clue-round fallback (v69) ---------- */

/** Fisher–Yates shuffle (a fresh copy — never mutates the input). */
function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Title clue: first letter of each word, the rest hidden —
    "Bohemian Rhapsody" becomes "B_______  R________". Punctuation
    stays visible, letters after the first are underscores. */
function titleClue(title: string): string {
  return title
    .split(" ")
    .map((word) => {
      const chars = [...word];
      const firstIdx = chars.findIndex((c) => /[a-z0-9]/i.test(c));
      if (firstIdx < 0) return word;
      return chars
        .map((c, i) => {
          if (i < firstIdx) return c;
          if (i === firstIdx) return c.toUpperCase();
          return /[a-z0-9]/i.test(c) ? "_" : c;
        })
        .join("");
    })
    .join("  ");
}

/** Clue-round options: the correct song + distractors from the same
    tier (same genre first, so the options feel plausible), never
    another song from this run, shuffled so the answer isn't in a
    fixed spot. Drawn only from the existing 595-track bank. */
function buildClueOptions(
  track: SonglessTrack,
  excludeIds: Set<string>
): SonglessTrack[] {
  const sameTier = SONGLESS_TRACKS.filter(
    (t) => t.tier === track.tier && t.id !== track.id && !excludeIds.has(t.id)
  );
  const picks: SonglessTrack[] = [];
  for (const t of shuffled(sameTier.filter((t) => t.genre === track.genre))) {
    if (picks.length >= FALLBACK_OPTION_COUNT - 1) break;
    picks.push(t);
  }
  for (const t of shuffled(sameTier)) {
    if (picks.length >= FALLBACK_OPTION_COUNT - 1) break;
    if (!picks.includes(t)) picks.push(t);
  }
  // Last resort (a tier should never be this small): any other track.
  for (const t of shuffled(SONGLESS_TRACKS)) {
    if (picks.length >= FALLBACK_OPTION_COUNT - 1) break;
    if (t.id !== track.id && !excludeIds.has(t.id) && !picks.includes(t)) {
      picks.push(t);
    }
  }
  return shuffled([track, ...picks]);
}

/* ---------- decorative waveform bars (deterministic per track) ---------- */

function barHeights(seed: string, count: number): number[] {
  let h = 2166136261;
  for (const c of seed) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  const raw: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    h ^= h >>> 15;
    raw.push(((h >>> 0) % 1000) / 1000);
  }
  /* Smooth neighbouring bars so the shape reads like a real
     waveform — rolling phrases, not random spikes — then ease the
     edges down like a clip fading in and out. */
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(count - 1, i + 1)];
    const smooth = prev * 0.25 + raw[i] * 0.5 + next * 0.25;
    const t = i / (count - 1);
    const envelope = 0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.7 * t));
    out.push(14 + smooth * envelope * 86);
  }
  return out;
}

/* Log-scale scrubber: the first seconds get most of the bar, where
   the precision matters (0.1s vs 0.5s is a 2,600-point difference). */
function fracToLen(frac: number): number {
  const len = START_SECONDS * Math.pow(CLIP_SECONDS / START_SECONDS, frac);
  return Math.min(CLIP_SECONDS, Math.max(START_SECONDS, Math.round(len * 10) / 10));
}
function lenToFrac(len: number): number {
  return Math.log(len / START_SECONDS) / Math.log(CLIP_SECONDS / START_SECONDS);
}

export function SonglessGame({
  onBootComplete,
  startRequest,
}: {
  onBootComplete?: () => void;
  startRequest?: number;
} = {}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [best, setBest] = useState(0);
  const [run, setRun] = useState<SonglessTrack[]>([]);
  const [index, setIndex] = useState(0);
  const [songPhase, setSongPhase] = useState<SongPhase>("loading");
  const [preview, setPreview] = useState<PreviewInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [targetLen, setTargetLen] = useState(START_SECONDS);
  const [heardMax, setHeardMax] = useState(START_SECONDS);
  const [isPlaying, setIsPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(-1); // keyboard highlight in the suggestion list
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [wrongCount, setWrongCount] = useState(0);
  const [results, setResults] = useState<SongResult[]>([]);
  const [lastScore, setLastScore] = useState(0);
  const [lastSkipped, setLastSkipped] = useState(false);
  const [lastClue, setLastClue] = useState(false);
  // v69 clue-round fallback: latched on for the rest of the run
  // (and into the next run) once the clips fail — see header comment.
  const [fallbackOn, setFallbackOn] = useState(false);
  const [clueOptions, setClueOptions] = useState<SonglessTrack[]>([]);
  const [copied, setCopied] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  // Fun pass: lifetime 0.1s "blip" wins, on the device.
  const [blips, setBlips] = useState(0);
  // M22: screen-reader announcements (correct / wrong / skipped).
  const [announce, setAnnounce] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  // M18: per-mount iTunes preview cache (no module-level state).
  const previewCacheRef = useRef<PreviewCache>({
    previews: new Map(),
    misses: new Set(),
  });
  const playUntilRef = useRef(0);
  const stopTimerRef = useRef<number | null>(null);
  const loadTokenRef = useRef(0);
  // v69: consecutive NETWORK clip-load failures (reset by any clip
  // that loads). Hits FALLBACK_FAILURE_THRESHOLD → clue mode.
  const clipFailuresRef = useRef(0);
  // v69: clue mode latch — once on, the run stays in clue mode
  // until the player presses "Try sound again" (or reloads).
  const fallbackLatchedRef = useRef(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const current = run[index] ?? null;
  const total = results.reduce((sum, r) => sum + r.score, 0);
  const lastResult = results[results.length - 1] ?? null;
  // Fun pass: a "blip" is naming the song from the 0.1s start clip.
  const isBlip =
    lastResult !== null &&
    !lastResult.skipped &&
    !lastResult.clue &&
    lastResult.heard <= START_SECONDS;
  // Fun pass: first-guess streak — trailing songs answered right
  // with no wrong guess. Display only; the score is untouched.
  const cleanStreak = trailingClean(results);
  const runBestClean = longestClean(results);
  const worthNow = valueFor(heardMax);
  const worthIfPlayed = valueFor(targetLen);
  const bars = useMemo(
    () => (current ? barHeights(current.id, 64) : []),
    [current]
  );

  /* best run, loaded once on the client */
  useEffect(() => {
    setBest(loadBest("songless"));
    setBlips(readJSON<number>(BLIPS_KEY, 0));
  }, []);

  /* LCP shell handoff (see ReadyShell.tsx, round-2 audit F2): the
     page renders a static ready shell in the SSR HTML and mounts
     this game invisibly behind it. There is no async boot here — the
     game is ready as soon as its chunk loads — so `onBootComplete`
     fires on mount and the shell swaps out immediately. */
  useEffect(() => {
    onBootComplete?.();
  }, [onBootComplete]);

  /* stop the audio when the component unmounts */
  useEffect(() => {
    return () => {
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
      audioRef.current?.pause();
    };
  }, []);

  const stopAudio = useCallback(() => {
    const a = audioRef.current;
    if (a) a.pause();
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  // H11: Songless has no timer to freeze, but its clip must not keep
  // playing (and the stop-timer must not fire) while the tab is
  // hidden — pause the audio the moment the tab hides. The player
  // presses PLAY again when they come back; nothing auto-resumes.
  useVisibilityPause(phase === "playing" && songPhase === "guessing", stopAudio);

  /* ---------- loading a song's clip (with clue-round fallback) ---------- */

  /* Switch one song to clue mode and latch the run there. The song
     keeps its dealt track (same tier, same dealing) — only the way
     you answer it changes. */
  const enterClueMode = useCallback(
    (songIndex: number, runTracks: SonglessTrack[]) => {
      const track = runTracks[songIndex];
      if (!track) return;
      fallbackLatchedRef.current = true;
      setFallbackOn(true);
      setPreview(null);
      setLoadError(null);
      setClueOptions(
        buildClueOptions(track, new Set(runTracks.map((t) => t.id)))
      );
      setAnnounce(
        "The clips aren't loading right now, so this is a clue round — the year, the style and the first letters. Pick the song from the list."
      );
      setSongPhase("clue");
    },
    []
  );

  const loadSong = useCallback(
    async (songIndex: number, runTracks: SonglessTrack[]) => {
      const token = ++loadTokenRef.current;
      const base = runTracks[songIndex];
      if (!base) return;
      /* Clue mode is latched: skip the fetch entirely instead of
         re-paying ~26s of retries on every song while Apple is down.
         The player can still try the sound again from any clue
         round, which clears the latch. */
      if (fallbackLatchedRef.current) {
        enterClueMode(songIndex, runTracks);
        return;
      }
      setSongPhase("loading");
      setLoadError(null);
      setPreview(null);
      setClueOptions([]);

      const tried = new Set<string>([base.id]);
      const runIds = new Set(runTracks.map((t) => t.id));
      let candidate = base;
      // H17: show the error after ~2 failed attempts, not 6 — the old
      // loop dealt up to 6 different songs at up to 9s each (≈54s of
      // "Finding the clip…" before the error UI). Now the base song +
      // one same-tier replacement, each with its own retry inside
      // fetchPreview; worst case ≈ 2 × 13s ≈ 26s, typically far less.
      // v69: two consecutive NETWORK failures inside this loop (base
      // + replacement both unreachable) switch the song to a clue
      // round instead of the error screen — the run stays playable.
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetchPreview(candidate, previewCacheRef.current);
        if (token !== loadTokenRef.current) return; // a newer load took over
        if (res.info) {
          // A clip loaded — the outage is over (or never happened).
          clipFailuresRef.current = 0;
          if (candidate.id !== base.id) {
            const replacement = candidate;
            setRun((prev) =>
              prev.map((t, i) => (i === songIndex ? replacement : t))
            );
            // the replacement was actually played — count it as dealt
            // so it doesn't come back before its tier is exhausted
            const recent = readJSON<string[]>(RECENT_KEY, []);
            if (!recent.includes(replacement.id)) {
              writeJSON(
                RECENT_KEY,
                [replacement.id, ...recent].slice(0, RECENT_KEEP)
              );
            }
          }
          setPreview(res.info);
          setSongPhase("guessing");
          // prefetch the next song's clip while this one plays
          const next = runTracks[songIndex + 1];
          if (next) void fetchPreview(next, previewCacheRef.current);
          return;
        }
        /* Only NETWORK failures count toward the clue-round
           threshold. A "miss" (the lookup worked but no clip
           matched this track) is a per-track problem and still just
           deals another song, exactly as before. */
        if (res.kind === "network") {
          clipFailuresRef.current += 1;
          if (clipFailuresRef.current >= FALLBACK_FAILURE_THRESHOLD) {
            enterClueMode(songIndex, runTracks);
            return;
          }
        }
        const replacement = dealSong(
          candidate.tier,
          new Set([...tried, ...runIds]),
          readRecent()
        );
        if (!replacement) break;
        tried.add(replacement.id);
        candidate = replacement;
      }
      if (token !== loadTokenRef.current) return;
      setLoadError(
        "We couldn't load this song's clip — your connection may be down, or Apple may be having a moment. Try again, or skip to the next song."
      );
      setSongPhase("error");
    },
    [enterClueMode]
  );

  const resetSongState = useCallback(() => {
    stopAudio();
    setTargetLen(START_SECONDS);
    setHeardMax(START_SECONDS);
    setQuery("");
    setWrongIds([]);
    setWrongCount(0);
    setDragging(false);
  }, [stopAudio]);

  const startRun = useCallback(() => {
    const recent = readRecent();
    const dealt = dealRun(recent);
    if (dealt.length === 0) return;
    // v69: the clue-mode latch and failure count deliberately carry
    // over into a new run — if Apple was down a minute ago, the new
    // run starts as a clue round instead of burning another ~26s of
    // retries on song 1. "Try sound again" on any clue round clears
    // it; a page reload clears it too.
    // remember these songs right away, so the next run feels fresh
    // even if this one is abandoned halfway
    writeJSON(RECENT_KEY, [...dealt.map((t) => t.id), ...recent].slice(0, RECENT_KEEP));
    setRun(dealt);
    setResults([]);
    setIndex(0);
    setIsNewBest(false);
    setCopied(false);
    resetSongState();
    setPhase("playing");
    void loadSong(0, dealt);
  }, [loadSong, resetSongState]);

  /* Shell START tap that arrived before the chunk loaded: start the
     run as soon as the game is at its ready screen. */
  useEffect(() => {
    if (startRequest && phase === "ready") startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startRequest, phase]);

  /* ---------- playback ---------- */

  const playLength = useCallback(
    (len: number) => {
      const a = audioRef.current;
      if (!a || !preview) return;
      stopAudio();
      playUntilRef.current = len;
      a.currentTime = 0;
      /* Playing a length is what costs points — but only once playback
         really starts, so a blocked or broken preview never charges
         the player for audio they never heard. (If the stop timer or
         the Stop button paused it first, a.paused is true and the
         charge is skipped.) */
      void a
        .play()
        .then(() => {
          if (!a.paused) setHeardMax((h) => Math.max(h, len));
        })
        .catch(() => setIsPlaying(false));
      setIsPlaying(true);
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = window.setTimeout(() => {
        a.pause();
        setIsPlaying(false);
      }, len * 1000 + 150);
    },
    [preview, stopAudio]
  );

  /* accurate stop: pause the moment the played length is reached */
  const onTimeUpdate = useCallback(() => {
    const a = audioRef.current;
    if (a && isPlaying && a.currentTime >= playUntilRef.current) {
      a.pause();
      setIsPlaying(false);
    }
  }, [isPlaying]);

  /* ---------- scrubber ---------- */

  const lenFromPointer = useCallback((clientX: number): number | null => {
    const bar = barRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return fracToLen(frac);
  }, []);

  const onBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (songPhase !== "guessing") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    const len = lenFromPointer(e.clientX);
    if (len !== null) setTargetLen(len);
  };

  const onBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const len = lenFromPointer(e.clientX);
    if (len !== null) setTargetLen(len);
  };

  const onBarPointerUp = () => setDragging(false);

  const onBarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (songPhase !== "guessing") return;
    const step = e.shiftKey ? 1 : 0.1;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setTargetLen((l) => Math.min(CLIP_SECONDS, Math.round((l + step) * 10) / 10));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setTargetLen((l) => Math.max(START_SECONDS, Math.round((l - step) * 10) / 10));
    } else if (e.key === "Home") {
      e.preventDefault();
      setTargetLen(START_SECONDS);
    } else if (e.key === "End") {
      e.preventDefault();
      setTargetLen(CLIP_SECONDS);
    }
  };

  /* ---------- guessing ---------- */

  const suggestions = useMemo(() => {
    const q = norm(query);
    if (q.length < 2) return [];
    const scored = SONGLESS_TRACKS.filter((t) => !wrongIds.includes(t.id))
      .map((t) => {
        const title = norm(t.title);
        const artist = norm(t.artist);
        let rank = -1;
        if (title.startsWith(q)) rank = 0;
        else if (artist.startsWith(q)) rank = 1;
        else if (title.includes(q)) rank = 2;
        else if (artist.includes(q)) rank = 3;
        return { t, rank };
      })
      .filter((x) => x.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.t.title.localeCompare(b.t.title));
    return scored.slice(0, 8).map((x) => x.t);
  }, [query, wrongIds]);

  /* the list changes as you type (or after a wrong guess), so the
     keyboard highlight restarts with each new list */
  useEffect(() => {
    setActiveIdx(-1);
  }, [query, wrongIds]);

  const finishSong = useCallback(
    (score: number, skipped: boolean) => {
      if (!current) return;
      stopAudio();
      setLastScore(score);
      setLastSkipped(skipped);
      // v69: a clue-round song records heard: 0 and clue: true, so
      // the results screen and share text can say so honestly.
      const isClue = songPhase === "clue";
      setLastClue(isClue);
      // Fun pass: naming it from the 0.1s start clip is a "blip" —
      // the hardest win in the game. Count it for the lifetime total.
      if (!skipped && !isClue && heardMax <= START_SECONDS) {
        const prevBlips = readJSON<number>(BLIPS_KEY, 0);
        writeJSON(BLIPS_KEY, prevBlips + 1);
        setBlips(prevBlips + 1);
      }
      // M22: announce the outcome to screen readers.
      setAnnounce(
        skipped
          ? `Skipped — no points. The song was ${current.title} by ${current.artist}.`
          : `Correct! ${score} points. The song was ${current.title} by ${current.artist}.`,
      );
      setResults((prev) => [
        ...prev,
        {
          track: current,
          heard: isClue ? 0 : heardMax,
          wrong: wrongCount,
          score,
          skipped,
          clue: isClue,
        },
      ]);
      setSongPhase("revealed");
    },
    [current, heardMax, wrongCount, stopAudio, songPhase]
  );

  const pickSuggestion = useCallback(
    (track: SonglessTrack) => {
      if (songPhase !== "guessing" || !current) return;
      stopAudio();
      setQuery("");
      if (track.id === current.id) {
        const score = Math.max(0, valueFor(heardMax) - WRONG_GUESS_PENALTY * wrongCount);
        finishSong(score, false);
      } else {
        setWrongIds((prev) => [...prev, track.id]);
        setWrongCount((c) => c + 1);
        setAnnounce("Not that song — try again.");
        searchRef.current?.focus();
      }
    },
    [songPhase, current, heardMax, wrongCount, finishSong, stopAudio]
  );

  const skipSong = useCallback(() => {
    if (songPhase !== "guessing" && songPhase !== "clue") return;
    finishSong(0, true);
  }, [songPhase, finishSong]);

  /* v69: answering a clue round. First pick right is worth
     FALLBACK_CORRECT_SCORE (2,500 — always less than any correct
     audio guess); each wrong pick costs FALLBACK_WRONG_PENALTY
     (250), floored at 0 by Math.max. Wrong picks are struck out
     and can't be picked again, like audio wrong guesses. */
  const pickClueOption = useCallback(
    (track: SonglessTrack) => {
      if (songPhase !== "clue" || !current) return;
      if (track.id === current.id) {
        const score = Math.max(
          0,
          FALLBACK_CORRECT_SCORE - FALLBACK_WRONG_PENALTY * wrongCount
        );
        finishSong(score, false);
      } else {
        setWrongIds((prev) => [...prev, track.id]);
        setWrongCount((c) => c + 1);
        setAnnounce("Not that one — try another.");
      }
    },
    [songPhase, current, wrongCount, finishSong]
  );

  /* v69: one manual sound retry from a clue round. Clears the latch
     and the failure count and starts the song's guesses fresh (the
     clue-round wrong picks don't carry over). If the clip still
     won't load, loadSong puts the song straight back into clue
     mode — this never loops. */
  const retryAudioFromClue = useCallback(() => {
    if (!current || songPhase !== "clue") return;
    fallbackLatchedRef.current = false;
    setFallbackOn(false);
    clipFailuresRef.current = 0;
    setClueOptions([]);
    resetSongState();
    void loadSong(index, run);
  }, [current, songPhase, index, run, loadSong, resetSongState]);

  /* v69: the clip was fetched but won't play (e.g. the audio host
     is blocked even though search works). The clip is provably dead
     for this song, so go straight to a clue round instead of burning
     retries on the same URL. Only fires while guessing with a
     preview set — never on mount (no src yet) or after reveal. */
  const onAudioError = useCallback(() => {
    if (songPhase !== "guessing" || !preview) return;
    stopAudio();
    enterClueMode(index, run);
  }, [songPhase, preview, stopAudio, enterClueMode, index, run]);

  const nextSong = useCallback(() => {
    if (index + 1 >= run.length) {
      // run over — save the best run
      const finalTotal = results.reduce((sum, r) => sum + r.score, 0);
      const newBest = saveBestIfHigher("songless", finalTotal);
      setIsNewBest(finalTotal > 0 && finalTotal >= newBest && finalTotal > best);
      setBest(newBest);
      setPhase("results");
      return;
    }
    const nextIndex = index + 1;
    setIndex(nextIndex);
    resetSongState();
    void loadSong(nextIndex, run);
  }, [index, run, results, best, loadSong, resetSongState]);

  const retryLoad = useCallback(() => {
    if (!current) return;
    resetSongState();
    void loadSong(index, run);
  }, [current, index, run, loadSong, resetSongState]);

  const shareResults = useCallback(async () => {
    const finalTotal = results.reduce((sum, r) => sum + r.score, 0);
    // Spoiler-free grid, one square per song: ⬛ skipped, otherwise by
    // points (10,000 = named it in 0.1s; 3,500 = needed the full clip).
    const grid = results
      .map((r) =>
        r.skipped ? "⬛" : r.score >= 8000 ? "🟩" : r.score >= 6000 ? "🟨" : r.score >= 4000 ? "🟧" : "🟥"
      )
      .join("");
    const scores = results.map((r) => r.score.toLocaleString()).join(" / ");
    // v69: say so honestly when clue rounds were used — the score
    // was earned without hearing the clips.
    const clueCount = results.filter((r) => r.clue).length;
    const text =
      `Songless — I scored ${finalTotal.toLocaleString()} / ${MAX_SCORE.toLocaleString()} 🎵\n` +
      `${runTitle(finalTotal)}\n${grid}\n${scores}\n` +
      (clueCount > 0
        ? `🎵 ${clueCount} clue round${clueCount > 1 ? "s" : ""} — the clips wouldn't load\n`
        : "") +
      `Play free: ${SITE.url}/songless`;
    const ok = await clipboardCopy(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }, [results]);

  const wrongTracks = wrongIds
    .map((id) => SONGLESS_TRACKS.find((t) => t.id === id))
    .filter((t): t is SonglessTrack => Boolean(t));

  return (
    <section
      className="relative w-full overflow-hidden font-game-ui"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background:
          "radial-gradient(1200px 500px at 15% -10%, rgba(124,58,237,0.55), transparent 60%), radial-gradient(900px 480px at 90% 0%, rgba(219,39,119,0.4), transparent 55%), radial-gradient(1000px 600px at 50% 110%, rgba(14,116,144,0.45), transparent 60%), linear-gradient(180deg, #150826 0%, #1b0b33 45%, #0b1226 100%)",
      }}
      aria-label="Songless game"
    >
      {/* M22: polite live region — announces correct / wrong / skipped
          to screen readers (visually hidden). */}
      <p aria-live="polite" role="status" className="sr-only">
        {announce}
      </p>

      {/* decorative music notes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="absolute left-[6%] top-[12%] text-[64px] text-white/[0.05]">♪</span>
        <span className="absolute right-[8%] top-[22%] text-[96px] text-white/[0.04]">♫</span>
        <span className="absolute bottom-[10%] left-[12%] text-[80px] text-white/[0.04]">♬</span>
        <span className="absolute bottom-[24%] right-[5%] text-[56px] text-white/[0.05]">♪</span>
      </div>

      {/* the one audio element — src swaps per song */}
      <audio
        ref={audioRef}
        src={preview?.url ?? undefined}
        preload="auto"
        onTimeUpdate={onTimeUpdate}
        onError={onAudioError}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="relative z-10 mx-auto flex min-h-[max(560px,calc(100vh-76px))] w-full max-w-2xl flex-col px-4 py-6 sm:px-6">
        {/* ---------- HUD ---------- */}
        <div className="flex items-center justify-between gap-2">
          <span className="game-glass inline-flex h-10 items-center rounded-full px-4 text-[11px] font-bold tracking-[0.15em] text-white/70">
            SONGLESS
          </span>
          <span className="game-glass inline-flex h-10 items-center gap-2 rounded-full px-4 text-[11px] font-bold tracking-[0.1em] text-white/80">
            BEST <span className="text-[#FFD98A]">{best.toLocaleString()}</span>
          </span>
        </div>

        {/* ---------- ready screen ---------- */}
        {phase === "ready" && (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <p className="text-[64px] leading-none" aria-hidden="true">
              <span className="inline-block animate-[bounce_2.4s_ease-in-out_infinite]">🎧</span>
            </p>
            <h2 className="game-logo mt-4 font-black text-white">Songless</h2>
            <p className="mt-3 text-[12px] font-extrabold tracking-[0.3em] text-[#FFD98A]">
              NAME IT FROM A BLIP
            </p>
            <div className="game-glass mx-auto mt-6 max-w-md rounded-2xl px-5 py-4 text-left text-[14px] font-semibold leading-relaxed text-white/90">
              <p>
                Five songs. Each one starts with just{" "}
                <strong className="text-[#FFD98A]">0.1 seconds</strong> of audio — worth{" "}
                <strong className="text-[#FFD98A]">10,000 points</strong> if you name it
                from that alone.
              </p>
              <p className="mt-2">
                Drag the scrubber for free, but every second you actually{" "}
                <em>play</em> costs points. A wrong guess costs 500. No timer, no
                daily limit — play as many runs as you like.
              </p>
              <p className="mt-2">
                If the clips won&apos;t load, you&apos;ll get a clue round
                instead — the year, the style and the first letters, worth
                up to 2,500 points a song. The game never just stops.
              </p>
            </div>
            {best > 0 && (
              <p className="mt-4 rounded-full bg-white/10 px-4 py-1.5 text-[12px] font-bold tracking-[0.1em] text-white/80">
                YOUR BEST RUN: <span className="text-[#FFD98A]">{best.toLocaleString()}</span> / 50,000
              </p>
            )}
            {blips > 0 && (
              <p className="mt-2 rounded-full bg-[#F5C242]/15 px-4 py-1.5 text-[12px] font-bold tracking-[0.1em] text-[#FFD98A] ring-1 ring-[#F5C242]/40">
                ⚡ {blips} BLIP{blips === 1 ? "" : "S"} — song{blips === 1 ? "" : "s"} named from just 0.1s
              </p>
            )}
            <button
              type="button"
              onClick={startRun}
              className="mt-7 inline-flex min-h-[56px] w-full max-w-md items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-8 text-[16px] font-black tracking-[0.08em] text-[#0B2233] shadow-[0_12px_32px_rgba(245,194,66,0.45),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(245,194,66,0.55),inset_0_1px_0_rgba(255,255,255,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150826] active:translate-y-0 active:scale-[0.98]"
            >
              ▶&nbsp; START A RUN
            </button>
            {fallbackOn && (
              <p className="mt-4 max-w-md rounded-2xl border border-[#F5C242]/30 bg-[#F5C242]/10 px-4 py-3 text-[12px] font-bold leading-relaxed text-[#FFD98A]">
                Last time the clips weren&apos;t loading, so this run starts
                as a clue round — you can try the sound again from any clue
                round.
              </p>
            )}
            <p className="mt-5 max-w-md text-[11px] font-semibold leading-relaxed text-white/75">
              5 songs · Easy → Brutal · sound on for the best experience. Clips are
              30-second previews provided by Apple / iTunes.
            </p>
          </div>
        )}

        {/* ---------- playing ---------- */}
        {phase === "playing" && current && (
          <div className="flex flex-1 flex-col justify-center py-4">
            {/* song progress + difficulty */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-label={`Song ${index + 1} of ${SONGS_PER_RUN}`}>
                {run.map((t, i) => (
                  <span
                    key={t.id}
                    className={`h-2.5 w-8 rounded-full transition-all duration-300 sm:w-10 ${
                      i < index
                        ? "bg-[#F5C242]"
                        : i === index
                          ? "bg-white shadow-[0_0_10px_rgba(255,255,255,0.7)]"
                          : "bg-white/20"
                    }`}
                  />
                ))}
              </div>
              <span className="flex items-center gap-2">
                {fallbackOn && (
                  <span className="rounded-full bg-[#F5C242]/20 px-3 py-1 text-[10px] font-black tracking-[0.18em] text-[#FFD98A] ring-1 ring-[#F5C242]/40">
                    CLUE ROUND
                  </span>
                )}
                <span className="game-glass rounded-full px-3 py-1 text-[10px] font-bold tracking-[0.18em] text-[#FFD98A]">
                  {TIER_NAMES[current.tier]?.toUpperCase()} · SONG {index + 1} OF {SONGS_PER_RUN}
                </span>
              </span>
            </div>
            <p className="mt-3 text-center text-[12px] font-bold tracking-[0.15em] text-white/70">
              SCORE SO FAR: <span className="tabular-nums text-white">{total.toLocaleString()}</span>
              {cleanStreak >= 2 && (
                <span className="ml-2 rounded-full bg-[#F5C242]/20 px-2.5 py-0.5 text-[#FFD98A] ring-1 ring-[#F5C242]/40">
                  🔥 FIRST-GUESS STREAK ×{cleanStreak}
                </span>
              )}
            </p>

            {/* ---------- loading / error ---------- */}
            {songPhase === "loading" && (
              <div className="game-glass mt-6 rounded-3xl px-6 py-12 text-center">
                <div className="mx-auto flex h-10 items-end justify-center gap-1.5" aria-hidden="true">
                  {[38, 62, 88, 100, 74, 52, 84, 60, 40].map((h, i) => (
                    <span
                      key={i}
                      className="w-1.5 animate-pulse rounded-full bg-gradient-to-t from-[#7C3AED] to-[#F5C242]"
                      style={{ height: `${h}%`, animationDelay: `${i * 120}ms` }}
                    />
                  ))}
                </div>
                <p className="mt-5 animate-pulse text-[15px] font-bold text-white/85">
                  Finding the clip…
                </p>
                <p className="mt-2 text-[12px] font-semibold text-white/75">
                  Song {index + 1} of {SONGS_PER_RUN} · {TIER_NAMES[current.tier]}
                </p>
              </div>
            )}

            {songPhase === "error" && (
              <div className="game-glass mt-6 rounded-3xl px-6 py-8 text-center">
                <p className="text-[15px] font-bold leading-relaxed text-white/90">
                  {loadError ?? "This song's clip could not be loaded."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={retryLoad}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-6 text-[13px] font-black tracking-[0.06em] text-[#0B2233] shadow-[0_10px_24px_rgba(245,194,66,0.4),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] active:translate-y-0 active:scale-[0.98]"
                  >
                    TRY AGAIN
                  </button>
                  <button
                    type="button"
                    onClick={() => finishSong(0, true)}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-white/25 bg-white/[0.03] px-6 text-[13px] font-black tracking-[0.06em] text-white/85 transition-all duration-150 hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                  >
                    SKIP THIS SONG
                  </button>
                </div>
              </div>
            )}

            {/* ---------- clue round (v69): the clips won't load ---------- */}
            {songPhase === "clue" && (
              <div className="mt-6">
                <div className="rounded-3xl border border-[#F5C242]/30 bg-[#F5C242]/10 px-6 py-5 text-center">
                  <p className="text-[15px] font-bold leading-relaxed text-white/90">
                    The clips aren&apos;t loading right now — so here&apos;s a
                    clue round instead. No sound needed, same game.
                  </p>
                  <p className="mt-1.5 text-[12px] font-semibold text-white/75">
                    Get it right for up to{" "}
                    <span className="text-[#FFD98A]">2,500 points</span> — a
                    clue answer is always worth less than naming it from the
                    clip. Each wrong pick costs 250.
                  </p>
                </div>

                {/* the clues: year, genre, title first letters */}
                <div className="game-glass mt-4 rounded-3xl px-6 py-5">
                  <dl className="space-y-3 text-center">
                    <div>
                      <dt className="text-[11px] font-bold tracking-[0.3em] text-white/60">
                        YEAR
                      </dt>
                      <dd className="mt-0.5 text-[22px] font-black tabular-nums text-white">
                        {current.year}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-bold tracking-[0.3em] text-white/60">
                        STYLE
                      </dt>
                      <dd className="mt-0.5 text-[22px] font-black text-white">
                        {current.genre}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-bold tracking-[0.3em] text-white/60">
                        TITLE — FIRST LETTERS ONLY
                      </dt>
                      <dd className="mt-1 break-words font-mono text-[20px] font-bold tracking-[0.2em] text-[#FFD98A] sm:text-[22px]">
                        {titleClue(current.title)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* pick from 4 options */}
                <div
                  className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2"
                  role="group"
                  aria-label="Pick the song"
                >
                  {clueOptions.map((t) => {
                    const wrong = wrongIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={wrong}
                        onClick={() => pickClueOption(t)}
                        className={`min-h-[52px] rounded-2xl border px-4 py-3 text-left text-[14px] font-bold leading-snug transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C242] active:scale-[0.98] ${
                          wrong
                            ? "border-[#FF2E63]/30 bg-[#FF2E63]/15 text-[#FF8FA3] line-through opacity-70"
                            : "border-white/15 bg-white/[0.07] text-white shadow-[0_2px_10px_rgba(0,0,0,0.2)] hover:border-[#F5C242]/50 hover:bg-white/[0.12]"
                        }`}
                      >
                        {t.title}{" "}
                        <span className="font-semibold text-white/60">
                          — {t.artist}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {wrongTracks.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {wrongTracks.map((t) => (
                      <span
                        key={t.id}
                        className="rounded-full border border-[#FF2E63]/30 bg-[#FF2E63]/15 px-3 py-1 text-[12px] font-bold text-[#FF8FA3] shadow-[0_2px_8px_rgba(0,0,0,0.2)] line-through"
                      >
                        {t.title} — {t.artist}
                      </span>
                    ))}
                    <span className="text-[12px] font-bold text-[#FF8FA3]">
                      −{(FALLBACK_WRONG_PENALTY * wrongCount).toLocaleString()} pts
                    </span>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={retryAudioFromClue}
                    className="inline-flex min-h-[46px] items-center rounded-full bg-white/10 px-6 text-[13px] font-black tracking-[0.06em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                  >
                    ↻&nbsp; TRY SOUND AGAIN
                  </button>
                  <button
                    type="button"
                    onClick={skipSong}
                    className="inline-flex min-h-[46px] items-center rounded-full border border-white/25 bg-white/[0.03] px-6 text-[13px] font-black tracking-[0.06em] text-white/85 transition-all duration-150 hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                  >
                    SKIP
                  </button>
                </div>
                <p className="mt-3 text-center text-[11px] font-semibold text-white/75">
                  Trying the sound again takes a few seconds — if it still
                  won&apos;t load, you&apos;ll stay on clues.
                </p>
              </div>
            )}

            {/* ---------- guessing ---------- */}
            {songPhase === "guessing" && (
              <>
                {/* worth now */}
                <div className="mt-6 text-center">
                  <p className="text-[11px] font-bold tracking-[0.3em] text-white/75">
                    WORTH NOW
                  </p>
                  <p className="mt-1 bg-gradient-to-b from-[#FFE9A8] via-[#FFD98A] to-[#F5A623] bg-clip-text text-[46px] font-black leading-none tabular-nums text-transparent drop-shadow-[0_4px_16px_rgba(245,194,66,0.35)] sm:text-[56px]">
                    {worthNow.toLocaleString()}
                  </p>
                  <p className="mt-2.5 flex h-5 items-center justify-center text-[12px] font-bold text-white/70">
                    {targetLen > heardMax ? (
                      <>
                        Worth if you play {formatLen(targetLen)}:{" "}
                        <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 tabular-nums text-white">
                          {worthIfPlayed.toLocaleString()}
                        </span>
                      </>
                    ) : (
                      <>You have heard {formatLen(heardMax)} of the 30-second clip</>
                    )}
                  </p>
                </div>

                {/* waveform + scrubber */}
                <div className="game-glass mt-5 rounded-3xl px-5 py-5 sm:px-6">
                  <div
                    ref={barRef}
                    role="slider"
                    tabIndex={0}
                    aria-label="Clip length scrubber"
                    aria-valuemin={START_SECONDS}
                    aria-valuemax={CLIP_SECONDS}
                    aria-valuenow={targetLen}
                    aria-valuetext={`${formatLen(targetLen)} clip length`}
                    className="relative cursor-pointer touch-none select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#F5C242] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150826]"
                    onPointerDown={onBarPointerDown}
                    onPointerMove={onBarPointerMove}
                    onPointerUp={onBarPointerUp}
                    onPointerCancel={onBarPointerUp}
                    onKeyDown={onBarKeyDown}
                  >
                    {/* soft progress glow behind the played bars */}
                    <div
                      className="pointer-events-none absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#F5C242]/50 blur-md"
                      style={{ width: `${lenToFrac(heardMax) * 100}%` }}
                      aria-hidden="true"
                    />
                    <div className="relative flex h-20 items-center gap-[3px] px-0.5" aria-hidden="true">
                      {bars.map((h, i) => {
                        /* Bar boundaries are log-spaced, like the
                           scrubber itself — the playhead and the glow
                           sit on the log scale, so linear boundaries
                           would colour the wrong bars. */
                        const barStart = fracToLen(i / bars.length);
                        const barEnd = fracToLen((i + 1) / bars.length);
                        const heard = barEnd <= heardMax;
                        const targeted = !heard && barStart < targetLen;
                        return (
                          <span
                            key={i}
                            className={`flex-1 rounded-full transition-all duration-150 ${
                              heard
                                ? "bg-gradient-to-t from-[#F5A623] to-[#FFE9A8] shadow-[0_0_8px_rgba(245,194,66,0.45)]"
                                : targeted
                                  ? "bg-gradient-to-t from-[#0EA5E9] to-[#7DD3FC]"
                                  : "bg-white/[0.14]"
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        );
                      })}
                    </div>
                    {/* playhead: glowing line + polished knob */}
                    <div
                      className="pointer-events-none absolute -top-1 bottom-0 w-[2px] rounded-full bg-gradient-to-b from-white via-white to-white/40 shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                      style={{ left: `${lenToFrac(targetLen) * 100}%` }}
                      aria-hidden="true"
                    />
                    <div
                      className={`pointer-events-none absolute -top-2.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[#F5C242] bg-white shadow-[0_0_0_3px_rgba(245,194,66,0.25),0_2px_10px_rgba(0,0,0,0.5)] transition-transform duration-150 ${
                        dragging ? "scale-125" : ""
                      }`}
                      style={{ left: `${lenToFrac(targetLen) * 100}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  {/* log-spaced time ticks under the waveform */}
                  <div className="relative mt-2.5 h-4 text-[10px] font-bold tabular-nums text-white/75" aria-hidden="true">
                    <span className="absolute left-0">0.1s</span>
                    <span className="absolute -translate-x-1/2" style={{ left: `${lenToFrac(1) * 100}%` }}>1s</span>
                    <span className="absolute -translate-x-1/2" style={{ left: `${lenToFrac(3) * 100}%` }}>3s</span>
                    <span className="absolute -translate-x-1/2" style={{ left: `${lenToFrac(10) * 100}%` }}>10s</span>
                    <span className="absolute right-0">30s</span>
                  </div>
                  <p className="mt-1 text-center text-[11px] font-bold text-white/75">
                    dragging is free — playing costs points
                  </p>

                  {/* quick jumps + play */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {QUICK_JUMPS.map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => setTargetLen(len)}
                        className={`h-9 rounded-full px-3.5 text-[12px] font-extrabold tracking-wide tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C242] active:scale-95 ${
                          targetLen === len
                            ? "bg-white text-[#0B2233] shadow-[0_4px_14px_rgba(255,255,255,0.25)]"
                            : "bg-white/10 text-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-white/20"
                        }`}
                      >
                        {formatLen(len)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setTargetLen((l) => Math.min(CLIP_SECONDS, Math.round((l + 1) * 10) / 10))}
                      className="h-9 rounded-full bg-white/10 px-3.5 text-[12px] font-extrabold tracking-wide text-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C242] active:scale-95"
                    >
                      +1s
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-3">
                    {isPlaying ? (
                      <button
                        type="button"
                        onClick={stopAudio}
                        className="inline-flex min-h-[52px] items-center rounded-full bg-white px-8 text-[15px] font-black tracking-[0.06em] text-[#0B2233] shadow-[0_10px_26px_rgba(255,255,255,0.25)] transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:translate-y-0 active:scale-[0.98]"
                      >
                        ■&nbsp; STOP
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => playLength(targetLen)}
                        disabled={!preview}
                        className="inline-flex min-h-[52px] items-center rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-8 text-[15px] font-black tracking-[0.06em] text-[#0B2233] shadow-[0_12px_28px_rgba(245,194,66,0.45),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(245,194,66,0.55),inset_0_1px_0_rgba(255,255,255,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150826] active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:hover:translate-y-0"
                      >
                        ▶&nbsp; PLAY {formatLen(targetLen).toUpperCase()}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={skipSong}
                      className="inline-flex min-h-[52px] items-center rounded-full border border-white/25 bg-white/[0.03] px-6 text-[13px] font-black tracking-[0.06em] text-white/85 transition-all duration-150 hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                    >
                      SKIP
                    </button>
                  </div>
                </div>

                {/* wrong guesses */}
                {wrongTracks.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {wrongTracks.map((t) => (
                      <span
                        key={t.id}
                        className="rounded-full border border-[#FF2E63]/30 bg-[#FF2E63]/15 px-3 py-1 text-[12px] font-bold text-[#FF8FA3] shadow-[0_2px_8px_rgba(0,0,0,0.2)] line-through"
                      >
                        {t.title} — {t.artist}
                      </span>
                    ))}
                    <span className="text-[12px] font-bold text-[#FF8FA3]">
                      −{(WRONG_GUESS_PENALTY * wrongCount).toLocaleString()} pts
                    </span>
                  </div>
                )}

                {/* search box */}
                <div className="relative mt-4">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] leading-none text-[#0B2233]/50" aria-hidden="true">
                      ⌕
                    </span>
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && suggestions.length > 0) {
                          e.preventDefault();
                          pickSuggestion(
                            activeIdx >= 0 ? suggestions[activeIdx] : suggestions[0]
                          );
                        } else if (e.key === "ArrowDown" && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
                        } else if (e.key === "ArrowUp" && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveIdx((i) => Math.max(i - 1, 0));
                        } else if (e.key === "Escape") {
                          setQuery("");
                        }
                      }}
                      placeholder="Type the song title or artist…"
                      autoComplete="off"
                      role="combobox"
                      aria-expanded={suggestions.length > 0}
                      aria-controls="songless-suggestions"
                      className="w-full rounded-full border border-white/25 bg-white/95 py-3.5 pl-11 pr-5 text-[15px] font-bold text-[#0B2233] shadow-[0_8px_24px_rgba(0,0,0,0.3)] placeholder:font-semibold placeholder:text-[#0B2233]/45 focus:border-[#F5C242] focus:outline-none focus:ring-2 focus:ring-[#F5C242]/60"
                      aria-label="Search for the song title or artist"
                    />
                  </div>
                  {suggestions.length > 0 && (
                    <ul
                      id="songless-suggestions"
                      role="listbox"
                      aria-label="Matching songs"
                      className="absolute inset-x-0 top-full z-20 mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/15 bg-[#1B1030]/95 shadow-[0_20px_48px_rgba(0,0,0,0.55)] backdrop-blur-md"
                    >
                      {suggestions.map((t, i) => (
                        <li key={t.id} role="option" aria-selected={i === activeIdx}>
                          <button
                            type="button"
                            onClick={() => pickSuggestion(t)}
                            onMouseEnter={() => setActiveIdx(i)}
                            className={`flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-[14px] font-bold text-white transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none ${
                              i === activeIdx ? "bg-white/10" : ""
                            }`}
                          >
                            <span>
                              {t.title}{" "}
                              <span className="font-semibold text-white/60">— {t.artist}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              {i === (activeIdx >= 0 ? activeIdx : 0) && (
                                <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-white/75">
                                  ENTER
                                </kbd>
                              )}
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white/75">
                                {t.year}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {norm(query).length >= 2 && suggestions.length === 0 && (
                    <p className="mt-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-center text-[13px] font-bold text-white/70">
                      No songs match that — check the spelling, or try the
                      artist&apos;s name.
                    </p>
                  )}
                  <p className="mt-2 text-center text-[11px] font-semibold text-white/75">
                    Type from 2 letters — artist names show that artist&apos;s songs.
                    Wrong guess: −500 pts, unlimited guesses.
                  </p>
                </div>
              </>
            )}

            {/* ---------- revealed ---------- */}
            {songPhase === "revealed" && (
              <div className="game-glass mt-6 rounded-3xl px-6 py-7 text-center">
                {preview?.artwork && (
                  <div className="relative mx-auto w-fit">
                    <div className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-[#7C3AED]/50 via-[#DB2777]/30 to-[#F5C242]/40 blur-xl" aria-hidden="true" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preview.artwork}
                      alt={`Album artwork for ${current.title}`}
                      width={128}
                      height={128}
                      className="relative mx-auto rounded-2xl shadow-[0_16px_36px_rgba(0,0,0,0.5)] ring-1 ring-white/20"
                    />
                  </div>
                )}
                <p className={`mt-5 inline-block rounded-full px-3.5 py-1 text-[11px] font-black tracking-[0.22em] ${lastSkipped ? "bg-[#FF2E63]/15 text-[#FF8FA3]" : "bg-[#F5C242]/15 text-[#FFD98A]"}`}>
                  {lastSkipped ? "SKIPPED — THE ANSWER WAS" : "✓ CORRECT!"}
                </p>
                {isBlip && (
                  <p className="mx-auto mt-3 w-fit rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 py-1.5 text-[12px] font-black tracking-[0.1em] text-[#0B2233] shadow-[0_8px_22px_rgba(245,194,66,0.5)]">
                    ⚡ BLIP! Named it from just 0.1 seconds
                  </p>
                )}
                <p className="mt-3 text-[24px] font-black leading-tight text-white sm:text-[26px]">
                  {current.title}
                </p>
                <p className="mt-1.5 text-[14px] font-bold text-white/75">
                  {current.artist}
                </p>
                <p className="mt-1 text-[12px] font-bold tracking-[0.08em] text-white/75">
                  {current.year} · {current.genre.toUpperCase()}
                </p>
                <p className="mt-4 text-[14px] font-bold text-white/85">
                  {lastClue ? (
                    <>
                      {lastSkipped ? "Skipped on a clue round" : "Picked from the clues"}
                      {wrongCount > 0 && !lastSkipped ? (
                        <span className="text-[#FF8FA3]"> · {wrongCount} wrong pick{wrongCount > 1 ? "s" : ""}</span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {lastSkipped ? "You heard" : "Named from"}{" "}
                      <span className="rounded-full bg-white/10 px-2 py-0.5 tabular-nums text-white">
                        {formatLen(heardMax)}
                      </span>
                      {lastSkipped ? " before skipping" : ""}
                      {wrongCount > 0 && !lastSkipped ? (
                        <span className="text-[#FF8FA3]"> · {wrongCount} wrong guess{wrongCount > 1 ? "es" : ""}</span>
                      ) : null}
                    </>
                  )}
                </p>
                <p className="mt-2 bg-gradient-to-b from-[#FFE9A8] via-[#FFD98A] to-[#F5A623] bg-clip-text text-[36px] font-black tabular-nums text-transparent drop-shadow-[0_4px_16px_rgba(245,194,66,0.3)]">
                  +{lastScore.toLocaleString()} pts
                </p>
                {index + 1 < run.length && (
                  <p className="mt-3 text-[12px] font-bold tracking-[0.12em] text-white/70">
                    NEXT UP: {TIER_NAMES[run[index + 1].tier]?.toUpperCase()} — the songs get less familiar
                  </p>
                )}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {/* v69: no clip to replay after a clue round */}
                  {!lastClue && (
                    <button
                      type="button"
                      onClick={() => (isPlaying ? stopAudio() : playLength(CLIP_SECONDS))}
                      disabled={!preview}
                      className="inline-flex min-h-[46px] items-center rounded-full bg-white/10 px-6 text-[13px] font-black tracking-[0.06em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98] disabled:opacity-50"
                    >
                      {isPlaying ? "■ STOP CLIP" : "▶ PLAY THE FULL CLIP"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={nextSong}
                    className="inline-flex min-h-[46px] items-center rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-7 text-[13px] font-black tracking-[0.06em] text-[#0B2233] shadow-[0_10px_26px_rgba(245,194,66,0.4),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150826] active:translate-y-0 active:scale-[0.98]"
                  >
                    {index + 1 >= run.length ? "SEE RESULTS →" : "NEXT SONG →"}
                  </button>
                </div>
              </div>
            )}

            <p className="mt-6 text-center text-[11px] font-semibold text-white/75">
              Clips are 30-second previews provided by Apple / iTunes.
            </p>
          </div>
        )}

        {/* ---------- results ---------- */}
        {phase === "results" && (
          <div className="flex flex-1 flex-col justify-center py-4">
            <div className="game-glass overflow-hidden rounded-3xl px-5 py-7 text-center sm:px-7">
              <div className="-mx-5 -mt-7 mb-6 h-1.5 bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F5C242] sm:-mx-7" aria-hidden="true" />
              <p className="text-[11px] font-bold tracking-[0.3em] text-white/75">
                YOUR RUN
              </p>
              <p className="mt-2 bg-gradient-to-b from-[#FFE9A8] via-[#FFD98A] to-[#F5A623] bg-clip-text text-[54px] font-black leading-none tabular-nums text-transparent drop-shadow-[0_4px_18px_rgba(245,194,66,0.35)] sm:text-[64px]">
                {total.toLocaleString()}
              </p>
              <p className="mt-3">
                <span className="inline-block rounded-full bg-white/10 px-3.5 py-1 text-[12px] font-black tracking-[0.18em] text-white/75">
                  OUT OF {MAX_SCORE.toLocaleString()}
                </span>
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                <span className="h-px w-10 bg-gradient-to-r from-transparent to-white/30" aria-hidden="true" />
                <p className="text-[21px] font-black tracking-wide text-white">
                  {runTitle(total)}
                </p>
                <span className="h-px w-10 bg-gradient-to-l from-transparent to-white/30" aria-hidden="true" />
              </div>
              {isNewBest && (
                <p className="mt-3 inline-block rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 py-1.5 text-[12px] font-black tracking-[0.1em] text-[#0B2233] shadow-[0_8px_22px_rgba(245,194,66,0.5)]">
                  ★ NEW BEST RUN!
                </p>
              )}
              {!isNewBest && best > 0 && (
                <p className="mt-3 text-[12px] font-bold text-white/75">
                  Best run: <span className="tabular-nums text-white/85">{best.toLocaleString()}</span>
                </p>
              )}
              {runBestClean >= 2 && (
                <p className="mt-3 text-[12px] font-bold text-[#FFD98A]">
                  🔥 Best first-guess streak this run: {runBestClean} songs in a row
                </p>
              )}

              {/* v69: say so when part of the run was played on clues */}
              {results.some((r) => r.clue) && (
                <p className="mt-3 text-[12px] font-bold leading-relaxed text-white/75">
                  🎵 {results.filter((r) => r.clue).length} song
                  {results.filter((r) => r.clue).length > 1 ? "s" : ""} played
                  as clue rounds — the clips wouldn&apos;t load, so you played
                  on clues instead.
                </p>
              )}

              {/* per-song summary */}
              <ul className="mt-6 space-y-2.5 text-left">
                {results.map((r, i) => (
                  <li
                    key={r.track.id}
                    className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.07] px-4 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.15)] transition-colors hover:bg-white/[0.1]"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-black ring-1 ring-white/10 ${
                        r.skipped ? "bg-[#FF2E63]/25 text-[#FF8FA3]" : "bg-[#F5C242]/25 text-[#FFD98A]"
                      }`}
                      aria-hidden="true"
                    >
                      {r.skipped ? "✗" : "✓"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold text-white">
                        {r.track.title}{" "}
                        <span className="font-semibold text-white/55">— {r.track.artist}</span>
                      </span>
                      <span className="block text-[11px] font-bold text-white/75">
                        {TIER_NAMES[r.track.tier]}
                        {r.clue ? " · clue round" : ` · heard ${formatLen(r.heard)}`}
                        {!r.skipped && !r.clue && r.heard <= START_SECONDS ? " · ⚡ 0.1s blip" : ""}
                        {r.wrong > 0 ? ` · ${r.wrong} wrong` : ""}
                        {r.skipped ? " · skipped" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[16px] font-black tabular-nums text-[#FFD98A]">
                      {r.score.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={startRun}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-4 text-[12px] font-black tracking-[0.06em] text-[#0B2233] shadow-[0_10px_26px_rgba(245,194,66,0.4),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] active:translate-y-0 active:scale-[0.98]"
                >
                  PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={shareResults}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/20 bg-white/10 px-4 text-[12px] font-black tracking-[0.06em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                >
                  {copied ? "COPIED ✓" : "SHARE"}
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("ready")}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 bg-white/[0.03] px-4 text-[12px] font-black tracking-[0.06em] text-white/85 transition-all duration-150 hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]"
                >
                  MENU
                </button>
              </div>
            </div>
            <p className="mt-4 text-center text-[11px] font-semibold text-white/75">
              Clips are 30-second previews provided by Apple / iTunes.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
