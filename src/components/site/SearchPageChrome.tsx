"use client";

import Link from "next/link";
import { SectionTitle } from "@/components/site/Copy";
import type { SearchOutcome, SearchResult } from "@/lib/search";

/**
 * Search page chrome.
 *
 * `search/page.tsx` stays a server component (it reads searchParams
 * and runs searchSite), so the header, the form and the results
 * rendering live here. Structure and classes are unchanged from
 * the server originals.
 *
 * NOT rendered here (content, not chrome): result titles and
 * details — game names, story titles, prompt and question text —
 * which come from the search index.
 */

/** Eyebrow + h1 + intro. */
export function SearchHeader() {
  return (
    <header className="max-w-3xl">
      <p className="ku-eyebrow">{"Search"}</p>
      <h1 className="mt-3 ku-h1">{"Search"}</h1>
      <p className="ku-lede">{"Find a game, a story, a Guess question or a daily prompt. Prompt results show the prompt text only — answers are never shown here."}</p>
    </header>
  );
}

/** The search form (GETs to /search). */
export function SearchForm({ q }: { q: string }) {
  return (
    <form role="search" method="get" action="/search" className="relative mt-8 max-w-xl">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
          <path d="M20 20l-3.8-3.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      <input
        type="search"
        name="q"
        defaultValue={q}
        aria-label={"Search games, prompts, stories…"}
        placeholder={"Try “Name a…” or a game name"}
        autoComplete="off"
        className="w-full rounded-full border border-border bg-card py-3 pl-11 pr-4 text-[15px] font-medium text-foreground shadow-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
      />
    </form>
  );
}

function ResultCard({ result }: { result: SearchResult }) {
  return (
    <li>
      <Link
        href={result.href}
        className="block rounded-2xl border border-border bg-card px-4 py-3 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
      >
        <span className="block text-[15px] font-semibold leading-snug text-foreground">{result.title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{result.detail}</span>
      </Link>
    </li>
  );
}

function Group({
  heading,
  count,
  shown,
  children,
}: {
  heading: string;
  count: number;
  shown: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={heading}>
      <SectionTitle>
        {heading}{" "}
        <span className="text-lg font-semibold text-muted-foreground">
          {count > shown
            ? "({count} — showing {shown})"
                .replace("{count}", String(count))
                .replace("{shown}", String(shown))
            : `(${count})`}
        </span>
      </SectionTitle>
      <ul className="mt-5 space-y-3">{children}</ul>
    </section>
  );
}

/** Empty query / no results / results list + footnote. */
export function SearchResults({ q, results }: { q: string; results: SearchOutcome }) {

  if (!q) {
    return (
      <div className="ku-card mt-10 flex max-w-2xl items-start gap-4 p-5 sm:p-6">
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
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {"Type above to search the twenty games, the stories, the Guess questions and the daily prompts."}
          </p>
          <p className="mt-3 text-sm font-bold text-foreground">{"Popular places to start:"}</p>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li>
              <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
                {"Krillion Unblocked"}
              </Link>
            </li>
            <li>
              <Link href="/noillirk" className="font-bold text-steel hover:underline">
                {"Noillirk"}
              </Link>
            </li>
            <li>
              <Link href="/krillion-city" className="font-bold text-steel hover:underline">
                {"Krillion City"}
              </Link>
            </li>
            <li>
              <Link href="/word-hunt" className="font-bold text-steel hover:underline">
                {"Word Hunt"}
              </Link>
            </li>
            <li>
              <Link href="/whats-your-guess" className="font-bold text-steel hover:underline">
                {"What's Your Guess?"}
              </Link>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (results.total === 0) {
    return (
      <div className="ku-card mt-10 flex max-w-2xl items-start gap-4 p-5 sm:p-6">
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
            {"No matches for “{q}”.".replace("{q}", q)}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {"Try a game name, a story topic, or a prompt like “Name a fruit”."}
          </p>
          <p className="mt-3">
            <Link href="/#games" className="ku-btn ku-btn-secondary ku-btn-sm">
              {"Browse all games"}
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <p className="mt-8 text-sm font-semibold text-muted-foreground" role="status">
        {results.total === 1
          ? "1 match for “{q}”".replace("{q}", q)
          : "{n} matches for “{q}”"
              .replace("{n}", String(results.total))
              .replace("{q}", q)}
      </p>

      {results.games.length > 0 && (
        <Group heading="Games" count={results.counts.games} shown={results.games.length}>
          {results.games.map((r) => (
            <ResultCard key={`game-${r.href}`} result={r} />
          ))}
        </Group>
      )}

      {results.prompts.length > 0 && (
        <Group heading="Prompts" count={results.counts.prompts} shown={results.prompts.length}>
          {results.prompts.map((r) => (
            <ResultCard key={`prompt-${r.title}`} result={r} />
          ))}
        </Group>
      )}

      {results.questions.length > 0 && (
        <Group heading="Guess questions" count={results.counts.questions} shown={results.questions.length}>
          {results.questions.map((r) => (
            <ResultCard key={`question-${r.title}`} result={r} />
          ))}
        </Group>
      )}

      {results.stories.length > 0 && (
        <Group heading="Stories" count={results.counts.stories} shown={results.stories.length}>
          {results.stories.map((r) => (
            <ResultCard key={`story-${r.href}`} result={r} />
          ))}
        </Group>
      )}

      <p className="mt-12 text-sm leading-relaxed text-muted-foreground">
        {"Prompt results link to the daily dive, where the same prompt may appear on its day. The answer bank is never shown in search."}
      </p>
    </>
  );
}
