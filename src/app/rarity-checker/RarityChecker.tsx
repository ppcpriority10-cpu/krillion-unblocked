"use client";

import { useMemo, useState } from "react";
import { PROMPTS, dailyPrompts } from "@/data/prompts";
import { checkAnswerTier } from "@/lib/rarest";
import { formatLongDate, todayKey } from "@/lib/daily";

/**
 * Rarity Checker — type an answer, see its tier.
 *
 * The visitor picks a prompt (today's 7 Krillion prompts as quick
 * chips, or any prompt from the bank via search), types an answer,
 * and the checker reports that ONE answer's tier. It loads only the
 * chosen prompt's tiers — full answer lists are never shown.
 */
export function RarityChecker() {
  const dateKey = todayKey();
  const todays = useMemo(() => dailyPrompts(dateKey, "krillion"), [dateKey]);
  const [promptId, setPromptId] = useState<string>("");
  const [promptText, setPromptText] = useState("");
  const [search, setSearch] = useState("");
  const [answer, setAnswer] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<
    | {
        tierKey: string | null;
        tierName: string | null;
        points: number | null;
        matched: string | null;
      }
    | null
  >(null);
  const [error, setError] = useState("");

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 3) return [];
    return PROMPTS.filter((p) => p.text.toLowerCase().includes(q)).slice(0, 8);
  }, [search]);

  const pickPrompt = (id: string, text: string) => {
    setPromptId(id);
    setPromptText(text);
    setSearch("");
    setResult(null);
    setError("");
  };

  const check = async () => {
    if (!promptId) {
      setError("Pick a prompt first — today's seven are below, or search the bank.");
      return;
    }
    if (!answer.trim()) {
      setError("Type an answer to check.");
      return;
    }
    setChecking(true);
    setError("");
    try {
      const r = await checkAnswerTier(promptId, answer.trim());
      setResult(r);
    } catch {
      setError("Couldn't load that prompt — please try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      {/* today's prompts — quick picks */}
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
        Today&apos;s Krillion prompts · {formatLongDate(dateKey)}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {todays.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => pickPrompt(p.id, p.text)}
            aria-pressed={promptId === p.id}
            className={`rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
              promptId === p.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted"
            }`}
          >
            {p.text}
          </button>
        ))}
      </div>

      {/* any prompt — search the bank index (prompts only) */}
      <label
        htmlFor="rarity-prompt-search"
        className="mt-6 block text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground"
      >
        Or search any prompt
      </label>
      <input
        id="rarity-prompt-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Type a few words of a prompt…"
        autoComplete="off"
        className="mt-2 h-12 w-full rounded-full border border-border bg-card px-5 text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/50"
      />
      {matches.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-2xl border border-border bg-card">
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pickPrompt(p.id, p.text)}
                className="w-full px-4 py-2.5 text-left text-sm hover:bg-muted"
              >
                {p.text}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* the prompt + answer */}
      {promptText && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Prompt
          </p>
          <p className="mt-1 font-serif text-lg font-bold">{promptText}</p>
          <label
            htmlFor="rarity-answer"
            className="mt-4 block text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground"
          >
            Your answer
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="rarity-answer"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setResult(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") check();
              }}
              placeholder="Type an answer…"
              autoComplete="off"
              maxLength={300}
              className="h-12 flex-1 rounded-full border border-border bg-background px-5 text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              type="button"
              onClick={check}
              disabled={checking}
              className="h-12 shrink-0 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {checking ? "Checking…" : "Check"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-red-600">
          {error}
        </p>
      )}

      {/* the verdict — one answer's tier, nothing else */}
      {result && (
        <div className="mt-4 rounded-2xl border border-border bg-card p-5 text-center">
          {result.tierKey === null ? (
            <>
              <p className="font-serif text-2xl font-black">No Catch</p>
              <p className="mt-1 text-sm text-muted-foreground">
                “{answer.trim()}” is not on the board for this prompt — it
                would score 0 in Krillion.
              </p>
            </>
          ) : (
            <>
              <p className="font-serif text-2xl font-black">{result.tierName}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                “{result.matched ?? answer.trim()}” is a {result.tierName}{" "}
                answer — worth {result.points} points in Krillion.
              </p>
            </>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Only your answer&apos;s tier is shown — the rest of the board
            stays hidden.
          </p>
        </div>
      )}
    </div>
  );
}
