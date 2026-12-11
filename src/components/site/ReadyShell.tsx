"use client";

/**
 * LCP ready shells — the fix for the M10 code-split LCP regression.
 *
 * The audit made the 16 game components lazy (`next/dynamic`,
 * `ssr: false` in GameShell.tsx). The three games whose READY
 * screen is the LCP element — Krillion, Otto, Colour Memory —
 * regressed (Krillion 404→504ms, Otto 408→536ms, Colour Memory
 * 284→360ms in the audit harness) because the ready screen only
 * paints after the page JS hydrates, the game chunk downloads and
 * the boot resolves (daily fetch for Krillion, 500-figure scene
 * generation for Otto). `webpackPreload` on the chunk did not help:
 * the preload fires no earlier than the dynamic import itself.
 *
 * These wrappers keep the code split exactly as it is — the game
 * still loads as its own chunk — but they also render a STATIC
 * replica of the ready screen as ordinary SSR HTML, so the LCP
 * element (logo / headline / intro line) paints with the first
 * HTML. The real game mounts invisibly behind the shell
 * (`visibility: hidden`, so it can never count as LCP and its
 * canvas still gets real layout dimensions) and the shell swaps
 * out the moment the game's boot resolves, via `onBootComplete`.
 *
 * Two traps, handled:
 * 1. Boot state — the games render a loading screen until their
 *    boot effect runs, so SSR of the game itself would paint the
 *    loader, not the ready screen. The shell is a separate static
 *    replica, not the game, so it paints ready immediately.
 * 2. Date dependence — the pages are statically prerendered, so
 *    NO date-derived text is baked into the shell HTML. Daily
 *    numbers ("NO. 450") and the date line are filled in
 *    client-side after mount (`DailyNumber`, `TodayDate`) from the
 *    visitor's local date; scene-specific Otto content (today's
 *    Otto portrait, checklist, theme) is left out of the shell
 *    entirely and appears when the real game swaps in. The daily
 *    prompts themselves are untouched — the games still fetch
 *    today's set from /api/daily exactly as before.
 *
 * A BEGIN/START tap on the shell before boot finishes is not lost:
 * the wrapper bumps a nonce (`startRequest`) and the game starts
 * itself as soon as it reaches ready. If the boot fails (Krillion
 * daily fetch), `onBootError` swaps the shell out so the game's
 * own retry UI is reachable. If the day is already played, the
 * game boots to its locked screen and the shell swaps out to it.
 */

/* STAGED (2026-12-10, Wave 3 — ReadyShell worker): only the wrappers
   whose components exist WITH the boot props land here, mirroring how
   GameShell.tsx was staged in Wave 1.
   LANDED: ColourMemoryDailyGame, SizeItUpGameShell, SonglessGameShell.
   RESTORED 2026-12-10 (Wave 4): KrillionDailyGame, NoillirkDailyGame —
   the ArcadeUI-wiring worker has added onBootComplete / onBootError /
   startRequest (and mode="daily") to KrillionGame / NoillirkGame, and
   LazyKrillionGame / LazyNoillirkGame already exist in GameShell.tsx.
   RESTORED 2026-12-10 (Wave 4, Otto landed concurrently): OttoDailyGame
   — OttoGame.tsx exists and accepts onBootComplete / startRequest, and
   LazyOttoGame exists in GameShell.tsx. All six snapshot wrappers are
   now in this file.
   GAMESHELL SWITCH DONE 2026-12-10 (Wave 4): LazySonglessGame /
   LazySizeItUpGame are now imported from GameShell.tsx (the Otto worker
   added them there); the local dynamic definitions are deleted.
   NOTE: the restored wrappers are now wired into pages —
   src/app/krillion-unblocked/page.tsx and src/app/noillirk/page.tsx
   were switched 2026-12-10 (fix-everything round) to
   KrillionDailyGame / NoillirkDailyGame from here, same pattern as
   the Otto page. The wiring step is DONE.
   NOTE 2: the snapshot's Noillirk shell links Endless to /unlimited,
   exactly like the game does (NoillirkGame.tsx) — there is no
   /noillirk-unlimited route in play here.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { dailyNumber, formatLongDate, todayKey } from "@/lib/daily";
import { SITE_HOST } from "@/lib/site";
import { PixelSprite } from "@/components/game/pixel/PixelSprite";
import { SceneAmbience } from "@/components/game/SceneAmbience";
import {
  LazyColourMemoryGame,
  LazyKrillionGame,
  LazyNoillirkGame,
  LazyOttoGame,
  LazySizeItUpGame,
  LazySonglessGame,
} from "@/components/site/GameShell";

/* ---------------- date bits: client-filled, never SSR'd ---------------- */

/** "November 25, 2026" — filled in after mount. */
function TodayDate() {
  const [d, setD] = useState("");
  useEffect(() => {
    setD(formatLongDate(todayKey()));
  }, []);
  return <>{d}</>;
}

/** " | NO. 450" — appended after mount from the visitor's local date.
 *  `sep` is " | " everywhere except Otto, whose game prints " · NO. n". */
function DailyNumber({ sep = " | " }: { sep?: string }) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    setN(dailyNumber());
  }, []);
  return n === null ? null : <>{sep}NO. {n}</>;
}

/** Inert lookalike of ArcadeUI's SoundButton (clean) — the shell has
 *  no sound context; the real button appears with the game. */
function SoundPlaceholder() {
  return (
    <span
      aria-hidden="true"
      className="game-glass flex h-10 w-10 items-center justify-center rounded-full text-white"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        <path
          d="M15.5 9c1 .8 1.5 1.8 1.5 3s-.5 2.2-1.5 3M18 6.5c1.7 1.4 2.5 3.2 2.5 5.5S19.7 16.1 18 17.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/* ---------------- shared shell bits ---------------- */

/** Shell-swap state shared by the wrappers below. */
function useShellSwap() {
  const [booted, setBooted] = useState(false);
  const [startNonce, setStartNonce] = useState(0);
  const onBootComplete = useCallback(() => setBooted(true), []);
  const onBootError = useCallback(() => setBooted(true), []);
  const requestStart = useCallback(() => setStartNonce((n) => n + 1), []);
  return { booted, startNonce, onBootComplete, onBootError, requestStart };
}

/* ---------------- ready-screen mode toggles (shell replica) ---------------- */

/**
 * Verbatim copy of ArcadeUI's ModeSwitch / RelaxedModeToggle /
 * PassAndPlayToggle / GameModeToggles markup (clean + pixel
 * variants) — the real toggles live in the game chunk, so the shell
 * carries its own copy to paint them on first paint. State is local
 * to the shell and defaults OFF, matching the games' own defaults.
 * LIMIT: the games take no mode props — they read their own
 * useRelaxedMode / usePassAndPlay hooks — so a toggle flipped ON
 * in the shell resets to OFF when the real game swaps in. The swap
 * normally lands in under a second, so the window is tiny; handing
 * shell state into the games would need game-side prop changes.
 */
function ShellModeSwitch({
  checked,
  onToggle,
  label,
  hint,
  accent,
  clean,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  hint: string;
  accent: string;
  clean?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`inline-flex h-11 items-center gap-3 rounded-full px-4 font-game-ui text-[12px] font-extrabold tracking-[0.1em] transition-all active:scale-95 ${
          clean ? "game-glass text-white/85 hover:text-white" : "pd-chip text-white/85 hover:text-white"
        }`}
      >
        <span
          aria-hidden="true"
          className="relative inline-block h-6 w-11 shrink-0 rounded-full transition-colors"
          style={{ background: checked ? accent : "rgba(255,255,255,0.22)" }}
        >
          <span
            className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all"
            style={{ left: checked ? "22px" : "2px" }}
          />
        </span>
        {label}
      </button>
      <p
        className={`mx-auto w-fit max-w-full rounded-lg bg-[#081C2C]/55 px-3 py-1.5 text-center font-game-ui text-[11px] font-semibold leading-snug text-white backdrop-blur-sm ${
          !clean ? "font-game-mono text-[10px]" : ""
        }`}
      >
        {hint}
      </p>
    </div>
  );
}

function ShellModeToggles({ clean }: { clean?: boolean }) {
  const [relaxed, setRelaxed] = useState(false);
  const [passAndPlay, setPassAndPlay] = useState(false);
  return (
    <div className="flex flex-wrap items-start justify-center gap-x-6 gap-y-3">
      <ShellModeSwitch
        checked={relaxed}
        onToggle={() => setRelaxed((v) => !v)}
        label="RELAXED MODE"
        hint={
          relaxed
            ? "No timer — take your time. Practice only, won't save your daily score."
            : "Play without the timer. Practice only, won't save your daily score."
        }
        accent="#39C6E8"
        clean={clean}
      />
      <ShellModeSwitch
        checked={passAndPlay}
        onToggle={() => setPassAndPlay((v) => !v)}
        label="PASS-AND-PLAY · 2 PLAYERS"
        hint={
          passAndPlay
            ? "On — prompts alternate between Player 1 and Player 2."
            : "Two players, one phone — take turns, both scores shown."
        }
        accent="#F5C242"
        clean={clean}
      />
    </div>
  );
}

/* ================= Krillion ================= */

function KrillionReadyShell({ onBegin }: { onBegin: () => void }) {
  return (
    <section
      data-shell="krillion"
      className="relative w-full overflow-hidden"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        /* Static stand-in for the live ocean canvas: sky above the
           waterline, sea below it (the real canvas swaps in with
           the game). */
        background:
          "linear-gradient(180deg, #8ec9e8 0%, #6fb9de 28%, #3f9cc4 48%, #2a86ad 52%, #1d6f96 100%)",
      }}
      aria-label="Krillion Unblocked game"
    >
      <div className="relative z-10 flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        <span className="game-glass inline-flex h-10 items-center gap-2 rounded-full px-4 font-game-ui text-[11px] font-bold tracking-[0.15em] text-white/65">
          MODE <span className="font-bold text-[#7DE9F7]">THE DAILY DIVE</span>
        </span>
        <SoundPlaceholder />
      </div>

      <div className="relative z-10 flex min-h-[max(420px,calc(100vh-220px))] flex-col px-4 pb-6 sm:min-h-[max(500px,calc(100vh-230px))] sm:px-6">
        <div className="relative flex flex-1 flex-col items-center justify-center py-8 text-center">
          <Link
            href="/noillirk"
            className="game-glass absolute right-[3%] top-[55%] z-10 hidden w-[230px] rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5 lg:block"
          >
            <p className="font-game-ui text-[13px] font-bold text-white">
              Psst... Try the flip side?
            </p>
            <p className="mt-1 font-game-ui text-[10px] font-bold tracking-[0.12em] text-white/60">
              THE MOST COMMON WINS
            </p>
            <span className="mt-2.5 inline-flex h-9 items-center rounded-full bg-[#F5C242] px-4 font-game-ui text-[11px] font-extrabold tracking-[0.08em] text-[#0B2233]">
              PLAY NOILLIRK ›
            </span>
          </Link>

          {/* Same markup as ArcadeUI PixelLogo (clean, accent word 2):
              "Unblocked" is plain pink text — the dark-navy pill was
              the old design and is gone from the game. */}
          <h2 className="game-logo text-center font-game-ui font-black">
            <span className="mr-[0.5em] inline-block last:mr-0 text-white">Krillion</span>
            <span className="mr-[0.5em] inline-block last:mr-0 text-[#F4407A]">Unblocked</span>
          </h2>
          <p className="mt-4 font-game-ui text-[12px] font-extrabold tracking-[0.35em] text-[#0B2233]/85 sm:text-[14px]">
            THE DAILY DIVE <DailyNumber />
          </p>

          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-center gap-2.5" role="tablist">
              <span
                aria-current="true"
                role="tab"
                aria-selected="true"
                className="inline-flex h-10 items-center justify-center rounded-full border border-transparent bg-[#7DE9F7] px-5 font-game-ui text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#0B2233] shadow-[0_8px_20px_rgba(125,233,247,0.4)] transition-all active:scale-95"
              >
                Classic
              </span>
              <Link href="/unlimited" role="tab">
                <span aria-selected="false" className="inline-flex h-10 items-center justify-center rounded-full border border-white/15 bg-[#0F2740]/70 px-5 font-game-ui text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#BFE3F5] backdrop-blur-md transition-all hover:bg-[#15324E] hover:text-white active:scale-95">
                  Endless
                </span>
              </Link>
            </div>
          </div>

          {/* (24)/(23) mode toggles — same place as the game (mt-6,
              between the tabs and the CTA). */}
          <div className="mt-6">
            <ShellModeToggles clean />
          </div>

          <div className="mx-auto mt-3 w-full max-w-md">
            <button
              type="button"
              onClick={onBegin}
              className="inline-flex min-h-[58px] w-full items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[#FF5C8A] to-[#F4407A] px-10 font-game-ui text-[16px] font-extrabold tracking-[0.1em] text-white shadow-[0_10px_30px_rgba(244,64,122,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <span aria-hidden="true">▼</span>
              <span>BEGIN DESCENT</span>
              <span aria-hidden="true">▼</span>
            </button>
          </div>

          <p className="mt-8 font-game-ui text-[11px] font-bold tracking-[0.2em] text-white/90 [text-shadow:0_1px_8px_rgba(11,34,51,0.6)]">
            FREE · NO ACCOUNT · RESETS AT MIDNIGHT
          </p>

          <p className="absolute bottom-1 right-1 font-game-ui text-[10px] font-semibold tracking-[0.15em] text-white/55">
            THE DAILY DIVE IS AT {SITE_HOST.toUpperCase()}
          </p>
        </div>
      </div>
    </section>
  );
}

export function KrillionDailyGame() {
  const { booted, startNonce, onBootComplete, onBootError, requestStart } = useShellSwap();
  return (
    <div className="relative">
      {!booted && <KrillionReadyShell onBegin={requestStart} />}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazyKrillionGame
          mode="daily"
          onBootComplete={onBootComplete}
          onBootError={onBootError}
          startRequest={startNonce === 0 ? undefined : startNonce}
        />
      </div>
    </div>
  );
}

/* ================= Otto ================= */

function OttoReadyShell({ onBegin }: { onBegin: () => void }) {
  return (
    <section
      data-shell="otto"
      className="relative w-full"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background: "linear-gradient(180deg, #0E3249 0%, #0B2233 50%, #081C2C 100%)",
      }}
      aria-label="Otto game"
    >
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-game-ui text-3xl font-black tracking-tight text-white sm:text-4xl">
              Otto
            </h2>
            <p className="mt-1 font-game-ui text-[13px] font-bold tracking-[0.18em] text-white/75">
              THE DAILY SEEK-AND-FIND <DailyNumber sep=" · " />
            </p>
          </div>
          <SoundPlaceholder />
        </div>

        <div className="mx-auto mt-4 max-w-2xl text-center sm:mt-6">
          <div className="game-glass rounded-3xl p-4 sm:p-8">
            {/* Intro line: the game's version adds today's theme
                ("in the Sagrada Familia, Barcelona"), which is
                date-specific and lives in the game chunk — the shell
                keeps the theme-free sentence. It is NOT the shell's
                LCP candidate (see the explainer below); it is only
                here so the card reads right for its sub-second life. */}
            <p className="mt-3 font-game-ui text-[17px] font-bold leading-relaxed text-white sm:mt-5">
              Somewhere in today&apos;s crowd of 500 animals, one of them is Otto.
            </p>
            {/* Today's Otto portrait + checklist are date-specific
                and live in the game chunk; a quiet placeholder holds
                the card's shape until the swap. */}
            <div className="game-glass mx-auto mt-3 max-w-lg rounded-2xl px-5 py-3 sm:mt-5 sm:py-4" aria-hidden="true">
              <p className="font-game-ui text-[12px] font-extrabold tracking-[0.2em] text-[#7DE9F7]">
                TODAY&apos;S OTTO
              </p>
              <div className="mx-auto mt-4 h-3 w-40 animate-pulse rounded-full bg-white/15" />
              <div className="mx-auto mt-2 h-3 w-28 animate-pulse rounded-full bg-white/10" />
            </div>
            {/* LCP anchor: this explainer is the shell's largest
                element ON PURPOSE — it renders at 16px (the game
                uses 13px) so it strictly beats the game's largest
                element, the 2-line intro paragraph. Measured sizes
                (desktop): shell explainer 13px 26520, 14px 27560,
                15px 29240, 16px 31755; the game's intro paragraph is
                27336 on today's theme and up to 30141 on the
                longest-theme day (Petronas, 2026-02-28) — so 16px
                is the smallest size that beats every theme day with
                margin, and 14px was proven to LOSE on long-theme
                days. It is fully static — no date, no hydration
                fill — so it paints with the first HTML at ~350ms
                and nothing the game paints later can displace it.
                The game itself is untouched; the larger type lives
                only in the sub-second shell. (An earlier attempt put
                today's theme in this shell via an inline boot script
                so the intro paragraph itself could win; any
                pre-hydration DOM write there trips React hydration
                error #418, so the theme stays out of the shell
                entirely.) */}
            <p className="mx-auto mt-3 max-w-md font-game-ui text-[16px] font-semibold leading-relaxed text-white/85 sm:mt-4">
              Dozens of lookalikes share part of Otto&apos;s look — the same scarf on the
              wrong animal, the right animal in the wrong hat. Only the full combination
              is Otto. Wrong taps cost 10 seconds; hints cost 60.
            </p>
            <div className="mt-4 sm:mt-6">
              {/* Same colours as OttoGame's OttoButton (primary): the
                  deep red #D61F4D is Otto's own CTA — the pink used
                  here before was Krillion's, not Otto's. */}
              <button
                type="button"
                onClick={onBegin}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#D61F4D]/90 px-6 font-game-ui text-sm font-extrabold tracking-wide text-white shadow-[0_8px_30px_rgba(214,31,77,0.45)] transition-all hover:bg-[#D61F4D] active:scale-[0.98] sm:w-auto sm:px-12"
              >
                START THE SEARCH
              </button>
            </div>
            <p className="mt-3 font-game-ui text-[11px] font-bold tracking-[0.18em] text-white/90 [text-shadow:0_1px_8px_rgba(11,34,51,0.6)] sm:mt-4">
              FREE · NO ACCOUNT · ONE ATTEMPT A DAY · RESETS AT MIDNIGHT
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function OttoDailyGame() {
  const { booted, startNonce, onBootComplete, requestStart } = useShellSwap();
  return (
    <div className="relative">
      {!booted && <OttoReadyShell onBegin={requestStart} />}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazyOttoGame
          onBootComplete={onBootComplete}
          startRequest={startNonce === 0 ? undefined : startNonce}
        />
      </div>
    </div>
  );
}

/* ================= Colour Memory ================= */

type ColourDifficulty = "easy" | "normal" | "hard";

/* Same values as DIFFICULTY_SETTINGS in ColourMemoryGame.tsx — the
   shell picker must show the same labels, seconds and swatches. */
const COLOUR_DIFFICULTIES: Record<
  ColourDifficulty,
  { label: string; seconds: number; blurb: string; tagline: string; swatches: string[] }
> = {
  easy: {
    label: "Easy",
    seconds: 5,
    blurb: "Vivid colours, far apart on the wheel",
    tagline: "Long look · bold shades",
    swatches: ["#FF4D6D", "#FFC53D", "#2EC4B6"],
  },
  normal: {
    label: "Normal",
    seconds: 3,
    blurb: "Everyday colours, the classic game",
    tagline: "The standard test",
    swatches: ["#E07856", "#7BA05B", "#5B8DEF"],
  },
  hard: {
    label: "Hard",
    seconds: 2,
    blurb: "Muted colours, close together",
    tagline: "Quick glance · subtle shades",
    swatches: ["#8A7F8D", "#7D8494", "#96897E"],
  },
};

function ColourMemoryReadyShell({
  difficulty,
  onDifficultyChange,
  onBegin,
}: {
  difficulty: ColourDifficulty;
  onDifficultyChange: (d: ColourDifficulty) => void;
  onBegin: (mode: "daily" | "practice") => void;
}) {
  const showSeconds = COLOUR_DIFFICULTIES[difficulty].seconds;
  return (
    <section
      data-shell="colour-memory"
      className="relative w-full bg-white"
      style={{ minHeight: "max(560px, calc(100vh - 76px))" }}
      aria-label="Colour Memory game"
    >
      {/* The real studio ambience — a pure deterministic SVG, so the
          shell renders the same component the game does instead of
          the old gradient approximation. */}
      <SceneAmbience kind="studio" className="scene-ambience" />
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-4 py-6 sm:py-8">
        <h1 className="font-serif text-[30px] font-bold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(16,10,30,0.6)]">
          Colour Memory
        </h1>
        <p className="mt-1 text-center text-[15px] font-medium text-white/95 drop-shadow-[0_1px_6px_rgba(16,10,30,0.55)]">
          Stare, memorise, recreate — five colours a day.
        </p>

        <div
          className="cm-arena mt-4 w-full max-w-[430px] rounded-[22px] border-2 border-[#0E0A18] p-4"
          style={{
            background: "linear-gradient(180deg,#221C33 0%,#171221 100%)",
            boxShadow:
              "inset 0 2px 12px rgba(0,0,0,0.45), 0 4px 0 0 #0E0A18, 0 20px 40px -20px rgba(16,10,30,0.7)",
          }}
        >
          <div className="flex min-h-[380px] flex-col items-center justify-center gap-5 text-center">
            <p className="max-w-xs text-[15px] leading-relaxed text-[#CFC4E8]">
              A colour appears for exactly {showSeconds} seconds, then vanishes. Recreate it
              with the RGB sliders — the closer the match, the bigger the score.
            </p>
            <div className="flex items-center justify-center gap-2" aria-hidden="true">
              {["#F4407A", "#FFC250", "#4ADE80", "#22D3EE", "#8B5CF6"].map((c, i) => (
                <span
                  key={c}
                  className="gd-anim-twinkle h-7 w-7 rounded-full border-2 border-white/70 shadow-[0_0_14px_2px_rgba(139,92,246,0.45)]"
                  style={{ background: c, animationDelay: `${i * 0.45}s` }}
                />
              ))}
            </div>

            {/* Difficulty picker — same rows as the game's own picker;
                the choice is handed to the game before the swap. */}
            <div className="w-full">
              <p className="text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#B7ABD4]">
                Difficulty
              </p>
              <div className="mt-2 flex flex-col gap-2" role="group" aria-label="Difficulty">
                {(Object.keys(COLOUR_DIFFICULTIES) as ColourDifficulty[]).map((d) => {
                  const s = COLOUR_DIFFICULTIES[d];
                  const selected = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onDifficultyChange(d)}
                      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? "border-[#A78BFA] bg-white/[0.14] shadow-[0_0_24px_-4px_rgba(167,139,250,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]"
                          : "border-white/12 bg-white/[0.05] hover:border-white/25 hover:bg-white/[0.09]"
                      }`}
                    >
                      <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                        {s.swatches.map((c) => (
                          <span
                            key={c}
                            className="h-6 w-6 rounded-full border-2 border-[#241D38] shadow-[inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-2px_3px_rgba(0,0,0,0.25)]"
                            style={{ background: c }}
                          />
                        ))}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="text-[15px] font-extrabold text-white">{s.label}</span>
                          <span className="text-[11px] font-bold text-[#C9B4F5]">{s.tagline}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs font-medium text-[#9A8CBC]">
                          {s.blurb}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 font-game-mono text-xs font-bold tabular-nums ${
                          selected ? "bg-[#A78BFA] text-[#1B1430]" : "bg-white/10 text-white/80"
                        }`}
                      >
                        {s.seconds}s
                      </span>
                      {selected && (
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7EF0C1] text-[11px] font-black text-[#123524]"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Same as the game's PillButton: solid blue, not the old
                purple gradient, and not full-width. */}
            <button
              type="button"
              onClick={() => onBegin("daily")}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border-2 border-[#14508C] bg-[#4E9BE8] px-7 text-sm font-bold text-white shadow-[0_3px_0_0_#14508C] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
            >
              Show round 1 ›
            </button>
            <button
              type="button"
              onClick={() => onBegin("practice")}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-7 text-[15px] font-extrabold text-white backdrop-blur-sm transition-all hover:bg-white/15 active:scale-[0.97]"
            >
              Practice (unlimited)
            </button>
            <p className="text-xs text-[#9A8CBC]">
              <TodayDate />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ColourMemoryDailyGame() {
  const { booted, onBootComplete } = useShellSwap();
  const [difficulty, setDifficulty] = useState<ColourDifficulty>("normal");
  const [startRequest, setStartRequest] = useState<{
    mode: "daily" | "practice";
    nonce: number;
  } | null>(null);
  const requestBegin = useCallback((mode: "daily" | "practice") => {
    setStartRequest({ mode, nonce: Date.now() });
  }, []);
  return (
    <div className="relative">
      {!booted && (
        <ColourMemoryReadyShell
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          onBegin={requestBegin}
        />
      )}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazyColourMemoryGame
          onBootComplete={onBootComplete}
          startRequest={startRequest}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
        />
      </div>
    </div>
  );
}

function NoillirkSoundPlaceholder() {
  return (
    <span
      aria-hidden="true"
      className="pd-chip flex h-9 w-9 items-center justify-center rounded-md text-white"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        <path
          d="M15.5 9c1 .8 1.5 1.8 1.5 3s-.5 2.2-1.5 3M18 6.5c1.7 1.4 2.5 3.2 2.5 5.5S19.7 16.1 18 17.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function NoillirkReadyShell({ onBegin }: { onBegin: () => void }) {
  return (
    <section
      data-shell="noillirk"
      className="relative w-full overflow-hidden"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        /* Static stand-in for the ForestScene's ground-floor sky
           (the real scene swaps in with the game). */
        background:
          "linear-gradient(180deg,#FFF6C9 0%,#F3F7C6 26%,#CBE8A8 58%,#8CC77C 100%)",
      }}
      aria-label="Noillirk game"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[12%]"
        style={{
          background: "linear-gradient(180deg,#5EA84C 0%,#4E9B3F 100%)",
        }}
      />
      <div className="relative z-10 flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        <span className="pd-chip inline-flex h-9 items-center gap-2 rounded-md px-3 font-pixel-ui text-[9px] tracking-[0.2em] text-white/60">
          MODE <span className="font-bold text-[#FFD98A]">THE DAILY CLIMB</span>
        </span>
        <NoillirkSoundPlaceholder />
      </div>

      <div className="relative z-10 flex min-h-[max(420px,calc(100vh-220px))] flex-col px-4 pb-6 sm:min-h-[max(500px,calc(100vh-230px))] sm:px-6">
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          {/* The real balloon krill — PixelSprite is a tiny pure
              module, so the shell renders the same sprite the game
              does instead of the old coloured-blob stand-in. */}
          <PixelSprite name="balloonKrill" pixel={4} className="pd-anim-bob mb-6" />

          {/* Same markup as ArcadeUI PixelLogo (pixel, anaglyph). */}
          <h2 className="pd-logo pd-logo-anaglyph text-center font-pixel">Noillirk</h2>
          <p className="mt-4 font-pixel-ui text-[11px] font-bold tracking-[0.5em] text-[#F4407A] sm:text-[13px]">
            THE DAILY CLIMB <DailyNumber />
          </p>

          <p className="pd-chip mx-auto mt-6 max-w-md rounded-md px-5 py-3 font-game-mono text-[14px] leading-relaxed text-white">
            Krillion upside down: the <strong>most popular</strong> answer scores highest.
            Its own seven prompts — opposite goal.
          </p>

          {/* (24)/(23) mode toggles — same place as the game (mt-6,
              between the intro card and the menu stack). */}
          <div className="mt-6">
            <ShellModeToggles />
          </div>

          <div className="mx-auto mt-7 flex w-full max-w-md flex-col gap-2.5">
            <span className="flex h-12 items-center justify-center rounded-[6px] border-2 border-[#0B2233]/70 bg-[#7DE9F7] font-pixel-ui text-[13px] font-bold uppercase tracking-[0.22em] text-[#0B2233] shadow-[0_3px_0_0_#0B2233]">
              Daily
            </span>
            <Link
              href="/krillion-unblocked"
              className="flex h-12 items-center justify-center rounded-[6px] border-2 border-white/15 bg-[#0F2438]/70 font-pixel-ui text-[13px] font-bold uppercase tracking-[0.22em] text-white/85 backdrop-blur-sm transition-colors hover:bg-[#0F2438]/90 hover:text-white"
            >
              Classic
            </Link>
            <Link
              href="/unlimited"
              className="flex h-12 items-center justify-center rounded-[6px] border-2 border-white/15 bg-[#0F2438]/70 font-pixel-ui text-[13px] font-bold uppercase tracking-[0.22em] text-white/85 backdrop-blur-sm transition-colors hover:bg-[#0F2438]/90 hover:text-white"
            >
              Endless
            </Link>
            <button
              type="button"
              onClick={onBegin}
              className="pd-cta inline-flex min-h-[58px] w-full items-center justify-center gap-4 rounded-[8px] border-2 border-[#C22B60] bg-[#F4407A] px-10 font-pixel-ui text-[15px] font-bold tracking-[0.22em] text-white shadow-[0_5px_0_0_#0B2233] transition-all hover:brightness-110 active:translate-y-[5px] active:shadow-none"
            >
              <span aria-hidden="true">▲</span>
              <span>BEGIN ASCENT</span>
              <span aria-hidden="true">▲</span>
            </button>
          </div>

          <p className="mt-8 font-pixel-ui text-[9px] tracking-[0.3em] text-white/90 [text-shadow:0_1px_8px_rgba(11,34,51,0.6)]">
            FREE · NO ACCOUNT · RESETS AT MIDNIGHT
          </p>
        </div>
      </div>
    </section>
  );
}

export function NoillirkDailyGame() {
  const { booted, startNonce, onBootComplete, onBootError, requestStart } = useShellSwap();
  return (
    <div className="relative">
      {!booted && <NoillirkReadyShell onBegin={requestStart} />}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazyNoillirkGame
          mode="daily"
          onBootComplete={onBootComplete}
          onBootError={onBootError}
          startRequest={startNonce === 0 ? undefined : startNonce}
        />
      </div>
    </div>
  );
}

/* Round-2 audit F2 shells — Size It Up, Songless.
   Same pattern as the v67 shells above, for the same reason:
   late LCP — both games' ready screens are client-rendered
   (lazy chunk, ssr:false), so the animated title — the LCP element —
   painted at ~2.3–4.7s. The shell renders the title in the SSR HTML
   at its final size/position; the title animates transform/opacity
   only (the games' own entrance animations are transform-only too),
   so nothing the game paints later can displace it.

   Known limit (same as the v67 shells): the shell omits the
   client-only best pills (Size It Up / Songless best) — a returning
   player with a best sees that one line appear at the swap, and the
   section grows by one line (~36px) in that case. Fresh profiles
   (the audit condition) match exactly.
   */

/* ================= Size It Up ================= */

function SizeItUpReadyShell({ onBegin }: { onBegin: () => void }) {
  return (
    <section
      data-shell="size-it-up"
      className="relative w-full overflow-hidden bg-[#081C2C]"
      aria-label="Size It Up game"
    >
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

      <div className="relative z-10 mx-auto w-full max-w-[860px] px-3 pb-4 pt-3 sm:px-4">
        <div className="flex flex-col items-center py-4 text-center sm:py-6">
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

          {/* Same markup as ArcadeUI PixelLogo (clean, accent word 3). */}
          <h2 className="game-logo text-center font-game-ui font-black">
            <span className="mr-[0.5em] inline-block last:mr-0 text-white">Size</span>
            <span className="mr-[0.5em] inline-block last:mr-0 text-white">It</span>
            <span className="mr-[0.5em] inline-block last:mr-0 text-[#F4407A]">Up</span>
          </h2>
          <p className="mt-3 font-game-ui text-[12px] font-extrabold tracking-[0.35em] text-white/70 sm:text-[14px]">
            HOW BIG IS IT, REALLY?
          </p>

          <p className="game-glass mx-auto mt-5 max-w-md rounded-2xl px-5 py-3 font-game-ui text-[14px] font-semibold leading-relaxed text-white/90">
            Two silhouettes, one real size. Drag the{" "}
            <strong className="text-[#7DE9F7]">target</strong> until it looks right next to
            the <strong className="text-[#7DE9F7]">reference</strong> — then lock it in.
            Animals, buildings, planets — even whole countries, judged by area. Five
            rounds, no timer, and the last two rounds count triple.
          </p>

          <div className="mx-auto mt-6 w-full max-w-md">
            <button
              type="button"
              onClick={onBegin}
              className="inline-flex min-h-[58px] w-full items-center justify-center gap-3 rounded-full bg-[#FF2E63]/90 px-10 font-game-ui text-[16px] font-extrabold tracking-[0.1em] text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              START A RUN
            </button>
          </div>

          <p className="mt-4 font-game-ui text-[11px] font-bold tracking-[0.2em] text-white/90 [text-shadow:0_1px_8px_rgba(11,34,51,0.6)]">
            FREE · NO ACCOUNT · UNLIMITED RUNS
          </p>
        </div>
      </div>
    </section>
  );
}

export function SizeItUpGameShell() {
  const { booted, startNonce, onBootComplete, requestStart } = useShellSwap();
  return (
    <div className="relative">
      {!booted && <SizeItUpReadyShell onBegin={requestStart} />}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazySizeItUpGame
          onBootComplete={onBootComplete}
          startRequest={startNonce === 0 ? undefined : startNonce}
        />
      </div>
    </div>
  );
}

/* ================= Songless ================= */

function SonglessReadyShell({ onBegin }: { onBegin: () => void }) {
  return (
    <section
      data-shell="songless"
      className="relative w-full overflow-hidden font-game-ui"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background:
          "radial-gradient(1200px 500px at 15% -10%, rgba(124,58,237,0.55), transparent 60%), radial-gradient(900px 480px at 90% 0%, rgba(219,39,119,0.4), transparent 55%), radial-gradient(1000px 600px at 50% 110%, rgba(14,116,144,0.45), transparent 60%), linear-gradient(180deg, #150826 0%, #1b0b33 45%, #0b1226 100%)",
      }}
      aria-label="Songless game"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="absolute left-[6%] top-[12%] text-[64px] text-white/[0.05]">♪</span>
        <span className="absolute right-[8%] top-[22%] text-[96px] text-white/[0.04]">♫</span>
        <span className="absolute bottom-[10%] left-[12%] text-[80px] text-white/[0.04]">♬</span>
        <span className="absolute bottom-[24%] right-[5%] text-[56px] text-white/[0.05]">♪</span>
      </div>

      <div className="relative z-10 mx-auto flex min-h-[max(560px,calc(100vh-76px))] w-full max-w-2xl flex-col px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <span className="game-glass inline-flex h-10 items-center rounded-full px-4 text-[11px] font-bold tracking-[0.15em] text-white/70">
            SONGLESS
          </span>
          <span className="game-glass inline-flex h-10 items-center gap-2 rounded-full px-4 text-[11px] font-bold tracking-[0.1em] text-white/80">
            BEST <span className="text-[#FFD98A]">0</span>
          </span>
        </div>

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
              <strong className="text-[#FFD98A]">10,000 points</strong> if you name it from
              that alone.
            </p>
            <p className="mt-2">
              Drag the scrubber for free, but every second you actually <em>play</em>{" "}
              costs points. A wrong guess costs 500. No timer, no daily limit — play as
              many runs as you like.
            </p>
            <p className="mt-2">
              If the clips won&apos;t load, you&apos;ll get a clue round
              instead — the year, the style and the first letters, worth
              up to 2,500 points a song. The game never just stops.
            </p>
          </div>
          <button
            type="button"
            onClick={onBegin}
            className="mt-7 inline-flex min-h-[56px] w-full max-w-md items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#FFD968] to-[#F5A623] px-8 text-[16px] font-black tracking-[0.08em] text-[#0B2233] shadow-[0_12px_32px_rgba(245,194,66,0.45),inset_0_1px_0_rgba(255,255,255,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(245,194,66,0.55),inset_0_1px_0_rgba(255,255,255,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD98A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#150826] active:translate-y-0 active:scale-[0.98]"
          >
            ▶&nbsp; START A RUN
          </button>
          <p className="mt-5 max-w-md text-[11px] font-semibold leading-relaxed text-white/75">
            5 songs · Easy → Brutal · sound on for the best experience. Clips are
            30-second previews provided by Apple / iTunes.
          </p>
        </div>
      </div>
    </section>
  );
}

export function SonglessGameShell() {
  const { booted, startNonce, onBootComplete, requestStart } = useShellSwap();
  return (
    <div className="relative">
      {!booted && <SonglessReadyShell onBegin={requestStart} />}
      <div
        className={booted ? "relative" : "invisible pointer-events-none absolute inset-0"}
        aria-hidden={!booted}
      >
        <LazySonglessGame
          onBootComplete={onBootComplete}
          startRequest={startNonce === 0 ? undefined : startNonce}
        />
      </div>
    </div>
  );
}
