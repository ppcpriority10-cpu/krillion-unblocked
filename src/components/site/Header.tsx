"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo, LogoWordmark } from "./Logo";
import { GameIcon } from "./GameIcon";
import { SearchBox } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";
import { GAMES } from "@/data/games";
import { loadFamilyMode } from "@/lib/personal";
import { FamilyModeToggle } from "./FamilyModeToggle";


const NAV: { href: string; label: string }[] = [
  { href: "/stories", label: "Stories" },
  { href: "/how-to-play", label: "How to Play" },
  { href: "/faq", label: "FAQ" },
  // My Stats (Wave 3): /my-stats had no Header/Footer link — nav entry
  // here (mobile menu) plus the desktop text link below.
  { href: "/my-stats", label: "My Stats" },
];

 /** Games grouped by category for the desktop "Games" menu. */
const GAMES_BY_CATEGORY = (() => {
  const cats: { name: string; games: typeof GAMES }[] = [];
  for (const g of GAMES) {
    let cat = cats.find((c) => c.name === g.category);
    if (!cat) {
      cat = { name: g.category, games: [] };
      cats.push(cat);
    }
    cat.games.push(g);
  }
  return cats;
})();

export function Header() {
  const [open, setOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [familyMode, setFamilyMode] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const gamesMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Family Mode badge: read the persisted preference on mount so the
  // label shows on every page (including game pages) when it is on.
  useEffect(() => {
    setFamilyMode(loadFamilyMode());
  }, []);

  // Close the Games menu on Escape or a tap outside it.
  useEffect(() => {
    if (!gamesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGamesOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (
        gamesMenuRef.current &&
        !gamesMenuRef.current.contains(e.target as Node)
      ) {
        setGamesOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [gamesOpen]);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-4">
      <div
        className={`mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 rounded-2xl border px-3 transition-all sm:gap-3 sm:rounded-full sm:px-4 ${
          scrolled
            ? "border-border bg-card/90 shadow-lg backdrop-blur"
            : "border-border/60 bg-card/70 shadow-sm backdrop-blur"
        }`}
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-full transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label="Krillion Unblocked home"
          onClick={() => setOpen(false)}
        >
          <Logo size={32} />
          <LogoWordmark />
        </Link>

        {/* Games menu — desktop dropdown listing all 20 games by name,
            grouped by category. Replaces the old 3 pills + "+16" link,
            which hid most games behind an anchor jump. */}
        <div className="relative hidden shrink-0 lg:block" ref={gamesMenuRef}>
          <button
            type="button"
            className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-bold transition-colors ${
              gamesOpen
                ? "border-primary/40 bg-primary/10 text-foreground shadow-sm"
                : "border-border bg-muted/60 text-foreground/80 hover:bg-card hover:text-foreground hover:shadow-sm"
            }`}
            aria-expanded={gamesOpen}
            aria-controls="games-menu"
            onClick={() => setGamesOpen((v) => !v)}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-black text-primary-foreground">
              {GAMES.length}
            </span>
            Games
            <span aria-hidden="true" className={`text-[10px] transition-transform ${gamesOpen ? "rotate-180" : ""}`}>
              ▼
            </span>
          </button>
          {gamesOpen && (
            <nav
              id="games-menu"
              className="absolute left-1/2 top-[calc(100%+10px)] z-50 max-h-[calc(100vh-7rem)] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl"
              aria-label="All games"
            >
              <div className="flex items-baseline justify-between px-2 pb-3">
                <p className="font-serif text-base font-bold text-foreground">All games</p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {GAMES.length} free · no download
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                {GAMES_BY_CATEGORY.map((cat) => (
                  <div key={cat.name}>
                    <p className="border-b border-border px-2 pb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                      {cat.name}
                      <span className="ml-1.5 font-semibold normal-case tracking-normal text-muted-foreground/80">
                        · {cat.games.length}
                      </span>
                    </p>
                    <ul className="mt-1.5 space-y-0.5">
                      {cat.games.map((g) => (
                        <li key={g.slug}>
                          <Link
                            href={`/${g.slug}`}
                            className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-semibold text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
                            onClick={() => setGamesOpen(false)}
                          >
                            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${g.chip} text-white shadow-sm transition-transform group-hover:scale-110`}>
                              <GameIcon name={g.icon} className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0 truncate">{g.name}</span>
                            <span className="ml-auto shrink-0 rounded-full bg-muted px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              {g.badge}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <Link
                  href="/#games"
                  className="text-[13px] font-bold text-steel hover:underline"
                  onClick={() => setGamesOpen(false)}
                >
                  Browse all games on the home page →
                </Link>
                <FamilyModeToggle
                  compact
                  onChange={setFamilyMode}
                />
              </div>
            </nav>
          )}
        </div>

        {/* Family Mode label — visible on every page while it is on. */}
        {familyMode && (
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-[11px] font-bold text-primary ring-1 ring-primary/25 md:inline-flex">
            <span aria-hidden="true">✓</span> Family Mode
          </span>
        )}

        {/* Search — visible from lg so the hub search is always one tap away. */}
        <div className="hidden min-w-0 flex-1 max-w-xs lg:block">
          <SearchBox variant="desktop" />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* My Stats — desktop text link (mobile menu gets it via NAV). */}
          <Link
            href="/my-stats"
            className="hidden shrink-0 items-center rounded-full px-3 py-2 text-sm font-bold text-foreground/80 transition-colors hover:text-foreground md:inline-flex"
          >
            {"My Stats"}
          </Link>
          {/* Dark mode toggle — always visible (desktop + mobile). */}
          <ThemeToggle />
          <Link
            href="/krillion-unblocked"
            className="ku-btn ku-btn-primary ku-btn-sm hidden sm:inline-flex"
          >
            {"Play"} <span aria-hidden="true">›</span>
          </Link>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          className="mx-auto mt-2 max-w-5xl overflow-hidden rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="mb-3">
            <SearchBox variant="mobile" onNavigate={() => setOpen(false)} />
          </div>
          <Link
            href="/krillion-unblocked"
            className="ku-btn ku-btn-primary mb-3 w-full"
            onClick={() => setOpen(false)}
          >
            {"Play today's dive"} <span aria-hidden="true">›</span>
          </Link>
          <p className="border-t border-border px-2 pb-1 pt-3 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {"Games"} · {GAMES.length}
          </p>
          {GAMES_BY_CATEGORY.map((cat) => (
            <div key={cat.name} className="mt-1">
              <p className="px-2 pb-0.5 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {cat.name}
              </p>
              {cat.games.map((g) => (
                <Link
                  key={g.slug}
                  href={`/${g.slug}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 text-[15px] font-semibold text-foreground hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${g.chip} text-white shadow-sm`}>
                    <GameIcon name={g.icon} className="h-4 w-4" />
                  </span>
                  {g.name}
                  <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {g.badge}
                  </span>
                </Link>
              ))}
            </div>
          ))}
          <div className="my-2 border-t border-border" />
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-xl px-3 py-2.5 text-[15px] font-semibold text-foreground/80 hover:bg-muted"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div className="mt-2 border-t border-border pt-3">
            <FamilyModeToggle compact onChange={setFamilyMode} />
          </div>
        </nav>
      )}
    </header>
  );
}
