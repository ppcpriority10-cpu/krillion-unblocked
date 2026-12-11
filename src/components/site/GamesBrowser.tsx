"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { GameCategory, GameMeta } from "@/data/games";
import { GameCard } from "./GameCard";
import { readJSON, writeJSON } from "@/lib/storage";

/**
 * Home games browser: favorites + filter chips (2026-12-11).
 *
 * Lives in its own module (split out of HomeChrome 2026-12-11) so
 * page.tsx can load it via next/dynamic — it sits below the fold
 * (hero + Game of the Day first), so its JS loads after first
 * paint instead of riding in the home page's initial chunk.
 * SSR stays on (default), so the grid HTML still renders on the
 * server; only the interactive JS is deferred.
 */

/**
 * Favorites live in the visitor's own localStorage under the site's
 * `krillion:` namespace (`krillion:favorites`, a list of game slugs) —
 * per-device only, no account, no sync. They are read on mount (same
 * pattern as the PlayedTodayChip) so the server HTML never disagrees
 * with the client. Filter state is session-only and resets on reload.
 *
 * UX choice: favorites are reached through a "Favorites" chip, NOT by
 * pulling favorited cards to the top of the list. The list is grouped
 * by category, and reordering favorites first would break those
 * sections (and duplicate cards if a favorite also stayed in its
 * category). The chip filters to favorites only — grouped by category,
 * with empty sections hidden — which keeps one list, one order, and
 * one obvious place to find starred games. The chip shows the count,
 * and the bar says plainly that favorites are saved on this device
 * only.
 */

/** localStorage key for the visitor's starred games (krillion namespace). */
const FAVORITES_KEY = "krillion:favorites";

type GamesView = "all" | "favorites";
type TypeFilter = "all" | "Daily" | "Unlimited";

/** Category name → heading + blurb (GAME_CATEGORIES is server data). */
const CATEGORY_COPY: Record<string, { name: string; blurb: string }> = {
  "Answer Games": {
    name: "Answer Games",
    blurb: "Type one answer per prompt. Either dive for rare answers or think with the crowd.",
  },
  "Word & Puzzle": {
    name: "Word & Puzzle",
    blurb: "Letter grids and vocabulary chases against the clock.",
  },
  "Brain Games": {
    name: "Brain Games",
    blurb: "Estimation, colour perception and pure memory training.",
  },
};

/** Category heading + accent bar + blurb; an unknown category renders its English name. */
export function CategoryHeader({ name }: { name: string }) {
  const keys = CATEGORY_COPY[name];
  return (
    <div className="border-b border-border pb-5">
      <span aria-hidden="true" className="block h-1 w-10 rounded-full bg-primary" />
      <h2 className="mt-3 font-sans text-[28px] font-bold tracking-tight text-foreground sm:text-3xl">
        {keys ? keys.name : name}
      </h2>
      {keys && <p className="mt-1.5 text-[15px] text-muted-foreground">{keys.blurb}</p>}
    </div>
  );
}

/** Playdaily-style "Have a game suggestion?" tile that closes a grid. */
export function SuggestionCard() {
  return (
    <Link
      href="/contact?subject=Suggest+a+game"
      className="group flex min-h-[220px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border bg-card p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:bg-primary/[0.03] hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-2xl text-primary ring-1 ring-primary/20 transition-transform duration-300 group-hover:scale-110">
        +
      </span>
      <p className="mt-4 font-sans text-[16px] font-bold text-foreground">
        {"Have a game suggestion?"}
      </p>
      <p className="mt-1 text-[13.5px] text-muted-foreground">{"Tell us what to make next"}</p>
    </Link>
  );
}

/** One pill button in the filter bar. */
function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        active
          ? "rounded-full bg-primary px-3.5 py-1.5 text-sm font-bold text-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          : "rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      }
    >
      {children}
    </button>
  );
}

/** The home games list with favorites + filter chips. Rendered by page.tsx. */
export function GamesBrowser({
  games,
  categories,
}: {
  games: GameMeta[];
  categories: { name: GameCategory; blurb: string }[];
}) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [view, setView] = useState<GamesView>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [kindFilter, setKindFilter] = useState<GameCategory | "all">("all");

  useEffect(() => {
    setFavorites(readJSON<string[]>(FAVORITES_KEY, []));
  }, []);

  const toggleFavorite = (slug: string) => {
    setFavorites((prev) => {
      const next = prev.includes(slug)
        ? prev.filter((s) => s !== slug)
        : [...prev, slug];
      writeJSON(FAVORITES_KEY, next);
      return next;
    });
  };

  const filtersActive =
    view !== "all" || typeFilter !== "all" || kindFilter !== "all";

  const visible = useMemo(
    () =>
      games.filter((g) => {
        if (view === "favorites" && !favorites.includes(g.slug)) return false;
        if (typeFilter !== "all" && g.badge !== typeFilter) return false;
        if (kindFilter !== "all" && g.category !== kindFilter) return false;
        return true;
      }),
    [games, view, typeFilter, kindFilter, favorites]
  );

  const sections = categories
    .map((cat) => ({
      cat,
      games: visible.filter((g) => g.category === cat.name),
    }))
    .filter((s) => s.games.length > 0);

  const clearFilters = () => {
    setView("all");
    setTypeFilter("all");
    setKindFilter("all");
  };

  return (
    <div>
      {/* filter bar */}
      <div className="mb-10 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Show all games or only favorites"
        >
          <span className="mr-1 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Show
          </span>
          <FilterChip active={view === "all"} onClick={() => setView("all")}>
            All games
          </FilterChip>
          <FilterChip
            active={view === "favorites"}
            onClick={() => setView("favorites")}
          >
            ★ Favorites{favorites.length > 0 ? ` (${favorites.length})` : ""}
          </FilterChip>
        </div>

        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by type"
        >
          <span className="mr-1 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Type
          </span>
          <FilterChip active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>
            All types
          </FilterChip>
          <FilterChip active={typeFilter === "Daily"} onClick={() => setTypeFilter("Daily")}>
            Daily
          </FilterChip>
          <FilterChip active={typeFilter === "Unlimited"} onClick={() => setTypeFilter("Unlimited")}>
            Unlimited
          </FilterChip>
        </div>

        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by kind"
        >
          <span className="mr-1 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Kind
          </span>
          <FilterChip active={kindFilter === "all"} onClick={() => setKindFilter("all")}>
            All kinds
          </FilterChip>
          {categories.map((cat) => (
            <FilterChip
              key={cat.name}
              active={kindFilter === cat.name}
              onClick={() => setKindFilter(cat.name)}
            >
              {cat.name}
            </FilterChip>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Showing {visible.length} of {games.length} games. ★ Favorites are
            saved on this device only — no account, no sync.
          </p>
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* filtered list, still grouped by category */}
      {sections.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-border bg-card p-8 text-center sm:p-10">
          <p className="text-2xl" aria-hidden="true">
            ★
          </p>
          {view === "favorites" && favorites.length === 0 ? (
            <>
              <p className="mt-3 font-serif text-xl font-bold text-foreground">
                No favorites yet
              </p>
              <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
                Tap the star on any game card to save it here. Favorites stay
                on this device only.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="ku-btn ku-btn-primary ku-btn-md mt-5"
              >
                Browse all games
              </button>
            </>
          ) : (
            <>
              <p className="mt-3 font-serif text-xl font-bold text-foreground">
                No games match these filters
              </p>
              <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
                Try a different combination, or clear the filters to see all{" "}
                {games.length} games again.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="ku-btn ku-btn-primary ku-btn-md mt-5"
              >
                Clear filters
              </button>
            </>
          )}
        </div>
      ) : (
        sections.map((section, si) => (
          <div key={section.cat.name} className="mt-12 first:mt-0">
            <CategoryHeader name={section.cat.name} />
            <div className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {section.games.map((g) => (
                <GameCard
                  key={g.slug}
                  game={g}
                  favorite={favorites.includes(g.slug)}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
              {(si === 0 || si === sections.length - 1) && <SuggestionCard />}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
