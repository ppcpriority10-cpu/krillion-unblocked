"use client";

/**
 * Shared engine for the three answer games.
 * Krillion (mode "rare"), Noillirk (mode "common") and Krillion City
 * (mode "rare") all run this state machine; the components only differ
 * in theme and copy.
 *
 * Answers are NOT bundled: the bank index holds prompt texts only and
 * each prompt's tiers load on demand (see loadPromptTiers in
 * @/data/prompts). The day's 7 are prefetched at boot, so by the time
 * a question starts its tiers are already cached.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PROMPTS,
  dailyPrompts,
  loadPromptTiers,
  prefetchPromptTiers,
  type GameKey,
  type PromptEntry,
  type PromptTiers,
} from "@/data/prompts";
import {
  buildAnswerIndex,
  lookupAnswer,
  missedTier,
  tierForTierKey,
  type AnswerIndex,
  type ScoringMode,
  type Tier,
} from "@/lib/scoring";
import {
  formatLongDate,
  mulberry32,
  shuffled,
  todayKey,
} from "@/lib/daily";
import {
  bumpStreak,
  loadBest,
  loadDailyRecord,
  saveBestIfHigher,
  saveDailyRecord,
  type DailyRecord,
} from "@/lib/storage";
import { krillionCityShare, krillionShare, noillirkShare } from "@/lib/share";

export interface PromptResult {
  promptId: string;
  promptText: string;
  answer: string;
  tier: Tier;
}

export type PromptPhase =
  | "boot"
  | "locked"
  | "ready"
  | "question"
  | "reveal"
  | "finished";

export interface PromptDailyRecord extends DailyRecord {
  emojis?: string[];
  streak?: number;
}

/** (25) resume snapshot accepted as `initialState` by usePromptGame. */
export interface PromptGameInitialState {
  index: number;
  results: PromptResult[];
  session?: { score: number; count: number };
  deckIds?: string[];
}

interface Options {
  gameKey: GameKey;
  scoring: ScoringMode;
  daily: boolean;
  promptsPerGame: number;
  secondsPerPrompt: number;
  /** (24) relaxed: skip the per-question timer AND skip
      finishDaily (no daily record, no streak bump). */
  relaxed?: boolean;
  /** (25) resume: start mid-game from a saved snapshot. */
  initialState?: PromptGameInitialState;
  /** (26) yesterday: play a past date's daily set — a "YYYY-MM-DD"
      key, normally yesterdayKey(). The lock check is skipped (a
      replay is always playable) and the deck + share date come
      from this key instead of today. Must be combined with
      relaxed: true (the game components force it) so finishDaily
      never writes a record for the replay. */
  playDateKey?: string;
}

/** Fallback when a prompt's answers fail to load: every answer is No Catch. */
const EMPTY_TIERS: PromptTiers = {
  krillion: [],
  deepCut: [],
  rare: [],
  schooler: [],
  clever: [],
  plankton: [],
};

export function usePromptGame(opts: Options) {
  const [phase, setPhase] = useState<PromptPhase>("boot");
  const [dateKey, setDateKey] = useState("");
  const [deck, setDeck] = useState<PromptEntry[]>([]);
  const [index, setIndex] = useState(0);
  const [tiers, setTiers] = useState<PromptTiers | null>(null);
  const [answersReady, setAnswersReady] = useState(false);
  const [results, setResults] = useState<PromptResult[]>([]);
  const [timeLeft, setTimeLeft] = useState(opts.secondsPerPrompt);
  const [lastTier, setLastTier] = useState<Tier | null>(null);
  const [lastAnswer, setLastAnswer] = useState("");
  const [streak, setStreak] = useState(0);
  const [record, setRecord] = useState<PromptDailyRecord | null>(null);
  const [session, setSession] = useState({ score: 0, count: 0 });
  const [unlimitedBest, setUnlimitedBest] = useState(0);

  const answeredRef = useRef(false);

  /* ---------- boot: resolve date, lock state and deck ---------- */
  useEffect(() => {
    // (26) yesterday: the deck (and share date) come from the
    // requested date, not today.
    const dk = opts.playDateKey ?? todayKey();
    setDateKey(dk);
    setUnlimitedBest(loadBest(`${opts.gameKey}-unlimited`));
    const init = opts.initialState;
    if (opts.daily) {
      // (26) yesterday: never lock — a replay is always playable,
      // even if today was already played.
      if (!opts.playDateKey) {
        const rec = loadDailyRecord<PromptDailyRecord>(opts.gameKey, dk);
        if (rec) {
          setRecord(rec);
          setPhase("locked");
          return;
        }
      }
      const d = dailyPrompts(dk, opts.gameKey);
      // (25) resume: reorder today's deck by the saved ids when
      // they still match (same day, same 7 prompts).
      let deckToUse = d;
      if (init?.deckIds?.length) {
        const byId = new Map(d.map((p) => [p.id, p]));
        const reordered = init.deckIds
          .map((id) => byId.get(id))
          .filter((p): p is PromptEntry => p !== undefined);
        if (reordered.length === d.length) deckToUse = reordered;
      }
      setDeck(deckToUse);
      // Prefetch the day's 7 answer files so no question ever waits.
      prefetchPromptTiers(deckToUse.map((p) => p.id));
      if (init && init.index < deckToUse.length) {
        setIndex(init.index);
        setResults(init.results ?? []);
        if (init.session) setSession(init.session);
        setPhase("question");
        return;
      }
    } else {
      // (25) resume: rebuild the exact stored shuffle for unlimited;
      // fall back to a fresh shuffle when the ids don't resolve.
      let deckToUse: PromptEntry[] | null = null;
      if (init?.deckIds?.length) {
        const byId = new Map(PROMPTS.map((p) => [p.id, p]));
        const reordered = init.deckIds
          .map((id) => byId.get(id))
          .filter((p): p is PromptEntry => p !== undefined);
        if (reordered.length === init.deckIds.length) deckToUse = reordered;
      }
      const d = deckToUse ?? shuffled(PROMPTS, mulberry32(Date.now() >>> 0));
      setDeck(d);
      prefetchPromptTiers(d.slice(0, 5).map((p) => p.id));
      if (init && deckToUse && init.index < d.length) {
        setIndex(init.index);
        setResults(init.results ?? []);
        if (init.session) setSession(init.session);
        setPhase("question");
        return;
      }
    }
    setPhase("ready");
  }, []);

  /* ---------- load the current prompt's answers (lazy bank) ---------- */
  useEffect(() => {
    const prompt = deck[index];
    if (!prompt) return;
    let cancelled = false;
    setTiers(null);
    setAnswersReady(false);
    // Prefetch the next two prompts too, so Unlimited never waits either.
    prefetchPromptTiers(deck.slice(index + 1, index + 3).map((p) => p.id));
    loadPromptTiers(prompt.id).then((t) => {
      if (cancelled) return;
      setTiers(t ?? EMPTY_TIERS);
      setAnswersReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [deck, index]);

  /* ---------- stable submit for the timer ---------- */
  const submitRef = useRef<(raw: string) => boolean>(() => false);

  /* ---------- per-question timer ---------- */
  useEffect(() => {
    if (phase !== "question") return;
    // Reset the once-per-prompt guard for EVERY question, relaxed
    // included: it used to reset only inside the timer branch
    // below, so in relaxed mode (forced for Yesterday replays) the
    // guard stayed true after the first answer and every later
    // submit() was a silent no-op — the reveal kept showing
    // prompt 1's answer/score/depth while NEXT skipped ahead.
    answeredRef.current = false;
    // (24) relaxed: no countdown at all — belt-and-braces with the
    // Infinity secondsPerPrompt the component passes; it also keeps
    // timeLeft from ever rendering a bogus number.
    if (opts.relaxed) return;
    setTimeLeft(opts.secondsPerPrompt);
    const started = Date.now();
    const id = window.setInterval(() => {
      const left = Math.max(0, opts.secondsPerPrompt - (Date.now() - started) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        submitRef.current("");
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, index, opts.relaxed, opts.secondsPerPrompt]);

  const submit = useCallback(
    (raw: string): boolean => {
      if (phase !== "question" || answeredRef.current) return false;
      answeredRef.current = true;
      const prompt = deck[index];
      if (!prompt || !tiers) return false;
      const idx = buildAnswerIndex(tiers);
      const hit = lookupAnswer(raw, idx);
      const tier =
        hit.matched && hit.tier
          ? tierForTierKey(hit.tier, opts.scoring)
          : missedTier(opts.scoring);
      setLastTier(tier);
      setLastAnswer(raw.trim());
      setResults((r) => [
        ...r,
        { promptId: prompt.id, promptText: prompt.text, answer: raw.trim(), tier },
      ]);
      if (!opts.daily) {
        setSession((s) => ({ score: s.score + tier.points, count: s.count + 1 }));
      }
      setPhase("reveal");
      return true;
    },
    [phase, deck, index, tiers, opts.scoring, opts.daily]
  );

  /**
   * Preview an answer without committing it — used to reject invalid
   * answers inline (red "not in our list" style error) exactly like the
   * reference, where a wrong word never consumes the prompt.
   * Returns null while the prompt's answers are still loading (the
   * input is disabled until then, so this is only a safety net).
   */
  const checkAnswer = useCallback(
    (raw: string): Tier | null => {
      const prompt = deck[index];
      if (!prompt || !tiers) return null;
      const idx: AnswerIndex = buildAnswerIndex(tiers);
      const hit = lookupAnswer(raw, idx);
      return hit.matched && hit.tier
        ? tierForTierKey(hit.tier, opts.scoring)
        : null;
    },
    [deck, index, tiers, opts.scoring]
  );

  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  const finishDaily = useCallback(
    (rs: PromptResult[]) => {
      // (24) relaxed: practice only — the results screen still
      // shows, but nothing is recorded (no daily record, no streak).
      if (opts.relaxed) return;
      const total = rs.reduce((s, r) => s + r.tier.points, 0);
      const rec: PromptDailyRecord = {
        date: todayKey(),
        total,
        max: rs.length * 100,
        emojis: rs.map((r) => r.tier.emoji),
      };
      saveDailyRecord(opts.gameKey, rec);
      const st = bumpStreak(opts.gameKey, rec.date);
      rec.streak = st.count;
      setStreak(st.count);
      setRecord(rec);
    },
    [opts.gameKey, opts.relaxed]
  );

  const next = useCallback(() => {
    if (opts.daily) {
      if (index + 1 >= deck.length) {
        setPhase("finished");
        finishDaily(results);
      } else {
        setIndex((i) => i + 1);
        setPhase("question");
      }
    } else {
      setIndex((i) => {
        const ni = i + 1;
        if (ni >= deck.length) {
          setDeck(shuffled(PROMPTS, mulberry32((Date.now() ^ ni) >>> 0)));
          return 0;
        }
        return ni;
      });
      setPhase("question");
    }
  }, [opts.daily, index, deck.length, results, finishDaily]);

  const start = useCallback(() => {
    setIndex(0);
    setResults([]);
    setLastTier(null);
    setPhase("question");
  }, []);

  /* ---------- persist unlimited best ---------- */
  useEffect(() => {
    if (!opts.daily && session.score > 0) {
      const b = saveBestIfHigher(`${opts.gameKey}-unlimited`, session.score);
      setUnlimitedBest(b);
    }
  }, [session.score]);

  const total = useMemo(
    () => results.reduce((s, r) => s + r.tier.points, 0),
    [results]
  );

  const shareText = useMemo(() => {
    const { daily: isDaily, scoring: mode } = opts;
    if (phase !== "finished" || !isDaily) return "";
    const emojis = results.map((r) => r.tier.emoji);
    // (26) yesterday: label the share text so a replay can never
    // be mistaken for today's game.
    const dateLabel = opts.playDateKey
      ? `Yesterday, ${formatLongDate(dateKey)}`
      : formatLongDate(dateKey);
    if (opts.gameKey === "krillion-city") {
      return krillionCityShare(dateLabel, total, emojis, streak);
    }
    if (mode === "rare") {
      return krillionShare(dateLabel, total, emojis, streak);
    }
    return noillirkShare(dateLabel, total, emojis);
  }, [phase, results, streak, dateKey, total, opts]);

  return {
    phase,
    dateKey,
    deck,
    index,
    prompt: deck[index] as PromptEntry | undefined,
    answersReady,
    results,
    total,
    max: opts.daily ? opts.promptsPerGame * 100 : 0,
    timeLeft,
    secondsPerPrompt: opts.secondsPerPrompt,
    lastTier,
    lastAnswer,
    streak,
    record,
    session,
    unlimitedBest,
    shareText,
    start,
    submit,
    checkAnswer,
    next,
  };
}
