import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/site/AdSlot";
import { P, SectionTitle } from "@/components/site/Copy";
import { SITE } from "@/lib/site";

const TITLE = "About Krillion Unblocked — Free Daily Games";
const DESCRIPTION = "The story behind Krillion Unblocked: twenty original free daily browser games, a local-first philosophy, and why the obvious answer is never the right one.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/about`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function AboutPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <header className="max-w-3xl">
        <p className="ku-eyebrow">
          About
        </p>
        <h1 className="mt-3 ku-h1">
          About Krillion Unblocked
        </h1>
      </header>

      <div className="mt-6 max-w-3xl space-y-5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        <P>
          Krillion Unblocked started with a small annoyance: most trivia games reward the
          people who memorise facts, not the people who think interestingly. Knowing that
          a banana is a fruit tells us nothing about you; knowing that your mind goes to
          quince when everyone else is reaching for apples — that is a personality trait.
          The flagship game was built to measure exactly that, and the other nineteen
          games grew around it, one idea at a time, over months of playing our own dailies
          every morning before writing a line about them.
        </P>
        <P>
          The name is a quiet pun. A &ldquo;krillion&rdquo; is our invented unit for the
          rarity of an answer — one in a krillion means the thought that almost nobody else
          has. The squid in the logo is its mascot: a creature that lives deep, where the
          rare answers swim. Every point you earn is ten metres of depth, and a perfect
          game touches the trench floor at 7,000 metres.
        </P>
        <P>
          Behind the games sits one answer bank: 7,704 prompts, sorted into nine
          categories, with general knowledge the largest at 1,904 and food the smallest at
          430. Geography (1,536) and history (1,277) follow close behind, and animals,
          music, movies, science and sports fill the middle of the table. We publish those
          exact counts because a bank you can count is a bank you can trust. The bank is
          ours alone — built prompt by prompt, never scraped — and the site itself is
          independent: no connection to the official Krillion game at krillion.io, no
          borrowed puzzles, no borrowed art.
        </P>
      </div>

      <SectionTitle id="philosophy">What we believe a games site owes you</SectionTitle>
      <div className="mt-4 max-w-3xl space-y-5">
        <P>
          <strong className="text-foreground">Instant play.</strong> No account, no download,
          no cookie wall, no newsletter interstitial. Click a game and you are playing within
          seconds, on a phone or a decade-old laptop.
        </P>
        <P>
          <strong className="text-foreground">Honest dailies.</strong> Everyone gets the same
          puzzle on the same calendar day, scored by the same rules, resetting at midnight in
          your own time zone. Results are spoiler-free so sharing never ruins a friend&apos;s
          puzzle — and we never sell a second attempt, a hint, or a way to skip the queue.
          The daily is the same for everyone, or it means nothing.
        </P>
        <P>
          <strong className="text-foreground">Local-first privacy.</strong> Your scores,
          streaks and bests live in your browser&apos;s local storage. The site has no
          accounts, no analytics, no tracking scripts and no third-party requests. What you
          play stays on your device.
        </P>
        <P>
          <strong className="text-foreground">Original everything.</strong> The games, the
          words, the rules and the art are our own — no borrowed assets, no scraped content,
          no cloned puzzles. The concepts may be familiar genres; the execution is ours.
        </P>
      </div>

      <SectionTitle id="what-is-here">What is on the site</SectionTitle>
      <div className="mt-4 max-w-3xl space-y-5">
        <P>
          Twenty games: the flagship{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
            Krillion Unblocked
          </Link>{" "}
          and its endless{" "}
          <Link className="font-semibold text-steel hover:underline" href="/unlimited">
            Unlimited
          </Link>{" "}
          mode, the reversed{" "}
          <Link className="font-semibold text-steel hover:underline" href="/noillirk">
            Noillirk
          </Link>
          , the skyline climb{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-city">
            Krillion City
          </Link>
          , the daily{" "}
          <Link className="font-semibold text-steel hover:underline" href="/word-hunt">
            Word Hunt
          </Link>{" "}
          grid, the estimation quiz{" "}
          <Link className="font-semibold text-steel hover:underline" href="/whats-your-guess">
            What&apos;s Your Guess?
          </Link>
          , the perception test{" "}
          <Link className="font-semibold text-steel hover:underline" href="/colour-memory">
            Colour Memory
          </Link>{" "}
          and the unlimited{" "}
          <Link className="font-semibold text-steel hover:underline" href="/sequence">
            Sequence
          </Link>
          , plus twelve more:{" "}
          <Link className="font-semibold text-steel hover:underline" href="/color-logo">
            Color Logo
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/tipping-point">
            Tipping Point
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/group-up">
            Group Up
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/true-or-false">
            True or False
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/coin-maze">
            Coin Maze
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/air-hockey">
            Air Hockey
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/traffic-jam">
            Traffic Jam
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/tile-fit">
            Tile Fit
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/songless">
            Songless
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/size-it-up">
            Size It Up
          </Link>
          ,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/otto">
            Otto
          </Link>
          {" "}and{" "}
          <Link className="font-semibold text-steel hover:underline" href="/riddle">
            Riddle
          </Link>
          . Around them: a{" "}
          <Link className="font-semibold text-steel hover:underline" href="/stories">
            Stories
          </Link>{" "}
          section with genuine strategy writing, a{" "}
          <Link className="font-semibold text-steel hover:underline" href="/how-to-play">
            combined rulebook
          </Link>{" "}
          and an{" "}
          <Link className="font-semibold text-steel hover:underline" href="/faq">
            FAQ
          </Link>{" "}
          that answers real questions.
        </P>
        <P>
          The games keep growing: new prompts, new questions and new stories are added
          regularly, and suggestions from players become content. If an answer you love is
          missing from the board, tell us — it might join the krillion. You can browse the
          questions themselves, never the answers, in the{" "}
          <Link className="font-semibold text-steel hover:underline" href="/prompt-explorer">
            Prompt Explorer
          </Link>
          , and send a prompt idea through{" "}
          <Link className="font-semibold text-steel hover:underline" href="/submit-prompt">
            Submit a Prompt
          </Link>
          .
        </P>
      </div>

      <div className="mt-12 max-w-3xl">
        <AdSlot format="leaderboard" />
      </div>

      <p className="mt-10 max-w-3xl text-center">
        <Link href="/krillion-unblocked" className="ku-btn ku-btn-primary ku-btn-md">
          Play today&apos;s dive →
        </Link>
      </p>
    </div>
  );
}
