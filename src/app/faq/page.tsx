import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/site/AdSlot";
import { Faq, P, SectionTitle } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";

const TITLE = "Krillion Unblocked FAQ — Rules, Scoring & Reset Time";
const DESCRIPTION = "Answers to common questions about Krillion Unblocked: accounts, daily resets, scoring, streaks, devices, privacy and how the answer bank works.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/faq" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/faq`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

const FAQS = [
  {
    q: "What is Krillion Unblocked?",
    a: "A collection of twenty original free browser games built around daily puzzles: Krillion, where rare answers win; Noillirk, where common answers win; and Krillion City, where rare answers climb a skyline — plus Word Hunt, What's Your Guess?, Colour Memory, Sequence and thirteen more. Everything runs in your browser: no install, no account, no cost.",
  },
  {
    q: "Is Krillion Unblocked the official Krillion game?",
    a: "No. Krillion Unblocked is an independent site with its own games and its own 7,704-prompt answer bank. The official game lives at krillion.io. Ours borrows the rare-answer idea — the rarest correct answer scores most — but nothing here is affiliated with, or endorsed by, the official game or its maker.",
  },
  {
    q: "What does 'one in a krillion' mean?",
    a: "It is a play on 'one in a million'. A krillion is a made-up enormous number in the family of zillion and gazillion, built on krill, the shrimp-like animals of the ocean. The phrase comes from the film Happy Feet Two (2011) — 'I am one in a krillion'. Here it is also the top scoring tier, worth 100 points.",
  },
  {
    q: "How do you spell Krillion?",
    a: "K-R-I-L-L-I-O-N, with two Ls. The usual slips are dropping a letter — krillin, krilion, krillon — or doubling the wrong one, like kirllion and krilloon. If your search did not find the game, try the full spelling: Krillion Unblocked. Noillirk, our mirror game, is Krillion spelled backwards.",
  },
  {
    q: "Is it really free? What's the catch?",
    a: "It is really free. There is no paywall, no premium tier and no account system, and we never sell a second daily attempt. The site is designed to be supported later by the clearly-labelled advertising slots you can see at the bottom of pages — right now they are empty placeholders.",
  },
  {
    q: "Do I need to create an account?",
    a: "No. There is no login anywhere on the site. Your scores, streaks and settings are stored in your browser's local storage, which also means clearing your browser data clears your history — and a streak built on your phone does not appear on your laptop.",
  },
  {
    q: "When exactly do the daily games reset?",
    a: "At midnight in your own local time zone, according to your device's clock — not midnight in New York or London. A finished daily shows a live countdown to the next one, so you always know how long the wait is.",
  },
  {
    q: "Can I play yesterday's daily puzzle?",
    a: "Yes — Krillion, Noillirk and Krillion City each have a Yesterday mode that replays yesterday's seven prompts with the same scoring. It is practice only: it never counts toward today's game, your streak or your daily record. Look for the 'Play yesterday's dive / climb' link under the game on each game page.",
  },
  {
    q: "How is my score calculated in Krillion?",
    a: "Every accepted answer in the bank has a popularity score from 1 (nearly unique) to 100 (the first word everyone says). Your answer's popularity maps to a tier: One in a Krillion 100, Deep Cut 85, Rare 60, Schooler 30, Too Clever 15, Plankton 10, No Catch 0. Total points convert to depth at 10 metres per point.",
  },
  {
    q: "My obviously-correct answer scored zero. Why?",
    a: "A 'No Catch' means the answer is not on our board for that prompt. The bank is built from survey-style answers — hundreds of them — but no board can hold everything. Plurals and light spelling variations are matched automatically, so a zero usually means the answer itself is missing, not your spelling.",
  },
  {
    q: "Why did my clever answer score only 15 points?",
    a: "That is the Too Clever trap, and it catches almost everyone. Your first idea is the crowd's idea; your second idea — the clever dodge — is the idea a whole school of players had too. The points live one step further out: a specific, slightly sideways answer, like a small island capital instead of the famous one.",
  },
  {
    q: "Where is my data stored? Do you track me?",
    a: "Everything lives in your browser's local storage on your own device. The site has no accounts, no analytics scripts, no third-party requests and no tracking of any kind. Clearing your browser data clears your history, and there is nothing stored anywhere else to recover it from. The full detail is in the Privacy Policy.",
  },
  {
    q: "Does the site work on phones and tablets?",
    a: "Yes — every game is designed mobile-first with large touch targets, and everything works on any modern browser including school and library computers. No download, no plug-in. The same daily puzzle loads identically on phone, tablet and desktop, so scores can be compared across devices.",
  },
  {
    q: "Is there a Krillion app?",
    a: "No. There is no Krillion Unblocked app to download, and there is no app-store listing — the games run entirely in your browser. Open the site on a phone, tablet or desktop and play straight away; nothing installs and nothing updates. The same daily puzzle loads on every device, so a phone and a laptop can compare scores.",
  },
  {
    q: "Is it really 'unblocked'? Can I play at school?",
    a: "The name means the games are free to play instantly in a browser — nothing is downloaded and nothing is installed. Whether you may play on a given network depends on its rules, so always follow your school's or workplace's policies. No page here explains how to get around a filter.",
  },
  {
    q: "Can I suggest prompts, questions or features?",
    a: "Please do — the games grow through suggestions. Write to us via the contact page with your prompt ideas (with a few example answers and how common you think they are) or any bug reports. Accepted answers are graded into a tier and added to the bank in a later update.",
  },
  {
    q: "How do streaks work exactly?",
    a: "Finish the Krillion daily on consecutive calendar days — by your local clock — and the counter climbs. Miss a day and it resets to zero the next time you play. Playing at 11 PM one day and 8 AM the next counts as two consecutive days, because the date changed.",
  },
  {
    q: "Can I redo today's Krillion dive?",
    a: "No — each daily game allows one attempt a day, and it locks once you finish. If you want more, play Krillion Unlimited for endless prompts with the same scoring, replay yesterday's dive, or test answers in the Rarity Checker. Your next daily opens at midnight in your own time zone.",
  },
  {
    q: "Is there a Krillion leaderboard?",
    a: "No global leaderboard. Your scores, streaks and personal bests live only in your own browser, so there is no worldwide table to climb. My Stats shows your own records, and the Weekly Challenge gives everyone the same goal to chase — play five different games and score 2,000 points.",
  },
  {
    q: "What do the coloured squares in the share grid mean?",
    a: "On a Krillion dive they are your seven answers, one square per prompt, coloured by the tier each answer landed in: purple is One in a Krillion, blue a Deep Cut, green Rare, yellow a Schooler, orange Too Clever, white Plankton and black a No Catch. The grid hides the words, so you can share without spoiling the prompts.",
  },
  {
    q: "What categories does Krillion Unblocked cover?",
    a: "Nine. General knowledge leads with 1,904 prompts, then geography with 1,536 and history with 1,277. Animals (587), music (575), movies (508), science (445), sports (442) and food (430) make up the rest — 7,704 prompts in total. You can browse the questions, never the answers, in the Prompt Explorer.",
  },
  {
    q: "Can I play against my friends?",
    a: "There is no live multiplayer or duel mode. The closest thing is pass-and-play: hand one device around and take turns on the same daily puzzle, then compare scores. Each daily is the same for everyone on the same date, so a shared score is a fair race — share yours with the spoiler-free share text.",
  },
];

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQS)} />
      <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
        <header className="max-w-3xl">
          <p className="ku-eyebrow">
            Help centre
          </p>
          <h1 className="mt-3 ku-h1">
            Frequently asked questions
          </h1>
          <P>
            The questions players actually ask, answered plainly. If yours is missing, the{" "}
            <Link className="font-semibold text-steel hover:underline" href="/contact">
              contact page
            </Link>{" "}
            is one click away.
          </P>
        </header>

        <SectionTitle id="questions">All questions</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <div className="mt-10 max-w-3xl rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-xl font-bold tracking-tight text-foreground">
            Ready to play?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Start with the flagship:{" "}
            <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
              today&apos;s Krillion dive
            </Link>{" "}
            — or read the{" "}
            <Link className="font-semibold text-steel hover:underline" href="/how-to-play">
              combined rulebook
            </Link>{" "}
            first.
          </p>
        </div>

        <div className="mt-12 max-w-3xl">
          <AdSlot format="leaderboard" />
        </div>
      </div>
    </>
  );
}
