"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { SEARCH_PROMPTS } from "@/data/search-index";

const PAGE_SIZE = 50;

const CATEGORY_LABELS: Record<string, string> = {
  animals: "Animals",
  food: "Food",
  general: "General",
  geography: "Geography",
  history: "History",
  movies: "Movies",
  music: "Music",
  science: "Science",
  sports: "Sports",
};

/**
 * Prompt Explorer (Phase 3, item 6): browse the merged prompt bank by
 * category — prompts only. The search index carries {id, text,
 * category} and no answer lists, so no answers can leak here: this
 * page never fetches /answers/*. Showing the prompt text is the
 * point (players browse what they might be asked); the answers stay
 * inside the games.
 */
export function PromptExplorerChrome() {
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of SEARCH_PROMPTS) c.set(p.category, (c.get(p.category) ?? 0) + 1);
    return c;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SEARCH_PROMPTS.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (q && !p.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, query]);

  const visible = filtered.slice(0, shown);

  return (
    <div>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        <button
          type="button"
          onClick={() => { setCategory("all"); setShown(PAGE_SIZE); }}
          aria-pressed={category === "all"}
          className={`ku-btn ku-btn-sm ${
            category === "all"
              ? "ku-btn-primary"
              : "ku-btn-secondary"
          }`}
        >
          All · {SEARCH_PROMPTS.length.toLocaleString()}
        </button>
        {[...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([cat, n]) => (
            <button
              key={cat}
              type="button"
              onClick={() => { setCategory(cat); setShown(PAGE_SIZE); }}
              aria-pressed={category === cat}
              className={`ku-btn ku-btn-sm ${
                category === cat
                  ? "ku-btn-primary"
                  : "ku-btn-secondary"
              }`}
            >
              {CATEGORY_LABELS[cat] ?? cat} · {n.toLocaleString()}
            </button>
          ))}
      </div>

      <div className="mt-4">
        <label htmlFor="pe-search" className="sr-only">
          Search prompts
        </label>
        <input
          id="pe-search"
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShown(PAGE_SIZE); }}
          placeholder="Search the prompts — try “country”, “animal”, “song”…"
          className="w-full max-w-xl rounded-full border border-input bg-card px-5 py-3 text-[15px] text-foreground shadow-sm placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>

      <p className="mt-4 text-sm font-bold text-foreground">
        {filtered.length.toLocaleString()} prompt{filtered.length === 1 ? "" : "s"}{" "}
        {category !== "all" ? `in ${CATEGORY_LABELS[category] ?? category}` : "in the bank"}
        {query.trim() ? ` matching “${query.trim()}”` : ""}
      </p>

      {visible.length === 0 ? (
        <div className="ku-card mt-6 flex max-w-2xl items-start gap-4 p-5 sm:p-6">
          <img
            src="/krill-v2.svg"
            alt=""
            aria-hidden="true"
            width={72}
            height={42}
            className="mt-1 h-[42px] w-[72px] shrink-0 select-none"
            draggable={false}
          />
          <div>
            <p className="text-[15px] font-semibold leading-relaxed text-foreground">
              Nothing matches that search.
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Try a shorter word, or another category.
            </p>
          </div>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {visible.map((p) => (
            <li
              key={p.id}
              className="rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
            >
              <p className="text-[15px] font-semibold leading-relaxed text-foreground">
                {p.text}
              </p>
              <p className="mt-1.5 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                {CATEGORY_LABELS[p.category] ?? p.category}
              </p>
            </li>
          ))}
        </ul>
      )}

      {shown < filtered.length && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE_SIZE)}
          className="ku-btn ku-btn-primary ku-btn-md mt-6"
        >
          Show {Math.min(PAGE_SIZE, filtered.length - shown)} more (
          {filtered.length - shown} left)
        </button>
      )}

      <p className="mt-8 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        These are the questions the games ask — the answers are never listed
        here, so browsing cannot spoil a daily game. Want to play one?{" "}
        <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
          Play today&apos;s dive →
        </Link>{" "}
        or{" "}
        <Link href="/submit-prompt" className="font-bold text-steel hover:underline">
          submit a prompt of your own
        </Link>
        .
      </p>
    </div>
  );
}
