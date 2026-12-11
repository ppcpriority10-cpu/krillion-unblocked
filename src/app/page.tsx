import type { Metadata } from "next";
import { GAMES, GAME_CATEGORIES } from "@/data/games";
import { STORIES } from "@/data/stories";
import { factOfTheDay } from "@/data/facts";
import { formatLongDate, pickDaily, todayKey } from "@/lib/daily";
import { GameCard } from "@/components/site/GameCard";
import { GamesBrowser } from "@/components/site/GamesBrowser";
import { StoryCard } from "@/components/site/StoryCard";
import { AdSlot } from "@/components/site/AdSlot";
import { JsonLd } from "@/components/site/JsonLd";
import { Greeting } from "@/components/site/Greeting";
import { LivingHero } from "@/components/site/LivingHero";
import { PlayedTodayBadge } from "@/components/site/PlayedTodayBadge";
import { RarestAnswerToday } from "@/components/site/RarestAnswerToday";
import { YesterdayLink } from "@/components/site/YesterdayLink";
import { SearchBox } from "@/components/site/SearchBox";
import { HomeReminderCheck } from "@/components/site/DailyReminder";
import {
  FactOfTheDayChrome,
  GameOfTheDayCta,
  GameOfTheDayHeader,
  HomeHeroCopy,
  QuickLinksStrip,
  StoriesHeader,
  WhatIsHeading,
} from "@/components/site/HomeChrome";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/lib/metadata";

/**
 * Games browser (favorites + filters) lives in its own module
 * (split out of HomeChrome 2026-12-11, lightweight round B) and is
 * imported statically: next/dynamic did NOT split it out of the home
 * page's initial chunk in the App Router (verified in the final build
 * — the component's strings stayed in app/page-*.js and no
 * loadable-manifest entry was created), so the dynamic boundary only
 * added loader overhead. Reverted to a static import 2026-12-11.
 */

export const metadata: Metadata = pageMetadata({
  title: "Krillion Unblocked — Free Daily Browser Games",
  description:
    "Play Krillion Unblocked free: 20 daily browser games — the rare-answer dive, the reversed climb, word grids and more. No login, no download.",
  path: "/",
});

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  publisher: {
    "@type": "Organization",
    name: SITE.name,
    url: SITE.url,
  },
};

export default function HomePage() {
  const latestStories = STORIES.slice(0, 3);
  // Game of the Day: deterministic pick — same date, same game, for everyone.
  const gameOfTheDay = pickDaily(GAMES, 1, todayKey())[0];

  return (
    <>
      <HomeReminderCheck />
      <JsonLd data={websiteJsonLd} />

      {/* ---------------- game-hub hero: deep navy ocean band ---------------- */}
      <section className="ku-hero-band relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-ink via-steel to-ink">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/25"
        />
        <div className="ku-hero-glow" aria-hidden="true" />
        <LivingHero />
        <div className="relative mx-auto max-w-5xl px-4 py-12 sm:py-20">
          <Greeting />

          <div className="ku-page-enter ku-page-enter-2">
            <HomeHeroCopy />
          </div>
        </div>
      </section>

      {/* ---------------- game of the day: featured spotlight ---------------- */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:py-12">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-lg sm:p-8">
            <GameOfTheDayHeader date={formatLongDate(todayKey())} name={gameOfTheDay.name} />
            <div className="mt-7 grid gap-6 sm:grid-cols-[minmax(0,400px)_1fr] sm:items-start">
              <GameCard game={gameOfTheDay} featured />
              <div>
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  {gameOfTheDay.description}
                </p>
                <div className="mt-4">
                  <PlayedTodayBadge slug={gameOfTheDay.slug} />
                </div>
                <GameOfTheDayCta slug={gameOfTheDay.slug} name={gameOfTheDay.name} />
              </div>
            </div>
            {/* Rarest Answer of the Day (Krillion's daily set). */}
            <div className="mt-8 max-w-2xl">
              <RarestAnswerToday />
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- missed yesterday? ---------------- */}
      <div className="pt-10">
        <YesterdayLink />
      </div>

      {/* ---------------- games by category ---------------- */}
      <section id="games" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-14">
        {/* find a game instantly */}
        <div className="mb-12 rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <SearchBox variant="mobile" />
        </div>
        {/* games list with favorites + filters (client component) */}
        <GamesBrowser games={GAMES} categories={GAME_CATEGORIES} />
      </section>

      {/* ---------------- fact of the day ---------------- */}
      <section className="mx-auto max-w-5xl px-4 py-10">
        <FactOfTheDayChrome date={formatLongDate(todayKey())}>
          <p className="mt-3 font-serif text-lg leading-relaxed text-foreground sm:text-xl">
            {factOfTheDay()}
          </p>
        </FactOfTheDayChrome>
      </section>

      {/* ---------------- stories ---------------- */}
      <section className="border-y border-border bg-muted/30 py-14">
        <div className="mx-auto max-w-5xl px-4">
          <StoriesHeader />
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latestStories.map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- what is ---------------- */}
      <section className="mx-auto max-w-5xl px-4 py-14">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <WhatIsHeading />
            <p className="mt-4 border-l-2 border-steel pl-4 font-serif text-lg italic leading-relaxed text-foreground/85">
              One in a krillion — our word for an answer so rare that almost nobody else
              finds it before the timer runs out.
            </p>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            <p>
              Krillion Unblocked is twenty free browser games built around one shared
              daily ritual: a puzzle everyone plays on the same day, scored by the same
              rules, that resets at midnight in your own time zone — not New York&apos;s,
              not London&apos;s, yours. There is nothing to install, nothing to sign up
              for and nothing to pay. The games load in seconds and run entirely on your
              device, phone or decade-old laptop alike.
            </p>
            <p>
              The flagship game flips trivia on its head. Instead of rewarding the answer
              everyone knows, it rewards the answer almost nobody gives: type
              &ldquo;mango&rdquo; and you barely leave the surface, type
              &ldquo;medlar&rdquo; and you drop hundreds of metres toward the trench.
              Its mirror game, Noillirk, flips the rule back — the most popular answer
              wins — so the same seven-prompt habit trains both ends of your
              crowd-reading instincts. Before the daily counts, the Rarity Checker lets
              you test whether an answer is genuinely rare or merely feels clever.
            </p>
            <p>
              Around the dailies sit a word-grid chase, an estimation quiz, a
              colour-perception test, a pattern-memory classic and fifteen more games —
              nine daily, eleven unlimited — plus a Stories section of honest strategy
              writing that shows its working instead of handing you answers. Your
              scores, streaks and personal bests live in your browser via local storage:
              no account, no tracking, no nonsense.
            </p>
            <p>
              The answer bank holds 7,704 prompts across nine categories: general knowledge
              (1,904), geography (1,536), history (1,277), animals (587), music (575),
              movies (508), science (445), sports (442) and food (430). Every game runs in
              a normal browser, including on a school Chromebook, with nothing to install —
              though whether you may play on a school or work network is up to that
              network&apos;s rules. Krillion Unblocked is an independent site: it is not
              affiliated with, or endorsed by, the official Krillion game at krillion.io.
            </p>
          </div>
        </div>

        {/* quick links strip */}
        <QuickLinksStrip />

        <div className="mt-12">
          <AdSlot format="leaderboard" />
        </div>
      </section>
    </>
  );
}
