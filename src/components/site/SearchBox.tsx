"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { searchSite } from "@/lib/search";
import type { SearchOutcome } from "@/lib/search";

/**
 * Header search box.
 *
 * - Desktop: a compact pill input with an instant-match dropdown.
 * - Mobile: a full-width field (used at the top of the mobile menu).
 *
 * The dropdown shows instant matches for games, stories and Guess
 * questions, plus one "See all N matches" row linking to /search. Prompt
 * matches are counted but not listed in the dropdown — they belong on the
 * results page. Enter always goes to /search?q=…
 */

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.8-3.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SearchBox({
  variant = "desktop",
  onNavigate,
}: {
  variant?: "desktop" | "mobile";
  /** Called when the user follows a result (e.g. to close the mobile menu). */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const query = value.trim();
  const results: SearchOutcome | null = query.length >= 2 ? searchSite(query, 5) : null;
  const hasResults = results !== null && results.total > 0;
  const showDropdown = open && results !== null && (hasResults || query.length >= 2);

  function goToSearch(q: string) {
    setOpen(false);
    onNavigate?.();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function closeIfFocusLeft(e: React.FocusEvent<HTMLDivElement>) {
    if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
  }

  const input = (
    <input
      type="search"
      value={value}
      role="searchbox"
      aria-label={"Search games, prompts, stories…"}
      aria-expanded={showDropdown}
      placeholder={"Search games, prompts, stories…"}
      autoComplete="off"
      onChange={(e) => {
        setValue(e.target.value);
        setOpen(true);
      }}
      onFocus={() => setOpen(true)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          (e.target as HTMLInputElement).blur();
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (query) goToSearch(query);
        }
      }}
      className={
        variant === "desktop"
          ? "w-full rounded-full border border-border bg-card py-2.5 ps-10 pe-4 text-sm font-medium text-foreground shadow-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          : "w-full rounded-xl border border-border bg-card px-10 py-3 text-[15px] font-medium text-foreground shadow-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
      }
    />
  );

  const dropdown = showDropdown ? (
    <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
      {hasResults && results ? (
        <ul className="max-h-[60vh] overflow-y-auto py-1.5">
          {results.games.map((r) => (
            <li key={`game-${r.href}`}>
              <Link
                href={r.href}
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="group flex items-center gap-2.5 px-3 py-2 hover:bg-muted"
              >
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-110">
                  <SearchIcon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
                </span>
              </Link>
            </li>
          ))}
          {results.stories.map((r) => (
            <li key={`story-${r.href}`}>
              <Link
                href={r.href}
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="group flex items-center gap-2.5 px-3 py-2 hover:bg-muted"
              >
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{"Story"} · {r.detail}</span>
                </span>
              </Link>
            </li>
          ))}
          {results.questions.map((r) => (
            <li key={`question-${r.title}`}>
              <Link
                href={r.href}
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="group flex items-center gap-2.5 px-3 py-2 hover:bg-muted"
              >
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-black text-primary">
                  ?
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
                </span>
              </Link>
            </li>
          ))}
          {results.counts.prompts > 0 && (
            <li className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              {"{n} prompt match(es) — see them all below".replace("{n}", String(results.counts.prompts))}
            </li>
          )}
        </ul>
      ) : (
        <div className="ku-card m-2 flex items-start gap-3 p-3">
          <img
            src="/krill-v2.svg"
            alt=""
            aria-hidden="true"
            width={48}
            height={28}
            className="mt-0.5 h-7 w-12 shrink-0 select-none"
            draggable={false}
          />
          <p className="text-sm text-muted-foreground">
            <strong className="font-bold text-foreground">&ldquo;{query}&rdquo;</strong>{" "}
            {"— no matches. Try a game name or a prompt like “Name a…”"}
          </p>
        </div>
      )}
      {hasResults && results && (
        <Link
          href={`/search?q=${encodeURIComponent(query)}`}
          onClick={() => {
            setOpen(false);
            onNavigate?.();
          }}
          className="block border-t border-border bg-muted/60 px-4 py-2.5 text-sm font-bold text-primary hover:bg-muted"
        >
          {"See all matches"} ({results.total}) →
        </Link>
      )}
    </div>
  ) : null;

  return (
    <div
      ref={wrapRef}
      onBlur={closeIfFocusLeft}
      className={variant === "desktop" ? "relative w-full" : "relative w-full"}
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (query) goToSearch(query);
        }}
      >
        <span className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
          <SearchIcon className="h-4 w-4" />
        </span>
        {input}
      </form>
      {dropdown}
    </div>
  );
}
