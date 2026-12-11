"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Home page chrome.
 *
 * `page.tsx` stays a server component (metadata + daily picks), so
 * the home page copy lives in these small client components.
 *
 * NOT rendered here (content, not chrome): the Game of the Day
 * description, the Fact of the Day body, the "What is…" body
 * paragraphs and pull-quote, story cards, the Greeting hero line
 * and the PlayedTodayBadge — those live in their own components
 * or are long-form content.
 *
 * The hero copy renders on the dark navy ocean band, so its text
 * is white-based; every other section sits on the light page
 * background and uses the theme tokens.
 */

/** Forward arrow. */
function Arrow() {
  return <span aria-hidden="true">→</span>;
}

/**
 * Hero title + body + the two CTAs + trust strip.
 * Stacked (not side-by-side): big display headline, value line,
 * one dominant CTA beside a quiet secondary, then the trust strip.
 */
export function HomeHeroCopy() {
  return (
    <div className="mt-8">
      <h1 className="max-w-3xl font-serif text-5xl font-black leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
        {"Krillion Unblocked — Free Daily Browser Games"}
      </h1>
      <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/80 sm:text-lg sm:leading-relaxed">
        Krillion Unblocked is twenty free browser games built around one idea:{" "}
        <em className="font-bold not-italic text-[#ffd34d]">the rarest answer wins</em>. Its
        flagship daily dive deals seven prompts a day, 25 seconds each, drawn from a
        7,704-prompt bank across nine categories — geography, history, music, movies,
        science, sports, animals, food and general knowledge. No login, no download,
        no account: new daily puzzles reset at midnight in your own time zone, and the
        unlimited games are always open.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link
          href="/krillion-unblocked"
          className="ku-btn ku-btn-primary ku-btn-lg w-full sm:w-auto"
        >
          {"Play today's dive"}
        </Link>
        <Link
          href="/how-to-play"
          className="ku-btn ku-btn-lg w-full border border-white/30 bg-white/10 text-white backdrop-blur-sm hover:border-white/50 hover:bg-white/20 sm:w-auto"
        >
          {"How to play"}
        </Link>
      </div>
      <ul className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-white/75">
        <li>
          <span aria-hidden="true" className="mr-1.5 text-coin">✓</span>
          {"20 free games"}
        </li>
        <li aria-hidden="true" className="text-white/30">·</li>
        <li>
          <span aria-hidden="true" className="mr-1.5 text-coin">✓</span>
          {"No login"}
        </li>
        <li aria-hidden="true" className="text-white/30">·</li>
        <li>
          <span aria-hidden="true" className="mr-1.5 text-coin">✓</span>
          {"No download"}
        </li>
        <li aria-hidden="true" className="text-white/30">·</li>
        <li>
          <span aria-hidden="true" className="mr-1.5 text-coin">✓</span>
          {"New puzzle daily"}
        </li>
      </ul>
    </div>
  );
}

/** "Game of the Day · {date}" eyebrow + "Today's pick: {name}". */
export function GameOfTheDayHeader({ date, name }: { date: string; name: string }) {
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {"Game of the Day"} · {date}
      </p>
      <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        {"Today's pick"}: {name}
      </h2>
      <span aria-hidden="true" className="mt-4 block h-1 w-12 rounded-full bg-primary" />
    </>
  );
}

/** "Play {name} →" button under the Game of the Day description. */
export function GameOfTheDayCta({ slug, name }: { slug: string; name: string }) {
  return (
    <Link
      href={`/${slug}`}
      className="mt-5 ku-btn ku-btn-primary ku-btn-md"
    >
      {"Play {name}".replace("{name}", name)} <Arrow />
    </Link>
  );
}

/**
 * Fact of the Day chrome: eyebrow + the "new fact tomorrow" note.
 * The fact itself is passed as children (server-rendered content).
 */
export function FactOfTheDayChrome({ date, children }: { date: string; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-coin/80" />
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {"Fact of the Day"} · {date}
      </p>
      {children}
      <p className="mt-3 text-sm text-muted-foreground">{"A new fact every day — come back tomorrow for the next one."}</p>
    </div>
  );
}

/** Stories section header row (heading + blurb + "All stories" link). */
export function StoriesHeader() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
      <div>
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {"Stories"}
        </h2>
        <p className="mt-1.5 text-[15px] text-muted-foreground">{"Strategy, rules and behind-the-games writing from the Krillion crew."}</p>
      </div>
      <Link
        href="/stories"
        className="ku-btn ku-btn-secondary ku-btn-sm"
      >
        {"All stories"} <Arrow />
      </Link>
    </div>
  );
}

/** "What is Krillion Unblocked?" heading. */
export function WhatIsHeading() {
  return (
    <>
      <span aria-hidden="true" className="block h-1 w-10 rounded-full bg-primary" />
      <h2 className="mt-3 font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        {"What is Krillion Unblocked?"}
      </h2>
    </>
  );
}

/** Quick-links strip under "What is…" (question / answer / link label). */
export function QuickLinksStrip() {
  const cards: { q: string; a: string; href: string; label: string }[] = [
    {
      q: "Is it really free?",
      a: "Completely. Every game, every mode, every story — free, forever, with no account needed.",
      href: "/about",
      label: "About the site",
    },
    {
      q: "When does the daily reset?",
      a: "At midnight in your own time zone. Your streak, your clock, your rules.",
      href: "/faq",
      label: "Read the FAQ",
    },
    {
      q: "Does it work on a phone?",
      a: "Yes — every game is built mobile-first with big touch targets.",
      href: "/how-to-play",
      label: "How to Play",
    },
  ];
  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          className="group rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg"
        >
          <p className="font-serif font-bold text-foreground">{c.q}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.a}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-steel group-hover:underline">
            {c.label}
            <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
