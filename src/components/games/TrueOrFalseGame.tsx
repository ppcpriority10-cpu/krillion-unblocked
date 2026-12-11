"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  trueFalseDailyForDate,
  trueFalseDailyNumber,
  trueFalsePracticeDeck,
  type TrueFalseStatement,
} from "@/data/true-false";
import { formatLongDate, todayKey } from "@/lib/daily";
import {
  loadDailyRecord,
  saveDailyRecord,
  bumpStreak,
  loadStreak,
  loadBest,
  saveBestIfHigher,
  type DailyRecord,
} from "@/lib/storage";
import { trueOrFalseShare, trueOrFalsePracticeShare } from "@/lib/share";
import { MidnightCountdown } from "@/components/game/MidnightCountdown";
import { ShareBox } from "@/components/game/ShareBox";
import { SoundButton, SoundProvider, useGameSound } from "@/components/game/ArcadeUI";

/* ============================================================
   True or False — a daily true/false quiz.
   Ocean navy backdrop, aqua + krill-pink accents, white text.
   Five statements a day, one shared set for everyone, lifetime
   rotation (see src/data/true-false.ts) plus endless practice.
   Scoring is deliberately simple and fair: +100 points for every
   correct answer, 0 for a wrong one — no streak bonus, no timer,
   so a perfect round is 500 and every statement is worth the same.
   Share is a spoiler-free emoji grid (✅/❌ per statement).
   Fun pass (2026-12-10): an in-round answer streak (display only —
   the scoring above is untouched), a practice personal best kept on
   the device, a PERFECT 500 callout, T/F keyboard answers, and a
   pop on the feedback panel. No rule or scoring change.
   ============================================================ */

type Phase = "boot" | "ready" | "locked" | "playing" | "finished";
type Mode = "daily" | "practice";

const ROUND_SIZE = 5;
const POINTS_PER_CORRECT = 100;

/** Fun pass: the run of correct answers so far this round, and the
    best such run — derived from the answers, so it needs no state. */
function trailingCorrect(
  answers: boolean[],
  statements: TrueFalseStatement[]
): { current: number; best: number } {
  let cur = 0;
  let best = 0;
  for (let i = 0; i < answers.length; i++) {
    cur =
      statements[i] && answers[i] === statements[i].answer ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return { current: cur, best };
}

interface TrueFalseRecord extends DailyRecord {
  correct: number;
  grid: string[];
}

function TrueOrFalseInner() {
  const [phase, setPhase] = useState<Phase>("boot");
  const [mode, setMode] = useState<Mode>("daily");
  const [dateKey, setDateKey] = useState("");
  const [statements, setStatements] = useState<TrueFalseStatement[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [record, setRecord] = useState<TrueFalseRecord | null>(null);
  const [shareText, setShareText] = useState("");
  const [streak, setStreak] = useState(0);
  const [practiceDeck, setPracticeDeck] = useState<TrueFalseStatement[]>([]);
  const [practicePos, setPracticePos] = useState(0);
  /* Fun pass: best practice-round score on this device (0–500). */
  const [practiceBest, setPracticeBest] = useState(0);
  const { play } = useGameSound();
  const finishedRef = useRef(false);

  const correctCount = answers.filter(
    (a, i) => statements[i] && a === statements[i].answer
  ).length;
  const score = correctCount * POINTS_PER_CORRECT;
  const current = statements[index] ?? null;
  /* Fun pass: in-round answer streak — display only, no score bonus. */
  const tofRun = trailingCorrect(answers, statements);

  /* boot: today's five + locked check */
  useEffect(() => {
    const dk = todayKey();
    setDateKey(dk);
    const rec = loadDailyRecord<TrueFalseRecord>("true-or-false", dk);
    const daily = trueFalseDailyForDate(dk);
    setStreak(loadStreak("true-or-false").count);
    setPracticeBest(loadBest("true-or-false-practice"));
    if (rec) {
      setRecord(rec);
      setStatements(daily);
      setShareText(
        trueOrFalseShare(
          formatLongDate(dk),
          trueFalseDailyNumber(dk),
          rec.total,
          rec.correct,
          rec.grid,
          loadStreak("true-or-false").count
        )
      );
      setPhase("locked");
    } else {
      setPhase("ready");
    }
  }, []);

  const dealPracticeRound = useCallback(
    (deck: TrueFalseStatement[], pos: number) => {
      let d = deck;
      let p = pos;
      if (p + ROUND_SIZE > d.length) {
        d = trueFalsePracticeDeck(
          (Date.now() % 2147483647) + Math.floor(Math.random() * 100000)
        );
        p = 0;
        setPracticeDeck(d);
        setPracticePos(0);
      }
      return d.slice(p, p + ROUND_SIZE);
    },
    []
  );

  const startDaily = useCallback(() => {
    play("pop");
    const rec = loadDailyRecord<TrueFalseRecord>("true-or-false", dateKey);
    if (rec) {
      setRecord(rec);
      setStatements(trueFalseDailyForDate(dateKey));
      setShareText(
        trueOrFalseShare(
          formatLongDate(dateKey),
          trueFalseDailyNumber(dateKey),
          rec.total,
          rec.correct,
          rec.grid,
          loadStreak("true-or-false").count
        )
      );
      setPhase("locked");
      return;
    }
    setMode("daily");
    setStatements(trueFalseDailyForDate(dateKey));
    setIndex(0);
    setPicked(null);
    setAnswers([]);
    finishedRef.current = false;
    setPhase("playing");
  }, [dateKey, play]);

  const startPractice = useCallback(() => {
    play("pop");
    const deck = trueFalsePracticeDeck(
      (Date.now() % 2147483647) + Math.floor(Math.random() * 100000)
    );
    setPracticeDeck(deck);
    setPracticePos(ROUND_SIZE);
    setMode("practice");
    setStatements(deck.slice(0, ROUND_SIZE));
    setIndex(0);
    setPicked(null);
    setAnswers([]);
    finishedRef.current = false;
    setPhase("playing");
  }, [play]);

  const playAgainPractice = useCallback(() => {
    play("pop");
    const round = dealPracticeRound(practiceDeck, practicePos);
    setPracticePos((p) => p + ROUND_SIZE);
    setStatements(round);
    setIndex(0);
    setPicked(null);
    setAnswers([]);
    finishedRef.current = false;
    setPhase("playing");
  }, [dealPracticeRound, practiceDeck, practicePos, play]);

  const finish = useCallback(
    (finalAnswers: boolean[], finalStatements: TrueFalseStatement[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const correct = finalAnswers.filter(
        (a, i) => finalStatements[i] && a === finalStatements[i].answer
      ).length;
      const total = correct * POINTS_PER_CORRECT;
      const grid = finalAnswers.map((a, i) =>
        finalStatements[i] && a === finalStatements[i].answer ? "✅" : "❌"
      );
      if (mode === "daily") {
        const rec: TrueFalseRecord = {
          date: dateKey,
          total,
          max: ROUND_SIZE * POINTS_PER_CORRECT,
          correct,
          grid,
        };
        saveDailyRecord("true-or-false", rec);
        const st = bumpStreak("true-or-false", dateKey);
        setStreak(st.count);
        setRecord(rec);
        setShareText(
          trueOrFalseShare(
            formatLongDate(dateKey),
            trueFalseDailyNumber(dateKey),
            total,
            correct,
            grid,
            st.count
          )
        );
      } else {
        setShareText(trueOrFalsePracticeShare(total, correct, grid));
        /* Fun pass: best practice-round score on this device. */
        setPracticeBest(saveBestIfHigher("true-or-false-practice", total));
      }
      play("chime");
      setPhase("finished");
    },
    [dateKey, mode, play]
  );

  const answer = useCallback(
    (value: boolean) => {
      if (phase !== "playing" || picked !== null || !current) return;
      setPicked(value);
      const nextAnswers = [...answers, value];
      setAnswers(nextAnswers);
      play(value === current.answer ? "good" : "bad");
      if (nextAnswers.length >= statements.length) {
        window.setTimeout(() => finish(nextAnswers, statements), 1400);
      }
    },
    [phase, picked, current, answers, statements, finish, play]
  );

  const next = useCallback(() => {
    if (index + 1 < statements.length) {
      setIndex((i) => i + 1);
      setPicked(null);
    }
  }, [index, statements.length]);

  /* Fun pass: T for true, F for false — keyboard play while answering. */
  useEffect(() => {
    if (phase !== "playing" || picked !== null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "t") {
        e.preventDefault();
        answer(true);
      } else if (k === "f") {
        e.preventDefault();
        answer(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, picked, answer]);

  const isCorrect = picked !== null && current ? picked === current.answer : null;

  return (
    <section
      className="relative flex w-full flex-col"
      style={{
        minHeight: "max(560px, calc(100vh - 76px))",
        background:
          "linear-gradient(180deg, #0E3249 0%, #0B2233 55%, #081C2C 100%)",
      }}
      aria-label="True or False game"
    >
      <style>{`@keyframes tof-pop { 0% { transform: scale(0.96); opacity: 0.6; } 60% { transform: scale(1.02); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        .tof-pop { animation: tof-pop 0.3s ease both; }`}</style>
      <p aria-live="polite" className="sr-only">
        {phase === "playing" && current && picked !== null
          ? isCorrect
            ? "Correct. " + current.explanation
            : "Wrong. " + current.explanation
          : ""}
        {phase === "finished" &&
          ` Finished — ${correctCount} of ${statements.length} correct, ${score} points.`}
      </p>

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 sm:py-8">
        <div className="game-glass relative overflow-hidden rounded-[24px]">
          {/* header */}
          <div className="flex items-center justify-between px-5 pb-4 pt-4 sm:px-6">
            <span className="flex items-center gap-2 text-sm font-bold text-white">
              <span aria-hidden="true" className="text-base leading-none">
                ✅❌
              </span>
              True or False
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
              {mode === "practice"
                ? "Practice · endless"
                : dateKey
                  ? `Daily · #${trueFalseDailyNumber(dateKey)}`
                  : "Daily"}
            </span>
            <SoundButton clean />
          </div>

          <div className="px-5 pb-6 sm:px-6 sm:pb-7">
            {/* boot */}
            {phase === "boot" && (
              <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
                <div className="h-6 w-52 animate-pulse rounded bg-white/10" />
                <div className="h-32 w-full animate-pulse rounded-xl bg-white/10" />
                <div className="grid w-full grid-cols-2 gap-3">
                  <div className="h-16 animate-pulse rounded-xl bg-white/10" />
                  <div className="h-16 animate-pulse rounded-xl bg-white/10" />
                </div>
              </div>
            )}

            {/* locked — already played today */}
            {phase === "locked" && record && (
              <div className="min-h-[280px] text-center">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                  Today&apos;s quiz is done
                </p>
                <p className="mt-4 font-serif text-3xl font-black text-white">
                  {record.correct} of {ROUND_SIZE} correct · {record.total} points
                </p>
                <p className="mt-2 text-[15px] text-white/85">
                  <span aria-hidden="true">{record.grid.join("")}</span>
                  {streak > 0 ? ` · 🔥 ${streak}-day streak` : ""} — five fresh
                  statements at midnight.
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
                  Practice — endless statements ›
                </button>
              </div>
            )}

            {/* ready */}
            {phase === "ready" && (
              <div className="min-h-[280px] text-center">
                <h2 className="font-serif text-[30px] font-black leading-[1.15] text-white sm:text-[36px]">
                  True or false? Five statements. No guessing twice.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-white/85">
                  Read each statement and tap TRUE or FALSE. Every correct answer
                  scores 100 points — a perfect round is 500. After each answer
                  you get a one-line explanation, so you learn something either way.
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
                      Today&apos;s five
                    </span>
                    <span className="mt-1.5 block text-sm leading-relaxed text-white/85">
                      One shared set, the same for everyone today. One attempt a day.
                    </span>
                    <span className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all group-hover:brightness-105">
                      Play today&apos;s quiz ›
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
                      Random statements, as many rounds as you like. No streak, no daily lock.
                    </span>
                    {practiceBest > 0 && (
                      <span className="mt-2 block text-sm font-bold text-[#F5C242]">
                        Practice best: {practiceBest} / 500
                      </span>
                    )}
                    <span className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#FF2E63]/90 px-6 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all group-hover:brightness-105">
                      Play practice ›
                    </span>
                  </button>
                </div>
                <div className="game-glass mt-4 grid grid-cols-3 divide-x divide-white/10 rounded-2xl px-2 py-3">
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">👆</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">Tap TRUE or FALSE</p>
                    <p className="text-[11px] leading-snug text-white/75">Big buttons, one tap</p>
                  </div>
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">💯</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">100 points each</p>
                    <p className="text-[11px] leading-snug text-white/75">Perfect round is 500</p>
                  </div>
                  <div className="px-2">
                    <p className="text-lg" aria-hidden="true">🔥</p>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-white">Daily streak</p>
                    <p className="text-[11px] leading-snug text-white/75">Come back tomorrow</p>
                  </div>
                </div>
              </div>
            )}

            {/* playing */}
            {phase === "playing" && current && (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold text-white/75">
                    Statement {index + 1} of {statements.length}
                    {mode === "daily" && streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}
                  </p>
                  <p className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
                    Score {score} / 500
                  </p>
                  {tofRun.current >= 2 && (
                    <p className="rounded-full bg-[#F5C242]/20 px-3 py-1 text-xs font-black text-[#F5C242]">
                      🔥 {tofRun.current} IN A ROW
                    </p>
                  )}
                </div>
                {/* progress dots */}
                <div className="mt-3 flex gap-1.5" aria-hidden="true">
                  {statements.map((s, i) => (
                    <span
                      key={s.id}
                      className={`h-2 flex-1 rounded-full ${
                        i < answers.length
                          ? answers[i] === statements[i].answer
                            ? "bg-[#22C55E]"
                            : "bg-[#FF2E63]"
                          : i === index
                            ? "bg-[#7DE9F7]"
                            : "bg-white/15"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-5 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DE9F7]">
                  {current.category}
                </p>
                <p className="mt-2 min-h-[72px] text-center font-serif text-[24px] font-black leading-snug text-white sm:text-[28px]">
                  {current.statement}
                </p>
                {picked === null ? (
                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => answer(true)}
                      className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-[#22C55E] px-4 py-4 text-white shadow-[0_8px_30px_rgba(34,197,94,0.4)] transition-all hover:brightness-110 active:translate-y-0.5"
                      aria-label="Answer true"
                    >
                      <span className="text-2xl" aria-hidden="true">✓</span>
                      <span className="mt-0.5 text-lg font-black tracking-wide">TRUE</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => answer(false)}
                      className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-[#FF2E63] px-4 py-4 text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-110 active:translate-y-0.5"
                      aria-label="Answer false"
                    >
                      <span className="text-2xl" aria-hidden="true">✕</span>
                      <span className="mt-0.5 text-lg font-black tracking-wide">FALSE</span>
                    </button>
                  </div>
                ) : (
                  <div
                    className={`tof-pop mt-6 rounded-2xl border p-4 text-center ${
                      isCorrect
                        ? "border-[#22C55E]/50 bg-[#22C55E]/15"
                        : "border-[#FF2E63]/50 bg-[#FF2E63]/15"
                    }`}
                  >
                    <p className="text-lg font-black text-white">
                      {isCorrect ? "✓ Correct! +100" : "✕ Wrong — the answer is " + (current.answer ? "TRUE" : "FALSE")}
                    </p>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-white/85">
                      {current.explanation}
                    </p>
                    {index + 1 < statements.length ? (
                      <button
                        type="button"
                        onClick={next}
                        className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#FF2E63]/90 px-8 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5"
                      >
                        Next statement ›
                      </button>
                    ) : (
                      <p className="mt-4 text-sm font-bold text-white/75">
                        Working out your score…
                      </p>
                    )}
                  </div>
                )}
                <p className="mt-4 text-center text-xs text-white/60">
                  {mode === "daily"
                    ? "Daily round — your result is saved when you finish all five."
                    : "Practice — this round never touches your daily result or streak."}{" "}
                  Tip: press T for true, F for false.
                </p>
              </div>
            )}

            {/* finished */}
            {phase === "finished" && (
              <div className="min-h-[280px] text-center">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                  {mode === "practice" ? "Practice round done" : "Today's quiz done"}
                </p>
                <p className="mt-4 font-serif text-3xl font-black text-white">
                  {correctCount} of {statements.length} correct · {score} points
                </p>
                <p className="mt-2 text-[15px] text-white/85">
                  <span aria-hidden="true">
                    {answers.map((a, i) => (statements[i] && a === statements[i].answer ? "✅" : "❌")).join("")}
                  </span>
                  {mode === "daily" && streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}
                </p>
                {correctCount === statements.length && statements.length > 0 && (
                  <p className="mt-2 text-[15px] font-black text-[#F5C242]">
                    ★ PERFECT 500 — every statement right!
                  </p>
                )}
                {mode === "practice" && practiceBest > 0 && (
                  <p className="mt-1 text-[13px] font-bold text-white/70">
                    Practice best: {practiceBest} / 500
                    {tofRun.best >= 3 ? ` · best run this round: ${tofRun.best} correct in a row` : ""}
                  </p>
                )}
                <div className="mx-auto mt-4 max-w-md text-left">
                  <ul className="space-y-2">
                    {statements.map((s, i) => (
                      <li key={s.id} className="flex items-start gap-2 text-left text-[13px] leading-snug text-white/85">
                        <span aria-hidden="true" className="shrink-0">
                          {answers[i] === s.answer ? "✅" : "❌"}
                        </span>
                        <span>
                          {s.statement} <span className="text-white/60">— {s.explanation}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                {mode === "daily" && (
                  <div className="game-glass mx-auto mt-5 max-w-xs rounded-2xl p-4 text-white/85">
                    <MidnightCountdown />
                  </div>
                )}
                {shareText && (
                  <div className="mt-5 text-left">
                    <ShareBox text={shareText} dark />
                  </div>
                )}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {mode === "practice" ? (
                    <button
                      type="button"
                      onClick={playAgainPractice}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#FF2E63]/90 px-8 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                    >
                      Play another five ›
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startPractice}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#FF2E63]/90 px-8 text-sm font-bold text-white shadow-[0_8px_30px_rgba(255,46,99,0.45)] transition-all hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                    >
                      Practice — endless statements ›
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        {mode === "daily" && (
          <p className="mt-3 text-center text-xs text-white/60">
            Play the daily once — then warm up in practice. Share with{" "}
            <span aria-hidden="true">✅❌</span> — never the answers.
          </p>
        )}
      </div>
    </section>
  );
}

export function TrueOrFalseGame() {
  return (
    <SoundProvider>
      <TrueOrFalseInner />
    </SoundProvider>
  );
}
