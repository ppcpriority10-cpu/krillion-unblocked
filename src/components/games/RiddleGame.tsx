"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RIDDLES, type Riddle } from "@/data/riddles";
import { loadBest, saveBestIfHigher } from "@/lib/storage";
import { riddleShare } from "@/lib/share";
import { ShareBox } from "@/components/game/ShareBox";
import { SoundProvider, useGameSound } from "@/components/game/ArcadeUI";

/* ============================================================
   Riddle — the 19th game, first monthly new game (2026-12-10).
   Unlimited: a shuffled deck of 150 original riddles, no repeat
   until the deck is exhausted, then it reshuffles. 100 points per
   correct answer. A wrong answer reveals the right one and the
   run carries on — only End run finishes it. Personal best is
   stored on the player's own device.
   Fun pass (2026-12-10): a correct-answer streak with a chime at
   every 5-in-a-row milestone, a deck-progress bar, an "on fire"
   callout while the streak runs, a shake on a wrong pick, and
   accuracy + best streak on the run summary. Scoring is unchanged
   — the streak is display only, still 100 points per correct answer.
   ============================================================ */

const ACCENT = "#7E22CE";
const POINTS_PER_CORRECT = 100;
const ADVANCE_DELAY_MS = 1500;

type Phase = "idle" | "playing" | "over";

/** Fisher–Yates shuffle of a fresh copy. */
function shuffledDeck(): Riddle[] {
  const deck = [...RIDDLES];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function RiddleInner() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [deck, setDeck] = useState<Riddle[]>([]);
  const [deckIdx, setDeckIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [grid, setGrid] = useState<string[]>([]);
  const [best, setBest] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  /* Fun pass: consecutive correct answers this run, and the best
     such run — display only, the score is still 100 per correct. */
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [shareText, setShareText] = useState("");
  const advanceTimer = useRef<number | null>(null);
  const { play, soundOn, toggle } = useGameSound();

  const current: Riddle | null =
    phase === "playing" ? (deck[deckIdx] ?? null) : null;

  useEffect(() => {
    setBest(loadBest("riddle"));
    return () => {
      if (advanceTimer.current !== null) window.clearTimeout(advanceTimer.current);
    };
  }, []);

  const startRun = useCallback(() => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    setDeck(shuffledDeck());
    setDeckIdx(0);
    setPicked(null);
    setScore(0);
    setCorrect(0);
    setAnswered(0);
    setGrid([]);
    setStreak(0);
    setBestStreak(0);
    setIsNewBest(false);
    setShareText("");
    setPhase("playing");
  }, []);

  const advance = useCallback(() => {
    setPicked(null);
    setDeckIdx((i) => {
      if (i + 1 >= deck.length) {
        // Deck exhausted — reshuffle and start from the top.
        setDeck(shuffledDeck());
        return 0;
      }
      return i + 1;
    });
  }, [deck.length]);

  const pick = useCallback(
    (option: number) => {
      if (phase !== "playing" || picked !== null || !current) return;
      const wasCorrect = option === current.answer;
      setPicked(option);
      setAnswered((n) => n + 1);
      setGrid((g) => [...g, wasCorrect ? "✅" : "❌"]);
      /* Fun pass: the streak is the reward for a correct first guess —
         it climbs on every right answer, resets on a wrong one, and
         every 5 in a row earns a chime. */
      const newStreak = wasCorrect ? streak + 1 : 0;
      setStreak(newStreak);
      if (newStreak > bestStreak) setBestStreak(newStreak);
      if (wasCorrect) {
        setScore((s) => s + POINTS_PER_CORRECT);
        setCorrect((n) => n + 1);
        play("good");
        if (newStreak > 0 && newStreak % 5 === 0) play("chime");
      } else {
        play("bad");
      }
      advanceTimer.current = window.setTimeout(advance, ADVANCE_DELAY_MS);
    },
    [phase, picked, current, play, advance, streak, bestStreak]
  );

  const endRun = useCallback(() => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    const finalBest = saveBestIfHigher("riddle", score);
    const newBest = score > 0 && score > best;
    setBest(finalBest);
    setIsNewBest(newBest);
    setShareText(riddleShare(score, correct, answered, grid, finalBest, newBest));
    setPhase("over");
  }, [score, correct, answered, grid, best]);

  /* ---------- keyboard play: keys 1–4 pick an option ---------- */
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        pick(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, pick]);

  return (
    <section
      className="site-theme w-full bg-background"
      style={{ minHeight: "max(560px, calc(100vh - 76px))" }}
      aria-label="Riddle game"
    >
      <style>{`@keyframes riddle-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }
        .riddle-shake { animation: riddle-shake 0.4s ease; }`}</style>
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-6 sm:py-8">
        <h1 className="text-[30px] font-black tracking-tight text-ink">Riddle</h1>
        <p className="mt-1 text-center text-[15px] font-medium text-muted-foreground">
          {"One riddle, four answers — only one of them is right."}
        </p>

        {/* score chip */}
        {(phase === "playing" || phase === "over") && (
          <div className="mt-3 flex items-center justify-center gap-6 rounded-2xl border border-border bg-card px-6 py-2.5">
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-ink">
                {score}
              </span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                {"SCORE"}
              </span>
            </span>
            <span className="h-9 w-px bg-border" aria-hidden="true" />
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-ink">
                {correct}/{answered}
              </span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                {"CORRECT"}
              </span>
            </span>
            <span className="h-9 w-px bg-border" aria-hidden="true" />
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-ink">
                {/* live best: the run's score counts the moment it passes the stored best */}
                {Math.max(best, score)}
              </span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                {"BEST"}
              </span>
            </span>
            <span className="h-9 w-px bg-border" aria-hidden="true" />
            <span className="text-center">
              <span className="block font-mono text-2xl font-bold tabular-nums text-ink">
                🔥 {streak}
              </span>
              <span className="block text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                {"STREAK"}
              </span>
            </span>
          </div>
        )}

        <div className="mt-4 w-full rounded-[22px] border border-border bg-card p-5 shadow-sm sm:p-6">
          {/* idle */}
          {phase === "idle" && (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-5 text-center">
              <p
                className="flex h-16 w-16 items-center justify-center rounded-full text-4xl font-black text-white"
                style={{ background: ACCENT }}
                aria-hidden="true"
              >
                ?
              </p>
              <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground">
                {"150 original riddles, shuffled into a fresh deck every run. Pick the one right answer from four — each correct answer is worth 100 points. A wrong answer shows you the right one and the run carries on. No timer, no lives, no daily lock: play until you choose to end the run."}
              </p>
              <button
                type="button"
                onClick={() => {
                  play("click");
                  startRun();
                }}
                className="inline-flex min-h-[46px] items-center justify-center rounded-full px-7 text-sm font-bold text-white shadow-sm transition-all hover:brightness-110 active:translate-y-0.5"
                style={{ background: ACCENT }}
              >
                {"Play"} ›
              </button>
              <p className="text-xs text-muted-foreground">
                {"Unlimited runs · personal best {best} · 150 riddles".replace(
                  "{best}",
                  best > 0 ? String(best) : "—"
                )}
              </p>
            </div>
          )}

          {/* playing */}
          {phase === "playing" && current && (
            <div className="min-h-[380px]">
              <p className="text-center font-mono text-xs font-bold uppercase tracking-[0.22em] text-muted-foreground">
                {"Riddle {n} · 150 in the deck".replace("{n}", String(answered + 1))}
              </p>
              {/* Fun pass: how far through the shuffled deck this run is. */}
              <div
                className="mx-auto mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-secondary"
                role="img"
                aria-label={`Deck progress ${deckIdx + 1} of 150 riddles`}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${((deckIdx + 1) / 150) * 100}%`,
                    background: ACCENT,
                  }}
                />
              </div>
              <p
                role="status"
                aria-live="polite"
                className="mt-4 text-center text-xl font-bold leading-snug text-ink sm:text-2xl"
              >
                {current.riddle}
              </p>

              <div className="mt-6 space-y-3" role="group" aria-label="Possible answers">
                {current.options.map((option, i) => {
                  const isCorrect = i === current.answer;
                  const isPicked = picked === i;
                  const revealed = picked !== null;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => pick(i)}
                      disabled={revealed}
                      aria-label={`Option ${i + 1}: ${option}`}
                      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] font-semibold transition-all sm:text-base ${
                        revealed && isCorrect
                          ? "ku-anim-pop border-green-600 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100"
                          : revealed && isPicked
                            ? "riddle-shake border-red-500 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100"
                            : revealed
                              ? "border-border bg-background text-muted-foreground opacity-70"
                              : "border-border bg-background text-ink hover:border-[#7E22CE] hover:bg-[#7E22CE]/5 cursor-pointer"
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black"
                        style={
                          revealed && isCorrect
                            ? { borderColor: "#16a34a", background: "#16a34a", color: "#fff" }
                            : revealed && isPicked
                              ? { borderColor: "#dc2626", background: "#dc2626", color: "#fff" }
                              : { borderColor: ACCENT, color: ACCENT }
                        }
                        aria-hidden="true"
                      >
                        {revealed && isCorrect ? "✓" : revealed && isPicked ? "✕" : i + 1}
                      </span>
                      <span className="flex-1">{option}</span>
                      {revealed && isCorrect && (
                        <span className="shrink-0 text-xs font-black uppercase tracking-wide text-green-700 dark:text-green-300">
                          {"+100"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-center text-[11px] font-bold tracking-wide text-muted-foreground">
                {picked === null
                  ? streak >= 5
                    ? `🔥 On fire — ${streak} correct in a row!`
                    : "Tip: press keys 1–4, or tap an answer"
                  : picked === current.answer
                    ? "Correct! +100 — next riddle coming up…"
                    : "Not quite — the answer was “{answer}”. Next riddle coming up…".replace(
                        "{answer}",
                        current.options[current.answer]
                      )}
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggle}
                  aria-pressed={soundOn}
                  className="rounded-full border border-border bg-background px-4 py-2 text-xs font-bold text-ink transition-colors hover:bg-secondary"
                >
                  {soundOn ? "Sound: ON ♪" : "Sound: OFF ✕"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    endRun();
                  }}
                  className="rounded-full border border-border bg-background px-4 py-2 text-xs font-bold text-ink transition-colors hover:bg-secondary"
                >
                  {"End run"}
                </button>
              </div>
            </div>
          )}

          {/* over */}
          {phase === "over" && (
            <div className="flex min-h-[380px] flex-col items-center justify-center text-center">
              <p role="status" className="text-xl font-bold text-ink">
                {isNewBest ? `🏆 ${"New personal best"}` : "Run over"}
              </p>
              <p className="ku-anim-pop mt-4 font-mono text-6xl font-black tabular-nums text-ink">
                {score}
              </p>
              <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {"{correct} correct out of {answered} · personal best {best}"
                  .replace("{correct}", String(correct))
                  .replace("{answered}", String(answered))
                  .replace("{best}", String(best))}
              </p>
              <p className="mt-2 text-sm font-semibold text-muted-foreground">
                {"Accuracy {pct}% · best streak {bs} in a row"
                  .replace(
                    "{pct}",
                    String(answered > 0 ? Math.round((correct / answered) * 100) : 0)
                  )
                  .replace("{bs}", String(bestStreak))}
              </p>
              {shareText && (
                <div className="mt-5 w-full">
                  <ShareBox text={shareText} label={"Share your run"} accent={ACCENT} />
                </div>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    startRun();
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full px-7 text-sm font-bold text-white shadow-sm transition-all hover:brightness-110 active:translate-y-0.5"
                  style={{ background: ACCENT }}
                >
                  {"Play again"} ›
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play("click");
                    window.location.assign("/true-or-false");
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-border bg-background px-6 text-sm font-bold text-ink transition-colors hover:bg-secondary"
                >
                  {"Try True or False"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function RiddleGame() {
  return (
    <SoundProvider>
      <RiddleInner />
    </SoundProvider>
  );
}
