import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { SEARCH_INDEX_META } from "@/data/search-index";
import { PromptExplorerChrome } from "@/components/site/PromptExplorerChrome";

const TITLE = "Prompt Explorer — Browse All 7,704 Krillion Prompts";
const DESCRIPTION = "Browse every prompt in the Krillion Unblocked answer bank by category — the questions only, never the answers. 7,704 prompts across nine categories.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/prompt-explorer",
});

export default function PromptExplorerPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        Browse the bank
      </p>
      <h1 className="mt-3 ku-h1">
        Prompt Explorer
      </h1>
      <p className="ku-lede">
        Every question the daily games can ask — {SEARCH_INDEX_META.promptCount.toLocaleString()}{" "}
        prompts across nine categories, from general knowledge to food.
        This page shows the prompts only: the answer lists are never
        published anywhere, so browsing here cannot spoil tomorrow&apos;s
        game. Free, no login, no download.
      </p>
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        The nine categories are general knowledge (1,904 prompts), geography (1,536),
        history (1,277), animals (587), music (575), movies (508), science (445), sports
        (442) and food (430). Pick a category to browse its questions — the same prompts
        feed the Krillion dive, the Noillirk climb and the Krillion City skyline.
      </p>
      <PromptExplorerChrome />
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The nine categories at a glance
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The bank is not evenly spread, and the spread itself tells you
          where the game lives. General knowledge is a quarter of the bank
          on its own; geography and history together are nearly half. The
          table below is the whole bank, counted — no category here is a
          guess.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Category</th>
                <th className="py-2 pr-3 font-bold text-foreground">Prompts</th>
                <th className="py-2 font-bold text-foreground">Share of the bank</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">General knowledge</td>
                <td className="py-2 pr-3">1,904</td>
                <td className="py-2">About 1 in 4 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Geography</td>
                <td className="py-2 pr-3">1,536</td>
                <td className="py-2">About 1 in 5 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">History</td>
                <td className="py-2 pr-3">1,277</td>
                <td className="py-2">About 1 in 6 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Animals</td>
                <td className="py-2 pr-3">587</td>
                <td className="py-2">About 1 in 13 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Music</td>
                <td className="py-2 pr-3">575</td>
                <td className="py-2">About 1 in 13 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Movies</td>
                <td className="py-2 pr-3">508</td>
                <td className="py-2">About 1 in 15 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Science</td>
                <td className="py-2 pr-3">445</td>
                <td className="py-2">About 1 in 17 prompts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Sports</td>
                <td className="py-2 pr-3">442</td>
                <td className="py-2">About 1 in 17 prompts</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Food</td>
                <td className="py-2 pr-3">430</td>
                <td className="py-2">About 1 in 18 prompts</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Food is the smallest category, and the most personal one: dishes,
          ingredients and street food reward a memory built at a table, not
          in a textbook. If a category keeps costing you points in the
          daily game, that is the one to practise — the{" "}
          <a href="/unlimited" className="font-bold text-primary underline underline-offset-2">
            unlimited game
          </a>{" "}
          draws from the same bank, so you can drill it without waiting for
          tomorrow.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How to use the Prompt Explorer
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Search for a word you remember — a country, an animal, a film —
          and the explorer finds every prompt that contains it. Or pick a
          category and read through its questions, one at a time. Found a
          prompt you want to test yourself on? Open it in the{" "}
          <a href="/rarity-checker" className="font-bold text-primary underline underline-offset-2">
            Rarity Checker
          </a>{" "}
          and type the answer you would have given: the checker returns
          only that answer&apos;s tier, so the rest of the prompt&apos;s
          answers stay hidden.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The explorer is also the fastest way to check whether a prompt
          already exists before you suggest one of your own. If your idea
          is already in the bank, there is nothing to add — and if it is
          not, the{" "}
          <a href="/submit-prompt" className="font-bold text-primary underline underline-offset-2">
            Submit a Prompt
          </a>{" "}
          page is where it goes.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What the explorer shows — and what it never shows
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          It shows the questions, and only the questions. No answers, no
          tiers, no counts, no hints. Other prompt libraries publish the
          answers beside the questions, which makes them useless for
          practice — you read the answer before you have had the chance to
          think of one. This page is built the other way round: you can
          read all 7,704 questions and still walk into tomorrow&apos;s
          game knowing nothing you did not already know.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That is also why the explorer is safe to share. Send a friend a
          category to browse and you have not spoiled a single prompt for
          them — there is nothing on this page that gives an answer away.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          One bank, three games
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The same prompts feed Krillion, Noillirk and Krillion City, so a
          question you meet in one game can return in another — scored a
          different way each time. In Krillion the rarest answer wins; in
          Noillirk the crowd&apos;s answer wins; in Krillion City the same
          climb runs upward instead of down. Browsing the bank once
          therefore prepares you for all three, and the{" "}
          <a href="/packs" className="font-bold text-primary underline underline-offset-2">
            prompt packs
          </a>{" "}
          take the same idea further, gathering forty prompts on one theme.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Krillion Unblocked is an independent site and is not affiliated
          with krillion.io, the official game. This bank is our own: 7,704
          prompts written and curated for this site, with more than a
          million answers behind them.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Prompt Explorer questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">How many prompts are in the bank?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              7,704 prompts across nine categories, from 1,904 in general knowledge down to 430 in food. Every prompt has a full answer list behind it — more than a million answers in total — but the answers are never published, here or anywhere else on the site.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can browsing the explorer spoil tomorrow&apos;s game?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. The explorer lists questions only, with no answers, tiers or hints of any kind. You can read every prompt in the bank and still face tomorrow&apos;s seven prompts with nothing given away — the most you will learn is which kinds of questions the game asks.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Why are there no answers on this page?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Because answers are the game. Publishing them beside the questions would turn practice into reading, and the daily dive into a memory test of a list. The Rarity Checker is the one place answers meet the light — one answer at a time, tier only, never the whole list.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Which category has the most prompts?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              General knowledge, with 1,904 prompts — about a quarter of the bank. Geography is next at 1,536, then history at 1,277. Together those three are nearly half the bank, which is why a daily dive so often turns on a country, a date or a wide-open general question.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I suggest a prompt for the bank?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Yes — use the Submit a Prompt page. Check the explorer first so you do not suggest a prompt that is already here, then send your question with its category and a few example answers. Every suggestion is held for a human review before anything is added.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
