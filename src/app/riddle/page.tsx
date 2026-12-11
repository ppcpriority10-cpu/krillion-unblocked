import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyRiddleGame as RiddleGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Riddle — 150 Original Riddles | One Right Answer";
const DESCRIPTION = "Play Riddle free: 150 original riddles in a shuffled deck, four answers each, only one right. 100 points per correct answer, no timer.";

const GAME = getGame("riddle")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/riddle",
  ogImage: "/og/riddle.jpg",
});

const FAQS = [
  {
    q: "Is Riddle free to play?",
    a: "Yes. Riddle costs nothing and asks for nothing — no account, no install, no paywall. It runs entirely in your browser, and your best score is stored on your own device.",
  },
  {
    q: "How many riddles are there?",
    a: "150 original riddles, written for this game rather than copied from riddle lists. They are shuffled into a fresh deck every run, so the order is different each time — and no riddle repeats until you have seen the whole deck.",
  },
  {
    q: "What happens when I answer wrong?",
    a: "Nothing bad. The correct answer lights up green, your wrong pick shows red, and after a short pause the next one appears. Wrong answers cost you nothing but the 100 points you would have earned.",
  },
  {
    q: "How does scoring work?",
    a: "Every correct answer is worth 100 points, flat. There is no timer and no combo, so your score is simply 100 times the number of riddles you solved in the run. Your personal best is saved on your device.",
  },
  {
    q: "When does a run end?",
    a: "Only when you choose to end it — tap End run and your results screen shows your score, how many you got right, your personal best and a share card. Play again deals a freshly shuffled deck.",
  },
  {
    q: "Are the riddles the same every day?",
    a: "No — Riddle is an unlimited game, not a daily. There is no puzzle of the day; every run shuffles the same 150 riddles into a new order, so you can play as many runs as you like.",
  },
];

export default function RiddlePage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Riddle",
          slug: "riddle",
          description:
            "An unlimited riddle game: 150 original riddles in a shuffled deck, four answers each with only one right, 100 points per correct answer, no timer and no daily lock.",
          genre: "Puzzle / Riddle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <RiddleGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Riddle game · Free · No timer
          </p>
          <h1 className="mt-3 ku-h1">
            Riddle
          </h1>
          <P>
            Riddle is an unlimited brain-teaser game: 150 original riddles in a
            shuffled deck, four answers each and only one right,{" "}
            <strong>100 points for every correct answer</strong>. A wrong pick costs
            nothing but the points — the right answer lights up and the next riddle
            arrives. No timer, no lives, no daily lock: the run ends only when you
            say so.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">A riddle deck that never runs dry</SectionTitle>
        <P>
          Riddle is the simplest game on the site to learn and one of the
          hardest to put down: <strong>every riddle has exactly one correct
          answer hiding among four plausible ones.</strong> The distractors
          are the same kind of thing as the answer — a wrong pick should feel
          close, not silly — so the game is really about reading the riddle
          twice and trusting the reading that fits every word of it.
        </P>
        <P>
          The deck holds 150 original riddles, written for this game rather
          than copied from riddle lists, and it mixes five kinds of trick:
          words doing double duty, letters hiding in plain sight, impossible
          premises, counting puzzles, and body-part riddles like a clock&apos;s
          hands or a shoe&apos;s tongue. Each run shuffles them into a new
          order, and no riddle repeats until you have seen all 150 — so a
          long run keeps feeling fresh, and a short run never shows you the
          same riddle twice. Below the game you will find the full rules, the
          scoring table, honest tips and answers to every question new players
          ask.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Riddle</SectionTitle>
        <P>A run lasts as long as you want it to — two minutes or two hundred riddles. Here is the whole flow:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Read the card.</strong>{" "}
            The riddle sits at the top of the card. Read it twice — the wording is
            the whole puzzle, and the clue you need is usually in the word
            you skimmed past.
          </li>
          <li>
            <strong className="text-ink">2. Pick one of four answers.</strong>{" "}
            Tap an answer, or press keys 1–4 on a keyboard. The four options
            are always the same kind of thing, so guessing by category alone
            will not save you.
          </li>
          <li>
            <strong className="text-ink">3. See the answer.</strong>{" "}
            A correct pick lights up green for +100. A wrong pick shows red
            and the right answer lights up green, so you always learn the
            answer before moving on.
          </li>
          <li>
            <strong className="text-ink">4. Keep going.</strong>{" "}
            The next one arrives by itself after a short pause. There is no
            timer and no limit — play ten riddles or a hundred.
          </li>
          <li>
            <strong className="text-ink">5. End the run when you like.</strong>{" "}
            Tap End run and your results screen shows your score, how many
            you got right, your personal best and a share card. Play again
            deals a freshly shuffled deck.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: one hundred points a riddle, nothing else</SectionTitle>
        <P>
          Scoring is deliberately simple: every correct answer is worth 100
          points, and nothing else pays. There is no time bonus, no combo and
          no penalty for a wrong answer — your score is exactly 100 times the
          number of riddles you solved.
        </P>
        <CopyTable
          headers={["What happens", "Points"]}
          rows={[
            ["Correct answer", "+100"],
            ["Wrong answer", "0 — and the right answer is shown"],
            ["Ending the run", "Score is banked; best score saved on your device"],
            ["Playing again", "Freshly shuffled deck, score starts at 0"],
          ]}
        />
        <P>
          Because the deck has 150 riddles, a perfect run through the whole
          deck would be worth 15,000 points — but nobody is expected to play
          one run that long. The number that matters is your correct count
          against your answered count, which the results screen shows next to
          your score. Most rival riddle games cap you at thirty riddles or
          three lives; here the only limit is how long you want to keep playing.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to solve more riddles</SectionTitle>
        <Tips
          items={[
            {
              title: "Read it twice before looking at the answers",
              body: "The answers are designed to pull you toward the obvious reading. A second slow read of the riddle usually shows which word the obvious reading ignores — and that word is the clue.",
            },
            {
              title: "Take every word literally",
              body: "Riddles hide in ordinary words doing double duty: a needle's eye, a river's mouth, a table's legs. If a word in the riddle also names a part of something else, that something else is probably the answer.",
            },
            {
              title: "Run the elimination ladder",
              body: "Four options, one answer. Cross out the three that break even one word of the riddle — a piano has keys but opens no doors, a clock has hands but no arms — and the survivor is usually right. Elimination beats guessing, because it uses the riddle instead of your first hunch.",
            },
            {
              title: "Watch for letter riddles",
              body: "Some riddles are about the words themselves, not the things they describe: letters in the middle of a month, a word that gets shorter when you add to it. When a riddle sounds impossible about a thing, try it about a word.",
            },
            {
              title: "Learn from the reveal, don't skip it",
              body: "A wrong answer shows you the right one for a reason. Pause on it for a second and work out why it fits — the same trick (a double meaning, a hidden letter) shows up again in other riddles.",
            },
            {
              title: "End the run while you're ahead",
              body: "There is no prize for the longest run, only for the best score. If your correct count is high and your focus is slipping, end the run, bank the best, and come back fresh — a new shuffle is one tap away.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Riddle FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["riddle"]} />
      </div>
      </div>
    </>
  );
}
