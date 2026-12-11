"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import type { GameMeta } from "@/data/games";
import { GameIcon } from "./GameIcon";
import { GameArt } from "./GameArt";
import { hasPlayedToday, listDailyResults } from "@/lib/storage";

/**
 * Played-today state for one game card (Phase 3, item 2): reads the
 * visitor's own localStorage on mount and shows whether that game was
 * already played today, with the score if so (e.g. "Played today —
 * 420 / 700"). Daily games only — unlimited games keep no daily
 * record, so the chip renders nothing for them. Renders nothing
 * until mounted, so the server HTML never disagrees with the client.
 */
function PlayedTodayChip({ slug }: { slug: string }) {
  const [score, setScore] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPlayedToday(slug)) return;
    const [today] = listDailyResults(slug, 1);
    if (!today) return;
    // Word Hunt saves max === total (no fixed ceiling — the grid's
    // word count varies), so "3 / 3" reads as a perfect score or
    // "3 of 3 words". Its record carries the word count: show
    // points + words instead, which is what the numbers mean.
    const words = (today as { words?: number }).words;
    if (slug === "word-hunt" && typeof words === "number") {
      setScore(`${today.total} pts · ${words} ${words === 1 ? "word" : "words"}`);
    } else {
      setScore(`${today.total} / ${today.max}`);
    }
  }, [slug]);

  if (score === null) return null;

  return (
    <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary ring-1 ring-primary/25">
      <span aria-hidden="true">✓</span> Played today — {score}
    </span>
  );
}

/**
 * Favorite star (favorites + filter, 2026-12-11): a real <button> rendered
 * OUTSIDE the card's <Link>, absolutely positioned over the art's top-right
 * corner. It is never nested inside the link, so starring never navigates
 * and the link's hover / press / focus states are untouched. Gold fill
 * (#F5C242, the site's coin token) = favorited; outline = not.
 */
function FavoriteStar({
  name,
  favorite,
  onToggle,
}: {
  name: string;
  favorite: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={
        favorite
          ? `Remove ${name} from favorites`
          : `Save ${name} to favorites`
      }
      title={favorite ? "Remove from favorites" : "Save to favorites"}
      onClick={onToggle}
      className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill={favorite ? "#F5C242" : "none"}
        stroke={favorite ? "#F5C242" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      >
        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
      </svg>
    </button>
  );
}

/**
 * PlayDaily-style game card: an illustrated key-art thumbnail on top
 * (layered SVG scene), icon chip + name + one-line tagline underneath.
 *
 * Per-game identity (beauty 16): each game carries one accent colour and
 * one mark in `games.ts`. The accent is exposed as `--game-accent` and
 * always rendered through `color-mix()` with the theme's `--foreground`
 * token, so the mark text stays readable on the cream theme and keeps
 * working if the theme changes — no second theme is hardcoded.
 *
 * Hover motion (beauty 13, redesigned): the card lifts further, glows
 * with the game accent, and the art zooms; the press state sinks it
 * back down. Keyboard focus matches hover exactly — every
 * `group-hover:` effect below has a `group-focus-visible:` twin, and the
 * link itself gets an accent focus outline. No layout shift: all motion
 * is transform / opacity / shadow only.
 *
 * `featured` renders the Game of the Day spotlight variant: taller art
 * and a larger caption row.
 *
 * Favorites (2026-12-11): when `onToggleFavorite` is passed, a star
 * button appears over the art. The outer wrapper carries `group` (moved
 * off the link) so the star can sit outside the link while hover/focus
 * states still work; the link keeps its own focus outline.
 */
export function GameCard({
  game,
  featured = false,
  favorite = false,
  onToggleFavorite,
}: {
  game: GameMeta;
  featured?: boolean;
  /** True when the visitor starred this game (device-local favorite). */
  favorite?: boolean;
  /** When set, a star button is rendered over the art to toggle it. */
  onToggleFavorite?: (slug: string) => void;
}) {
  const tagline = game.tagline;
  return (
    <div className="group relative">
      <Link
        href={`/${game.slug}`}
        className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--game-accent)]"
        style={{ "--game-accent": game.accent } as CSSProperties}
        aria-label={"Play {name}".replace("{name}", game.name)}
      >
      {/* illustrated key art */}
      <div
        className={`relative w-full overflow-hidden rounded-2xl shadow-md ring-1 ring-border transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[0_24px_48px_-16px_color-mix(in_srgb,var(--game-accent)_55%,transparent)] group-hover:ring-[var(--game-accent)] group-focus-visible:-translate-y-1.5 group-focus-visible:shadow-[0_24px_48px_-16px_color-mix(in_srgb,var(--game-accent)_55%,transparent)] group-focus-visible:ring-[var(--game-accent)] group-active:translate-y-0 group-active:scale-[0.99] group-active:shadow-md ${featured ? "aspect-[16/9]" : "aspect-[16/10]"}`}
      >
        {/* the scene */}
        <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.07] group-focus-visible:scale-[1.07]">
          <GameArt kind={game.artKind} />
        </div>

        {/* top light + bottom depth shading for text legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent"
        />

        {/* per-game accent tint wash on hover / focus */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{
            background:
              "color-mix(in srgb, var(--game-accent) 18%, transparent)",
          }}
        />

        {/* per-game accent bar along the bottom edge on hover / focus */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100"
          style={{ background: "var(--game-accent)" }}
        />

        {/* badge */}
        <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-sm ring-1 ring-white/20">
          {game.badge}
        </span>

        {/* play hint on hover / focus */}
        <span className="absolute bottom-3 right-3 flex h-9 items-center gap-1.5 rounded-full bg-card/95 px-3.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground opacity-0 shadow-lg transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          {"Play"}
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>

      {/* caption row — icon chip + name + one-line hook + identity mark */}
      <div className="mt-3 flex items-start gap-3">
        <span
          className={`flex shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-transform duration-300 group-hover:scale-105 group-focus-visible:scale-105 ${featured ? "h-12 w-12" : "h-10 w-10"} ${game.chip}`}
        >
          <GameIcon name={game.icon} className={featured ? "h-6 w-6" : "h-5 w-5"} />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className={`truncate font-sans font-bold leading-tight tracking-tight text-foreground group-hover:underline group-focus-visible:underline ${featured ? "text-lg" : "text-[16px]"}`}
          >
            {game.name}
          </h3>
          <p className={`mt-0.5 truncate text-muted-foreground ${featured ? "text-sm" : "text-[13.5px]"}`}>{tagline}</p>
          <PlayedTodayChip slug={game.slug} />
        </div>
        {/* identity mark — accent glyph in a soft accent tint */}
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[15px] font-bold leading-none"
          style={{
            color: "color-mix(in srgb, var(--game-accent) 80%, var(--foreground))",
            background: "color-mix(in srgb, var(--game-accent) 12%, transparent)",
          }}
        >
          {game.mark}
        </span>
      </div>
      </Link>
      {onToggleFavorite && (
        <FavoriteStar
          name={game.name}
          favorite={favorite}
          onToggle={() => onToggleFavorite(game.slug)}
        />
      )}
    </div>
  );
}
