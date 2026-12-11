"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  groupUpPuzzleForDate,
  groupUpPracticePuzzle,
  GROUP_COLOR_EMOJI,
  GROUP_COLOR_STYLE,
  type GroupUpGroup,
  type GroupUpPuzzle,
} from "@/data/group-up";
import { formatLongDate, todayKey } from "@/lib/daily";
import {
  loadDailyRecord,
  saveDailyRecord,
  bumpStreak,
  loadStreak,
  readJSON,
  writeJSON,
  type DailyRecord,
} from "@/lib/storage";
import { groupUpShare, groupUpPracticeShare, SITE_URL } from "@/lib/share";
import { MidnightCountdown } from "@/components/game/MidnightCountdown";
import { ShareBox } from "@/components/game/ShareBox";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";

/* ============================================================
   Group Up — sort sixteen words into four hidden groups of four.
   Ocean navy backdrop, aqua + krill-pink accents, white text.
   One shared puzzle a day (seeded from the date, lifetime rotation)
   plus endless practice. Four mistakes allowed; each solved group
   locks in with its colour and the link explained. Share is a
   spoiler-free emoji grid (🟨🟩🟦🟪).
   Fun pass (2026-12-10): a clean-solve combo (groups in a row since
   the last mistake), a LAST MISTAKE warning, a pop when a group
   locks in, a FLAWLESS banner for a no-mistake win, and practice
   personal bests (fewest mistakes on a win) on the device. No rule
   or scoring change — the combo and bests are display only.
   ============================================================ */

type Phase = "boot" | "ready" | "locked" | "playing" | "finished";
type Mode = "daily" | "practice";

const MAX_MISTAKES = 4;

/* Fun pass (2026-12-10): practice personal bests live on the device —
   fewest mistakes on a practice win, plus win/flawless counts. Lower
   mistakes is better, so this is kept separately from saveBestIfHigher. */
const PRACTICE_BEST_KEY = "krillion:group-up:practice-best";

interface PracticeBest {
  wins: number;
  flawless: number;
  bestMistakes: number;
}

const EMPTY_PRACTICE_BEST: PracticeBest = {
  wins: 0,
  flawless: 0,
  bestMistakes: 99,
};

interface GroupUpRecord extends DailyRecord {
  mistakes: number;
  won: boolean;
  grid: string[];
}

function tileFont(word: string): string {
  if (word.length <= 5) return "text-[15px] sm:text-base";
  if (word.length <= 8) return "text-[13px] sm:text-[15px]";
  return "text-[11px] sm:text-[13px]";
}

/** The four emoji rows of a finished game, in solve order. */
function gridRows(solved: GroupUpGroup[], remaining: GroupUpGroup[]): string[] {
  return [...solved, ...remaining].map((g) =>
    GROUP_COLOR_EMOJI[g.color].repeat(4)
  );
}

function GroupUpInner() {
  const [phase, setPhase] = useState<Phase>("boot");
  const [mode, setMode] = useState<Mode>("daily");
  const [dateKey, setDateKey] = useState("");
  const [puzzle, setPuzzle] = useState<GroupUpPuzzle | null>(null);
  const [grid, setGrid] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [solved, setSolved] = useState<GroupUpGroup[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [record, setRecord] = useState<GroupUpRecord | null>(null);
  const [shareText, setShareText] = useState("");
  const [streak, setStreak] = useState(0);
  const [won, setWon] = useState(false);
  /* Fun pass: groups solved in a row since the last mistake, and the
     practice personal best (fewest mistakes on a win). */
  const [cleanRun, setCleanRun] = useState(0);
  const [practiceBest, setPracticeBest] = useState<PracticeBest>(
    EMPTY_PRACTICE_BEST
  );
  const { play } = useGameSound();
  const finishedRef = useRef(false);

  /* boot: daily puzzle + locked check */
  useEffect(() => {
    const dk = todayKey();
    setDateKey(dk);
    const rec = loadDailyRecord<GroupUpRecord>("group-up", dk);
    const p = groupUpPuzzleForDate(dk);
    setPuzzle(p);
    setGrid(p.words);
    setStreak(loadStreak("group-up").count);
    setPracticeBest(
      readJSON<PracticeBest>(PRACTICE_BEST_KEY, EMPTY_PRACTICE_BEST)
    );
    if (rec) {
      setRecord(rec);
      setWon(rec.won);
      setMistakes(rec.mistakes);
      setShareText(
        groupUpShare(formatLongDate(dk), p.number, rec.grid, rec.mistakes, rec.won)
      );
      setPhase("locked");
    } else {
      setPhase("ready");
    }
  }, []);

  const startDaily = useCallback(() => {
    play("pop");
    /* Never replay a finished daily — show the locked screen instead. */
    const rec = loadDailyRecord<GroupUpRecord>("group-up", dateKey);
    if (rec) {
      const p0 = groupUpPuzzleForDate(dateKey);
      setRecord(rec);
      setWon(rec.won);
      setMistakes(rec.mistakes);
      setShareText(
        groupUpShare(formatLongDate(dateKey), p0.number, rec.grid, rec.mistakes, rec.won)
      );
      setPhase("locked");
      return;
    }
    const p = groupUpPuzzleForDate(dateKey);
    setMode("daily");
    setPuzzle(p);
    setGrid(p.words);
    setSelected([]);
    setSolved([]);
    setMistakes(0);
    setMessage("");
    setWon(false);
    setCleanRun(0);
    finishedRef.current = false;
    setPhase("playing");
  }, [dateKey, play]);

  const startPractice = useCallback(() => {
    play("pop");
    const p = groupUpPracticePuzzle();
    setMode("practice");
    setPuzzle(p);
    setGrid(p.words);
    setSelected([]);
    setSolved([]);
    setMistakes(0);
    setMessage("");
    setWon(false);
    setCleanRun(0);
    finishedRef.current = false;
    setPhase("playing");
  }, [play]);

  const finish = useCallback(
    (didWin: boolean, finalSolved: GroupUpGroup[], finalMistakes: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setWon(didWin);
      const remaining = (puzzle?.groups ?? []).filter(
        (g) => !finalSolved.some((s) => s.categoryId === g.categoryId)
      );
      const rows = gridRows(finalSolved, remaining);
      if (mode === "daily") {
        const rec: GroupUpRecord = {
          date: dateKey,
          total: finalSolved.length,
          max: 4,
          mistakes: finalMistakes,
          won: didWin,
          grid: rows,
        };
        saveDailyRecord("group-up", rec);
        const st = bumpStreak("group-up", dateKey);
        setStreak(st.count);
        setRecord(rec);
        setShareText(
          groupUpShare(
            formatLongDate(dateKey),
            puzzle?.number ?? 0,
            rows,
            finalMistakes,
            didWin
          )
        );
      } else {
        setShareText(groupUpPracticeShare(rows, finalMistakes, didWin));
        /* Fun pass: practice personal best — fewest mistakes on a win. */
        if (didWin) {
          const prev = readJSON<PracticeBest>(
            PRACTICE_BEST_KEY,
            EMPTY_PRACTICE_BEST
          );
          const next: PracticeBest = {
            wins: prev.wins + 1,
            flawless:
              prev.flawless + (finalMistakes === 0 ? 1 : 0),
            bestMistakes: Math.min(prev.bestMistakes, finalMistakes),
          };
          writeJSON(PRACTICE_BEST_KEY, next);
          setPracticeBest(next);
        }
      }
      play("chime");
      setPhase("finished");
    },
    [dateKey, mode, play, puzzle]
  );

  const toggleWord = (word: string) => {
    if (phase !== "playing") return;
    play("click");
    setSelected((sel) => {
      if (sel.includes(word)) return sel.filter((w) => w !== word);
      if (sel.length >= 4) return sel;
      return [...sel, word];
    });
  };

  const shuffleGrid = () => {
    play("whoosh");
    setGrid((g) => {
      const out = [...g];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    });
  };

  const submit = () => {
    if (phase !== "playing" || selected.length !== 4 || !puzzle) return;
    const group = puzzle.groups.find((g) =>
      g.words.every((w) => selected.includes(w))
    );
    if (group) {
      const nextSolved = [...solved, group];
      setSolved(nextSolved);
      setGrid((g) => g.filter((w) => !group.words.includes(w)));
      setSelected([]);
      setMessage(`${group.name} — ${group.link}.`);
      setCleanRun((c) => c + 1);
      play("good");
      if (nextSolved.length === 4) {
        finish(true, nextSolved, mistakes);
      }
      return;
    }
    /* Wrong: "one away" if three of the four belong to one group. */
    const oneAway = puzzle.groups.some(
      (g) => g.words.filter((w) => selected.includes(w)).length === 3
    );
    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    setSelected([]);
    setCleanRun(0);
    setShakeKey((k) => k + 1);
    play("bad");
    if (nextMistakes >= MAX_MISTAKES) {
      setMessage("Out of mistakes — here are the four groups.");
      finish(false, solved, nextMistakes);
    } else {
      setMessage(
        oneAway
          ? "One away! Three of those four belong together."
          : "Not a group — try a different four."
      );
    }
  };

  const remainingGroups = useMemo(
    () =>
      (puzzle?.groups ?? []).filter(
        (g) => !solved.some((s) => s.categoryId === g.categoryId)
      ),
    [puzzle, solved]
  );

  const announce = message;

  return (
    <section
      className="relative flex w-full flex-col"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background:
          "linear-gradient(180deg, #0E3249 0%, #0B2233 55%, #081C2C 100%)",
      }}
      aria-label="Group Up game"
    >
      <style>{`@keyframes groupup-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }
        @keyframes gu-pop { 0% { transform: scale(0.96); opacity: 0.6; } 60% { transform: scale(1.02); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        .gu-pop { animation: gu-pop 0.35s ease both; }`}</style>
      <p aria-live="polite" className="sr-only">
        {announce}
        {phase === "finished" &&
          (won
            ? ` Finished — all four groups solved with ${mistakes} mistake${mistakes === 1 ? "" : "s"}.`
            : ` Out of mistakes — ${solved.length} of 4 groups solved.`)}
      </p>

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 sm:py-8">
        <div className="game-glass relative overflow-hidden rounded-[24px]">
          {/* header */}
          <div className="flex items-center justify-between px-5 pb-4 pt-4 sm:px-6">
            <span className="flex items-center gap-2 text-sm font-bold text-white">
              <span className="grid grid-cols-2 gap-[3px]" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#F5C242]" />
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#3FA97C]" />
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#3E7CB1]" />
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#8E6CC8]" />
              </span>
              Group Up
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
              {mode === "practice"
                ? "Practice · endless"
                : puzzle
                  ? `Daily · Puzzle #${puzzle.number}`
                  : "Daily"}
            </span>
            <SoundButton clean />
          </div>

          <div className="px-5 pb-6 sm:px-6 sm:pb-7">
            {/* boot */}
            {phase === "boot" && (
              <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
                <div className="h-6 w-52 animate-pulse rounded bg-white/10" />
                <div className="grid w-full grid-cols-4 gap-2">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-14 animate-pulse rounded-xl bg-white/10" />
                  ))}
                </div>
              </div>
            )}

            {/* locked — already played today */}
            {phase === "locked" && record && (
              <div className="min-h-[280px] text-center">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                  Today&apos;s groups are done
                </p>
                <p className="mt-4 font-serif text-3xl font-black text-white">
                  {record.won ? "All four grouped!" : `${record.total} of 4 groups`}
                </p>
                <p className="mt-2 text-[15px] text-white/85">
                  {record.mistakes} mistake{record.mistakes === 1 ? "" : "s"} used
                  {streak > 0 ? ` · 🔥 ${streak}-day streak` : ""} — fresh groups at midnight.
                </p>
                <div className="game-glass mx-auto mt-5 max-w-xs rounded-2xl p-4 text-white/85">
                  <MidnightCountdown />
                </div>
                {shareText && (
                  <div className="mt-5 text-left">
                    <ShareBox text={shareText} dark />
                  </div>
                )}
                <button
                  type="button"
                  onClick={startPractice}
                  className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#FF2E63]/90 px-8 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                >
                  Practice — endless groups ›
                </button>
              </div>
            )}

            {/* ready */}
            {phase === "ready" && (
              <div className="min-h-[280px] text-center">
                <h2 className="font-serif text-[30px] font-black leading-[1.15] text-white sm:text-[36px]">
                  Sixteen words. Four hidden links.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-white/85">
                  Sort the grid into 4 groups of 4 that share one connection each.
                  Four mistakes allowed — solve them all before you run out.
                </p>
                <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={startDaily}
                    className="game-glass group rounded-3xl p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#7DE9F7]/60"
                  >
                    <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#7DE9F7]">
                      Daily · {formatLongDate(dateKey)}
                    </span>
                    <span className="mt-2 block font-serif text-[22px] font-black leading-tight text-white">
                      Today&apos;s puzzle
                    </span>
                    <span className="mt-1.5 block text-sm leading-relaxed text-white/85">
                      One shared puzzle, the same for everyone today. One attempt a day.
                    </span>
                    <span className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all group-hover:brightness-105">
                      Play today&apos;s groups ›
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={startPractice}
                    className="game-glass group rounded-3xl p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#F5C242]/60"
                  >
                    <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5C242]">
                      Practice · endless
                    </span>
                    <span className="mt-2 block font-serif text-[22px] font-black leading-tight text-white">
                      Warm up first
                    </span>
                    <span className="mt-1.5 block text-sm leading-relaxed text-white/85">
                      Random groups, as many rounds as you like. No streak, no daily lock.
                    </span>
                    {practiceBest.wins > 0 && (
                      <span className="mt-2 block text-sm font-bold text-[#F5C242]">
                        Practice best: {practiceBest.bestMistakes} mistake
                        {practiceBest.bestMistakes === 1 ? "" : "s"} ·{" "}
                        {practiceBest.wins} win{practiceBest.wins === 1 ? "" : "s"}
                        {practiceBest.flawless > 0
                          ? ` · ${practiceBest.flawless} flawless`
                          : ""}
                      </span>
                    )}
                    <span className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all group-hover:brightness-105">
                      Play practice ›
                    </span>
                  </button>
                </div>
                <div className="game-glass mt-4 grid grid-cols-3 divide-x divide-white/10 rounded-2xl px-2 py-3">
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">🧩</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">Tap 4 words</p>
                    <p className="text-[11px] leading-snug text-white/75">Then submit the group</p>
                  </div>
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">🎨</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">Solved = locked in</p>
                    <p className="text-[11px] leading-snug text-white/75">Each group keeps its colour</p>
                  </div>
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">✖️</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">4 mistakes</p>
                    <p className="text-[11px] leading-snug text-white/75">The fourth ends the round</p>
                  </div>
                </div>
              </div>
            )}

            {/* playing + finished share the board */}
            {(phase === "playing" || phase === "finished") && puzzle && (
              <div>
                {/* mistakes */}
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold text-white/75">
                    {phase === "finished"
                      ? won
                        ? "All four groups solved!"
                        : "Out of mistakes — the groups were:"
                      : `${solved.length} of 4 groups solved`}
                    {phase === "playing" && cleanRun >= 2
                      ? ` · 🔥 ${cleanRun} clean in a row`
                      : ""}
                    {phase === "playing" && mode === "daily" && streak > 0
                      ? ` · 🔥 ${streak}-day streak`
                      : ""}
                  </p>
                  <p className="flex items-center gap-1.5" aria-label={`${MAX_MISTAKES - mistakes} mistakes left`}>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-white/75">Mistakes</span>
                    {mistakes === MAX_MISTAKES - 1 && phase === "playing" && (
                      <span className="animate-pulse rounded-full bg-[#FF2E63] px-2 py-0.5 text-[10px] font-black tracking-wide text-white">
                        LAST ONE
                      </span>
                    )}
                    {Array.from({ length: MAX_MISTAKES }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-full ${i < MAX_MISTAKES - mistakes ? "bg-[#7DE9F7]" : "bg-white/20"}`}
                      />
                    ))}
                  </p>
                </div>

                {/* solved groups */}
                {solved.map((g) => {
                  const style = GROUP_COLOR_STYLE[g.color];
                  return (
                    <div
                      key={g.categoryId}
                      className="gu-pop mt-2 rounded-xl px-3 py-2.5"
                      style={{ background: style.bg, color: style.text }}
                    >
                      <p className="text-sm font-black leading-tight">{g.name}</p>
                      <p className="text-xs font-semibold leading-snug opacity-90">
                        {g.words.join(" · ")} — {g.link}
                      </p>
                    </div>
                  );
                })}

                {/* on a loss, reveal the groups that were missed */}
                {phase === "finished" &&
                  !won &&
                  remainingGroups.map((g) => {
                    const style = GROUP_COLOR_STYLE[g.color];
                    return (
                      <div
                        key={g.categoryId}
                        className="mt-2 rounded-xl px-3 py-2.5"
                        style={{ background: style.bg, color: style.text }}
                      >
                        <p className="text-sm font-black leading-tight">{g.name}</p>
                        <p className="text-xs font-semibold leading-snug opacity-90">
                          {g.words.join(" · ")} — {g.link}
                        </p>
                      </div>
                    );
                  })}

                {/* the grid */}
                {phase === "playing" && (
                  <div
                    key={shakeKey}
                    className="mt-3 grid grid-cols-4 gap-2"
                    style={shakeKey > 0 ? { animation: "groupup-shake 0.4s ease" } : undefined}
                    role="group"
                    aria-label="Word grid — tap four words that share a link"
                  >
                    {grid.map((word) => {
                      const isSelected = selected.includes(word);
                      return (
                        <button
                          key={word}
                          type="button"
                          onClick={() => toggleWord(word)}
                          aria-pressed={isSelected}
                          className={`flex min-h-[56px] items-center justify-center rounded-xl px-1 py-2 text-center font-bold uppercase leading-tight transition-all sm:min-h-[64px] ${
                            isSelected
                              ? "bg-[#7DE9F7] text-[#081C2C] shadow-[0_0_0_2px_#7DE9F7]"
                              : "bg-white/10 text-white hover:bg-white/20 active:scale-[0.97]"
                          } ${tileFont(word)}`}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* feedback line */}
                <p
                  className={`mt-3 min-h-[20px] text-center text-sm font-semibold ${
                    message.startsWith("Not a group") || message.startsWith("One away") || message.startsWith("Out of mistakes")
                      ? "text-[#FF8FA8]"
                      : "text-[#7DE9F7]"
                  }`}
                >
                  {phase === "playing" ? message : ""}
                </p>

                {/* controls */}
                {phase === "playing" && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={shuffleGrid}
                      className="game-glass inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full px-4 text-sm font-bold text-[#7DE9F7] transition-all hover:brightness-110 active:translate-y-0.5"
                    >
                      Shuffle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected([]);
                        play("click");
                      }}
                      disabled={selected.length === 0}
                      className="game-glass inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full px-4 text-sm font-bold text-white/85 transition-all hover:brightness-110 active:translate-y-0.5 disabled:opacity-40"
                    >
                      Deselect
                    </button>
                    <button
                      type="button"
                      onClick={submit}
                      disabled={selected.length !== 4}
                      className="inline-flex min-h-[48px] flex-[2] items-center justify-center rounded-full bg-[#FF2E63]/90 px-4 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
                    >
                      Submit group ({selected.length}/4)
                    </button>
                  </div>
                )}

                {/* finished: share + next steps */}
                {phase === "finished" && (
                  <div className="mt-4">
                    <p className="text-center text-[15px] text-white/85">
                      {won
                        ? `Solved with ${mistakes} mistake${mistakes === 1 ? "" : "s"}.`
                        : `${solved.length} of 4 groups found.`}
                      {mode === "daily" && streak > 0 ? ` 🔥 ${streak}-day streak` : ""}
                    </p>
                    {won && mistakes === 0 && (
                      <p className="mt-2 text-center text-[15px] font-black text-[#F5C242]">
                        ★ FLAWLESS — all four groups, no mistakes!
                      </p>
                    )}
                    {shareText && (
                      <div className="mt-4 text-left">
                        <ShareBox text={shareText} dark />
                      </div>
                    )}
                    <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                      {mode === "daily" ? (
                        <>
                          <button
                            type="button"
                            onClick={startPractice}
                            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                          >
                            Practice — endless groups ›
                          </button>
                          <a
                            href="/word-hunt"
                            className="game-glass inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full px-6 text-sm font-bold text-[#7DE9F7] transition-all hover:brightness-110 active:translate-y-0.5"
                          >
                            Play Word Hunt ›
                          </a>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={startPractice}
                            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                          >
                            New practice puzzle ›
                          </button>
                          <button
                            type="button"
                            onClick={startDaily}
                            className="game-glass inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full px-6 text-sm font-bold text-[#7DE9F7] transition-all hover:brightness-110 active:translate-y-0.5"
                          >
                            Back to today&apos;s puzzle ›
                          </button>
                        </>
                      )}
                    </div>
                    {mode === "daily" && (
                      <div className="game-glass mx-auto mt-4 max-w-xs rounded-2xl p-4 text-center text-white/85">
                        <MidnightCountdown />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <p className="mt-5 text-center text-xs font-semibold text-white/75">
          {mode === "practice"
            ? "Practice never touches your daily result or streak"
            : "One shared puzzle a day · four groups · four mistakes · fresh at midnight"}
        </p>
        {mode === "daily" && (
          <p className="mt-1 text-center text-xs font-semibold text-white/75">
            Play the daily once — then warm up in practice. Share with{" "}
            <a className="text-[#7DE9F7] underline" href={SITE_URL + "/group-up"}>
              {SITE_URL.replace("https://", "")}/group-up
            </a>
          </p>
        )}
      </div>
    </section>
  );
}

export function GroupUpGame() {
  return (
    <SoundProvider>
      <GroupUpInner />
    </SoundProvider>
  );
}
