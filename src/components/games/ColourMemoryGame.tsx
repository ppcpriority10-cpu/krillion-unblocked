"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { GameLoader } from "@/components/site/GameLoader";
import { mulberry32, seedFromString, formatLongDate, todayKey } from "@/lib/daily";
import { colourMatchPoints, type RGB } from "@/lib/scoring";
import {
  loadDailyRecord,
  saveDailyRecord,
  type DailyRecord,
} from "@/lib/storage";
import { colourShare } from "@/lib/share";
import { MidnightCountdown } from "@/components/game/MidnightCountdown";
import { ShareBox } from "@/components/game/ShareBox";
import { ChallengeAFriend } from "@/components/game/ChallengeAFriend";
import { SceneAmbience } from "@/components/game/SceneAmbience";
import { SoundProvider, useGameSound } from "@/components/game/ArcadeUI";
import { awardBadge } from "@/lib/badges";

/* ============================================================
   Colour Memory — dark colour-lab style.
   Illustrated studio backdrop, one dark lab card, glowing
   swatches and RGB sliders. Stare · memorise · recreate.
   ============================================================ */

type Phase = "boot" | "locked" | "ready" | "show" | "input" | "result" | "finished";

interface ColourRecord extends DailyRecord {
  best?: number;
  difficulty?: Difficulty;
}

type Difficulty = "easy" | "normal" | "hard";

const DIFFICULTY_SETTINGS: Record<
  Difficulty,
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

function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = l - c / 2;
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function makeTargetsFromRng(rng: () => number, rounds: number, difficulty: Difficulty): RGB[] {
  const out: RGB[] = [];
  if (difficulty === "easy") {
    // Vivid colours with hues spread well apart around the wheel.
    const base = rng() * 360;
    for (let i = 0; i < rounds; i++) {
      const h = (base + (i * 360) / rounds + (rng() - 0.5) * 24 + 360) % 360;
      const s = 0.7 + rng() * 0.3;
      const l = 0.35 + rng() * 0.3;
      out.push(hslToRgb(h, s, l));
    }
    return out;
  }
  if (difficulty === "hard") {
    // Muted colours clustered inside a narrow hue band.
    const base = rng() * 360;
    for (let i = 0; i < rounds; i++) {
      const h = (base + (rng() - 0.5) * 60 + 360) % 360;
      const s = 0.12 + rng() * 0.23;
      const l = 0.3 + rng() * 0.4;
      out.push(hslToRgb(h, s, l));
    }
    return out;
  }
  for (let i = 0; i < rounds; i++) {
    const h = rng() * 360;
    const s = 0.35 + rng() * 0.6;
    const l = 0.25 + rng() * 0.5;
    out.push(hslToRgb(h, s, l));
  }
  return out;
}

/** Daily colours: deterministic per day AND per difficulty. */
function makeTargets(dateKey: string, rounds: number, difficulty: Difficulty): RGB[] {
  const rng = mulberry32(seedFromString(`colour:${dateKey}:${difficulty}`));
  return makeTargetsFromRng(rng, rounds, difficulty);
}

/** One unseeded colour for practice rounds. */
function makeRandomTarget(difficulty: Difficulty): RGB {
  const rng = mulberry32((Math.random() * 2 ** 31) | 0);
  const made = makeTargetsFromRng(rng, 1, difficulty);
  return made[0] ?? { r: 128, g: 128, b: 128 };
}

const css = (c: RGB) => `rgb(${c.r}, ${c.g}, ${c.b})`;

/** "#RRGGBB" — shown only AFTER a round is scored, never during the show. */
const hex = (c: RGB) =>
  `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

/** playdaily-style pill button (blue, dark border, offset shadow) */
function PillButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { play } = useGameSound();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled) {
          play("click");
          onClick?.();
        }
      }}
      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border-2 border-[#14508C] bg-[#4E9BE8] px-7 text-sm font-bold text-white shadow-[0_3px_0_0_#14508C] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none disabled:opacity-55 ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

/** Difficulty picker — three full-width cards, each with its own
    illustrative swatch trio so the level is clear at a glance. */
function DifficultyPicker({
  value,
  onChange,
}: {
  value: Difficulty;
  onChange: (d: Difficulty) => void;
}) {
  const { play } = useGameSound();
  return (
    <div className="w-full">
      <p className="text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#B7ABD4]">
        Difficulty
      </p>
      <div className="mt-2 flex flex-col gap-2" role="group" aria-label="Difficulty">
        {(Object.keys(DIFFICULTY_SETTINGS) as Difficulty[]).map((d) => {
          const s = DIFFICULTY_SETTINGS[d];
          const selected = value === d;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                play("click");
                onChange(d);
              }}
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
  );
}

function ColourMemoryInner({
  onBootComplete,
  startRequest,
  difficulty: difficultyProp,
  onDifficultyChange,
}: {
  onBootComplete?: (phase: "ready" | "locked") => void;
  startRequest?: { mode: "daily" | "practice"; nonce: number } | null;
  difficulty?: Difficulty;
  onDifficultyChange?: (d: Difficulty) => void;
}) {
  const [phase, setPhase] = useState<Phase>("boot");
  const [dateKey, setDateKey] = useState("");
  const [targets, setTargets] = useState<RGB[]>([]);
  const [round, setRound] = useState(0);
  const [sliders, setSliders] = useState<RGB>({ r: 128, g: 128, b: 128 });
  const [points, setPoints] = useState<number[]>([]);
  /* Practice sessions never save a daily record, so the session's
     best round lives here only — shown on the result screen. */
  const [practiceBest, setPracticeBest] = useState(0);
  const [last, setLast] = useState<{ target: RGB; guess: RGB; pts: number } | null>(null);
  const [difficulty, setDifficultyState] = useState<Difficulty>(difficultyProp ?? "normal");
  /* Shell-owned difficulty: the shell picker (pre-swap) and the
     game's own picker (post-swap) both funnel through this setter
     so they never disagree. */
  const setDifficulty = useCallback(
    (d: Difficulty) => {
      setDifficultyState(d);
      onDifficultyChange?.(d);
    },
    [onDifficultyChange],
  );
  useEffect(() => {
    if (difficultyProp !== undefined) setDifficultyState(difficultyProp);
  }, [difficultyProp]);
  const [mode, setMode] = useState<"daily" | "practice">("daily");
  const [showLeft, setShowLeft] = useState(DIFFICULTY_SETTINGS.normal.seconds);
  const [record, setRecord] = useState<ColourRecord | null>(null);
  const [shareText, setShareText] = useState("");
  const { play } = useGameSound();

  const showSeconds = DIFFICULTY_SETTINGS[difficulty].seconds;

  /* boot */
  useEffect(() => {
    const dk = todayKey();
    setDateKey(dk);
    const rec = loadDailyRecord<ColourRecord>("colour", dk);
    if (rec) {
      setRecord(rec);
      setPhase("locked");
      return;
    }
    setPhase("ready");
  }, []);

  /* LCP shell handoff (see src/components/site/ReadyShell.tsx):
     tell the shell the boot resolved and honour a shell button tap
     that arrived while booting. All props optional — the game works
     unchanged when no shell passes them. */
  useEffect(() => {
    if (phase === "ready" || phase === "locked") onBootComplete?.(phase);
  }, [phase, onBootComplete]);
  useEffect(() => {
    if (!startRequest || phase !== "ready") return;
    if (startRequest.mode === "practice") startPractice();
    else startDaily();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startRequest, phase]);

  /* (5) a11y: the show countdown ticks every 100 ms — far too fast
     to announce per tick. One polite live region speaks only the
     two moments that matter: the colour appears ("Round N —
     memorise the colour") and the input opens ("Your turn").
     Timing and visuals unchanged. */
  const [showAnnouncement, setShowAnnouncement] = useState("");
  useEffect(() => {
    if (phase === "show") {
      setShowAnnouncement(
        "Round {n} — memorise the colour".replace("{n}", String(round + 1))
      );
    } else if (phase === "input") {
      setShowAnnouncement("Your turn — rebuild the colour from memory");
    } else if (showAnnouncement !== "") {
      setShowAnnouncement("");
    }
  }, [phase, round, showAnnouncement]);

  /* reveal countdown (length depends on difficulty) */
  useEffect(() => {
    if (phase !== "show") return;
    const started = Date.now();
    setShowLeft(showSeconds);
    play("flip");
    const id = window.setInterval(() => {
      const left = Math.max(0, showSeconds - (Date.now() - started) / 1000);
      setShowLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        setSliders({ r: 128, g: 128, b: 128 });
        setPhase("input");
      }
    }, 100);
    return () => window.clearInterval(id);
     
  }, [phase, round, showSeconds]);

  const total = useMemo(() => points.reduce((s, p) => s + p, 0), [points]);
  const best = useMemo(() => (points.length ? Math.max(...points) : 0), [points]);

  /* persist + share on finish (daily game only — practice never reaches here) */
  useEffect(() => {
    if (phase !== "finished" || mode !== "daily") return;
    play("chime");
    const rec: ColourRecord = { date: dateKey, total, max: 500, best, difficulty };
    saveDailyRecord("colour", rec);
    setRecord(rec);
    setShareText(colourShare(formatLongDate(dateKey), total, best));
     
  }, [phase]);

  const target = targets[round];

  const submitMatch = () => {
    if (phase !== "input" || !target) return;
    const pts = colourMatchPoints(target, sliders);
    setLast({ target, guess: sliders, pts });
    setPoints((p) => [...p, pts]);
    if (mode === "practice") setPracticeBest((b) => Math.max(b, pts));
    /* Badge: a round at 95%+ earns "True Eye". */
    if (pts >= 95) awardBadge("colour-95", `${pts}% round ${round + 1}`);
    setPhase("result");
    play(pts >= 70 ? "good" : pts >= 40 ? "pop" : "bad");
  };

  const startDaily = () => {
    setMode("daily");
    setPoints([]);
    setRound(0);
    setLast(null);
    setTargets(makeTargets(dateKey, 5, difficulty));
    setPhase("show");
  };

  const startPractice = () => {
    setMode("practice");
    setPoints([]);
    setRound(0);
    setLast(null);
    setTargets([makeRandomTarget(difficulty)]);
    setPhase("show");
  };

  const leavePractice = () => {
    setMode("daily");
    setPoints([]);
    setRound(0);
    setLast(null);
    setTargets([]);
    setPhase(record ? "locked" : "ready");
  };

  const nextRound = () => {
    if (mode === "practice") {
      // Unlimited rounds: deal one fresh random colour and keep going.
      setTargets((t) => [...t, makeRandomTarget(difficulty)]);
      setRound((r) => r + 1);
      setPhase("show");
      return;
    }
    if (round + 1 >= targets.length) {
      setPhase("finished");
    } else {
      setRound((r) => r + 1);
      setPhase("show");
    }
  };

  const sliderRows: { key: keyof RGB; label: string; track: string }[] = [
    { key: "r", label: "Red", track: "linear-gradient(to right, #000, #f00)" },
    { key: "g", label: "Green", track: "linear-gradient(to right, #000, #0f0)" },
    { key: "b", label: "Blue", track: "linear-gradient(to right, #000, #00f)" },
  ];

  return (
    <section
      className="relative w-full bg-white"
      style={{ minHeight: "max(560px, calc(100vh - 76px))" }}
      aria-label="Colour Memory game"
    >
      <SceneAmbience kind="studio" className="scene-ambience" />
      {/* (5) a11y: polite announcer for the memorise countdown — one
          announcement per round (start + "your turn"), never per tick. */}
      <span className="sr-only" role="status" aria-live="polite">
        {showAnnouncement}
      </span>
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-4 py-6 sm:py-8">
        <h1 className="font-serif text-[30px] font-bold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(16,10,30,0.6)]">Colour Memory</h1>
        <p className="mt-1 text-center text-[15px] font-medium text-white/95 drop-shadow-[0_1px_6px_rgba(16,10,30,0.55)]">
          Stare, memorise, recreate — five colours a day.
        </p>

        {(phase === "show" || phase === "input" || phase === "result") && (
          <>
          <div className="pd-chip mt-3 flex items-center justify-center gap-6 rounded-2xl px-6 py-2.5">
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-[#C9B4F5]">
                {round + 1}/{targets.length || 5}
              </span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-white/60">ROUND</span>
            </span>
            <span className="h-9 w-px bg-white/25" aria-hidden="true" />
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-white">{total}</span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-white/60">SCORE</span>
            </span>
          </div>
          {/* round dots: done green, current violet, rest pale */}
          <div className="mt-3 flex items-center gap-1.5" aria-label={`Round ${round + 1} of ${targets.length || 5}`}>
            {Array.from({ length: targets.length || 5 }, (_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${i < points.length ? "bg-[#7EF0C1]" : i === round ? "bg-[#A78BFA]" : "bg-white/25"}`}
              />
            ))}
          </div>
          </>
        )}

        {/* the lab card */}
        <div
          className="cm-arena mt-4 w-full max-w-[430px] rounded-[22px] border-2 border-[#0E0A18] p-4"
          style={{
            background: "linear-gradient(180deg,#221C33 0%,#171221 100%)",
            boxShadow:
              "inset 0 2px 12px rgba(0,0,0,0.45), 0 4px 0 0 #0E0A18, 0 20px 40px -20px rgba(16,10,30,0.7)",
          }}
        >
          {/* boot — pretty loader (beauty 15), not an empty dark box */}
          {phase === "boot" && <GameLoader tone="dark" compact />}

          {/* locked */}
          {phase === "locked" && record && (
            <div className="flex min-h-[380px] flex-col items-center justify-center text-center">
              <p className="text-xs font-bold tracking-[0.2em] text-[#C9B4F5]">COLOURS MATCHED</p>
              <p className="mt-3 font-serif text-3xl font-black text-white">
                {record.total}
                <span className="text-lg text-white/50"> / 500</span>
              </p>
              <p className="mt-1 text-sm text-[#B7ABD4]">
                Best round <strong>{record.best}%</strong> match
              </p>
              <div className="mt-5 w-full max-w-xs rounded-2xl bg-white p-3 shadow-sm">
                <MidnightCountdown />
              </div>
              <PillButton className="mt-6" onClick={() => window.location.assign("/sequence")}>
                Train memory in Sequence ›
              </PillButton>
            </div>
          )}

          {/* ready */}
          {phase === "ready" && (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-5 text-center">
              <p className="max-w-xs text-[15px] leading-relaxed text-[#CFC4E8]">
                A colour appears for exactly {showSeconds} seconds, then vanishes. Recreate it with the
                RGB sliders — the closer the match, the bigger the score.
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
              <DifficultyPicker value={difficulty} onChange={setDifficulty} />
              <PillButton onClick={startDaily}>Show round 1 ›</PillButton>
              <button
                type="button"
                onClick={startPractice}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-7 text-[15px] font-extrabold text-white backdrop-blur-sm transition-all hover:bg-white/15 active:scale-[0.97]"
              >
                Practice (unlimited)
              </button>
              <p className="text-xs text-[#9A8CBC]">{formatLongDate(dateKey)}</p>
            </div>
          )}

          {/* show phase */}
          {phase === "show" && target && (
            <div className="min-h-[380px]">
              <div
                className="ku-anim-pop flex aspect-video w-full items-end justify-center rounded-2xl"
                style={{
                  backgroundColor: css(target),
                  boxShadow: `0 0 44px 2px ${css(target)}66, 0 14px 30px -14px rgba(0,0,0,0.55)`,
                }}
              >
                <span className="mb-3 rounded-full bg-black/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                  Memorise this colour
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-[#C9B4F5] transition-[width] duration-100 ease-linear"
                  style={{ width: `${(showLeft / showSeconds) * 100}%` }}
                />
              </div>
              {/* (5) a11y: aria-live="off" — the countdown ticks every
                  100 ms; the polite announcer above speaks the round
                  start/end instead. */}
              <p className="mt-2 text-center font-mono text-sm font-bold tabular-nums text-[#B7ABD4]" aria-live="off">
                {Math.ceil(showLeft)}s
              </p>
            </div>
          )}

          {/* input phase */}
          {phase === "input" && (
            <div className="min-h-[380px]">
              <p className="text-center font-serif text-lg font-bold text-white">
                Rebuild the colour from memory
              </p>
              <div className="mt-4 flex flex-col gap-4">
                <div
                  className="h-16 w-full rounded-2xl border border-white/15"
                  style={{
                    backgroundColor: css(sliders),
                    boxShadow: `0 0 26px 1px ${css(sliders)}55, inset 0 2px 6px rgba(255,255,255,0.25)`,
                  }}
                  aria-hidden="true"
                />
                {sliderRows.map((row) => (
                  <div key={row.key}>
                    <div className="flex items-center justify-between font-mono text-xs font-bold text-[#B7ABD4]">
                      <span>{row.label}</span>
                      {/* Type-in: sliders were drag-only with no way to type
                          a value (baseline bug). Type 0–255, or use ↑/↓ —
                          it stays in sync with the slider. */}
                      <input
                        type="number"
                        min={0}
                        max={255}
                        step={1}
                        value={sliders[row.key]}
                        aria-label={`${row.label} value, 0 to 255`}
                        onChange={(e) => {
                          const v = e.target.value === "" ? 0 : Number(e.target.value);
                          if (Number.isNaN(v)) return;
                          setSliders((s) => ({ ...s, [row.key]: Math.max(0, Math.min(255, Math.round(v))) }));
                        }}
                        className="w-16 rounded-md border border-white/25 bg-white/10 px-2 py-1 text-right text-xs font-bold tabular-nums text-white focus:border-[#A78BFA] focus:outline-none"
                      />
                    </div>
                    <Slider
                      value={[sliders[row.key]]}
                      min={0}
                      max={255}
                      step={1}
                      onValueChange={(vals) => {
                        setSliders((s) => ({ ...s, [row.key]: vals[0] ?? 0 }));
                      }}
                      onValueCommit={() => play("type")}
                      aria-label={`${row.label} channel`}
                      /* 20px thumbs (up from the 16px default) so the
                         sliders are comfortable touch targets on phones. */
                      className="mt-2 py-1 [&_[data-slot='slider-thumb']]:h-5 [&_[data-slot='slider-thumb']]:w-5"
                    />
                    <div
                      className="mt-1 h-1.5 w-full rounded-full opacity-60"
                      style={{ background: row.track }}
                      aria-hidden="true"
                    />
                  </div>
                ))}
                <PillButton onClick={submitMatch} className="w-full">
                  Lock in my colour
                </PillButton>
                <p className="text-center text-xs text-[#9A8CBC]">
                  Tip: drag a slider, type a number 0–255, or nudge with ↑ ↓ keys
                </p>
              </div>
            </div>
          )}

          {/* result phase */}
          {phase === "result" && last && (
            <div className="min-h-[380px] text-center">
              <p className="font-serif text-lg font-bold text-white">Round {round + 1} result</p>
              <div className="mx-auto mt-4 flex max-w-xs items-stretch justify-center gap-3">
                <div className="flex-1">
                  <div
                    className="aspect-square w-full rounded-2xl"
                    style={{
                      backgroundColor: css(last.target),
                      boxShadow: `0 0 30px 1px ${css(last.target)}55`,
                    }}
                  />
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7ABD4]">
                    Target
                  </p>
                  {/* target hex — shown only now the round is scored,
                      never during the 3-second show */}
                  <p className="mt-0.5 font-mono text-sm font-bold text-white">
                    {hex(last.target)}
                  </p>
                </div>
                <div className="flex-1">
                  <div
                    className="aspect-square w-full rounded-2xl"
                    style={{
                      backgroundColor: css(last.guess),
                      boxShadow: `0 0 30px 1px ${css(last.guess)}55`,
                    }}
                  />
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7ABD4]">
                    Yours
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-white">
                    {hex(last.guess)}
                  </p>
                </div>
              </div>
              <p className="pd-anim-pop mt-4 font-serif text-5xl font-black tabular-nums text-white">
                {last.pts}%
              </p>
              <p className="mt-1 text-sm text-[#B7ABD4]">
                <strong className="text-white">+{last.pts} pts</strong> · running total {points.reduce((s, p) => s + p, 0)}
              </p>
              <p className="mt-2 text-sm font-bold text-white">
                {last.pts >= 95
                  ? "👁️ Perfect eye — nearly identical!"
                  : last.pts >= 85
                    ? "So close — a hair off!"
                    : last.pts >= 70
                      ? "Good eye!"
                      : last.pts >= 40
                        ? "Getting warmer…"
                        : "Way off — that one was tricky."}
              </p>
              {(() => {
                const diffs = (["r", "g", "b"] as const).map((k) => ({
                  k,
                  d: Math.abs(last.target[k] - last.guess[k]),
                }));
                const worst = diffs.reduce((a, b) => (b.d > a.d ? b : a));
                const label = worst.k === "r" ? "Red" : worst.k === "g" ? "Green" : "Blue";
                return worst.d > 0 ? (
                  <p className="mt-1 text-xs text-[#9A8CBC]">
                    Furthest off: {label} by {worst.d} — aim{" "}
                    {last.guess[worst.k] < last.target[worst.k] ? "higher" : "lower"} next time.
                  </p>
                ) : null;
              })()}
              {mode === "practice" && (
                <p className="mt-1 text-xs text-[#9A8CBC]">
                  Practice best this session: {practiceBest}%
                </p>
              )}
              <div className="mt-6">
                <PillButton onClick={nextRound}>
                  {mode === "practice" || round + 1 < targets.length ? "Next colour ›" : "See results ›"}
                </PillButton>
              </div>
              {mode === "practice" && (
                <button
                  type="button"
                  onClick={leavePractice}
                  className="mt-4 text-sm font-bold text-[#B7ABD4] underline underline-offset-4 hover:text-white"
                >
                  Back to daily ›
                </button>
              )}
            </div>
          )}

          {/* finished */}
          {phase === "finished" && (
            <div className="min-h-[380px] text-center">
              <p className="pd-anim-pop font-serif text-5xl font-black tabular-nums text-white">
                {total}
                <span className="text-2xl text-white/50"> / 500</span>
              </p>
              <p className="mt-2 text-sm text-[#B7ABD4]">
                Best round: <strong className="text-white">{best}%</strong> match
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {total >= 450
                  ? "🦅 Eagle eye — superb memory!"
                  : total >= 350
                    ? "Sharp eye — well remembered!"
                    : total >= 250
                      ? "Warming up — the colours are getting clearer."
                      : "Keep practising — your eye will sharpen."}
              </p>
              <div className="mt-5 space-y-2 text-left">
                {points.map((p, i) => (
                  <div
                    key={i}
                    className="pd-anim-rise flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/8 px-4 py-2.5"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <span className="font-serif text-sm font-semibold text-white">
                      Round {i + 1}{i === points.indexOf(best) ? " ★" : ""}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#B7ABD4]">
                        {hex(targets[i])}
                      </span>
                      <span
                        className="h-5 w-10 rounded border border-white/20"
                        style={{ backgroundColor: css(targets[i]) }}
                        aria-label={`Target colour round ${i + 1}`}
                      />
                    </span>
                    <span className="rounded-full bg-[#EAF4E4] px-2.5 py-1 font-mono text-xs font-bold text-[#2F6B33]">
                      +{p}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <ShareBox text={shareText} />
              </div>
              <ChallengeAFriend text={shareText} dark />
              <div className="mt-5 rounded-2xl bg-white p-4 text-sm text-[#6E6E6E]">
                <MidnightCountdown />
              </div>
              <PillButton className="mt-6" onClick={() => window.location.assign("/sequence")}>
                Next: Sequence ›
              </PillButton>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export interface ColourMemoryGameProps {
  onBootComplete?: (phase: "ready" | "locked") => void;
  startRequest?: { mode: "daily" | "practice"; nonce: number } | null;
  difficulty?: Difficulty;
  onDifficultyChange?: (d: Difficulty) => void;
}

export function ColourMemoryGame(props: ColourMemoryGameProps) {
  return (
    <SoundProvider>
      <ColourMemoryInner {...props} />
    </SoundProvider>
  );
}
