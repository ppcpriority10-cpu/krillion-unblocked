import type { Metadata } from "next";
import { P } from "@/components/site/Copy";
import { WhatsNewClosing, WhatsNewHeader } from "@/components/site/WhatsNewChrome";
import { SITE } from "@/lib/site";

const TITLE = "What's New — Krillion Unblocked";
const DESCRIPTION = "What has changed on Krillion Unblocked, newest first: the launch of our twenty free daily browser games and every improvement since.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/whats-new" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/whats-new`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

const ENTRIES = [
  {
    date: "11 December 2026",
    title: "Four new functions: Yesterday, dark mode, a 20th game and favourites.",
    body: "Missed a day? Yesterday's daily puzzle is now playable for Krillion, Noillirk and Krillion City — practice only, your today's record stays untouched. The header gains a dark-mode switch, the 20th game What's Next? asks you to predict the next number in a sequence, and you can star games as favourites and filter the list to them.",
  },
  {
    date: "10 December 2026",
    title: "A new look, and a new home on Vercel.",
    body: "The whole site gets a fresh lagoon-and-navy design with a bigger hero, brighter game cards and a floating header — and it now lives at krillion-unblocked.vercel.app with twenty games, including the new Riddle game.",
  },
  {
    date: "December 2026",
    title: "New game: Riddle.",
    body: "150 original riddles in a shuffled deck — one riddle, four answers, only one of them right. 100 points per correct answer, no timer, no daily lock. Play as many runs as you like at /riddle.",
  },
  {
    date: "December 2026",
    title: "Pakistan Pack: forty prompts about Pakistan",
    body: "The first prompt pack gathers forty Pakistan-themed questions — cities and rivers, cricket and hockey greats, food, films, music, poets and festivals. Twenty come from the main answer bank and twenty were written for the pack. See the full question list on the new Packs pages.",
  },
  {
    date: "December 2026",
    title: "Eleven new games join the site",
    body: "The collection grows from seven games to eighteen: Color Logo, Tipping Point, Group Up, True or False, Coin Maze, Air Hockey, Traffic Jam, Tile Fit, Songless, Size It Up and Otto. Every one of them is free in the browser, like the original seven.",
  },
  {
    date: "December 2026",
    title: "Game of the Day and My Stats",
    body: "The home page now spotlights one Game of the Day, and the new My Stats page gathers your streaks, past daily results and personal bests in one place. Like everything else here, your stats live only in your browser — no account, no server.",
  },
  {
    date: "December 2026",
    title: "Search the whole site",
    body: "A search box in the header and a full search page: find a game, a story, a Guess question or a daily prompt. Prompt results show the prompt text only — answers are never shown in search.",
  },
  {
    date: "December 2026",
    title: "Accessibility pass",
    body: "Keyboard and screen-reader improvements across the games and the site, including spoken timer warnings when five seconds are left and calmer motion for reduced-motion preferences.",
  },
  {
    date: "December 2026",
    title: "Share your result on WhatsApp or as an image",
    body: "Results can now be shared straight to WhatsApp, or saved as an image to post anywhere. Copying your result as text still works exactly as before.",
  },
  {
    date: "December 2026",
    title: "A livelier site",
    body: "The krill mascot appears on results screens, the home hero is alive with motion, game cards carry their own colours and hover, scores count up instead of appearing instantly, and your streak shows as a flame on My Stats.",
  },
  {
    date: "10 December 2026",
    title: "All seven games checked and confirmed working",
    body: "We played through every game on the live site end to end — Krillion, Noillirk, Krillion City, Word Hunt, What's Your Guess?, Colour Memory and Sequence — and confirmed each one loads and plays as expected.",
  },
  {
    date: "November 2026",
    title: "Krillion Unblocked launches",
    body: "The site opens with seven free daily browser games: Krillion, Noillirk, Krillion City, Word Hunt, What's Your Guess?, Colour Memory and Sequence. A new challenge arrives every day, with no login and nothing to download. The launch also includes the Stories section, a combined rulebook and an FAQ.",
  },
];

export default function WhatsNewPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <WhatsNewHeader />

      <div className="mt-10 max-w-3xl space-y-10">
        {ENTRIES.map((entry) => (
          <article key={`${entry.date} — ${entry.title}`} className="border-b border-border pb-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-steel">
              {entry.date}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-foreground">
              {entry.title}
            </h2>
            <P>{entry.body}</P>
          </article>
        ))}
      </div>

      <div className="mt-10 max-w-3xl">
        <WhatsNewClosing />
      </div>
    </div>
  );
}
