import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { LazyWhatsNextGame as WhatsNextGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "What's Next? — Number Sequence Game | Spot the Pattern";
const DESCRIPTION =
  "Play What's Next? free: four numbers, one hidden pattern — pick the number that comes next. 100 points per correct answer, endless freshly generated sequences, no timer, no daily lock.";

const GAME = getGame("whats-next")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/whats-next",
  ogImage: "/og/whats-next.jpg",
});

const FAQS = [
  {
    q: "Is What's Next? free to play?",
    a: "Yes — completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser and your best score is stored on your own device.",
  },
  {
    q: "How many sequences are there?",
    a: "Endless. Every round is generated fresh from a real mathematical rule — arithmetic, geometric, squares, cubes, Fibonacci, primes and more — so no two runs ever show the same set of sequences and the game never runs out.",
  },
  {
    q: "What happens when I answer wrong?",
    a: "Nothing bad. The correct answer lights up green and the rule is explained — for example, “Add 7 each time” — so you always learn the pattern before the next sequence arrives. Wrong answers cost you nothing but the 100 points you would have earned.",
  },
  {
    q: "How does scoring work?",
    a: "Every correct answer is worth 100 points, flat. There is no timer and no combo, so your score is simply 100 times the number of sequences you solved in the run. Your personal best is saved on your device.",
  },
  {
    q: "Do the sequences get harder?",
    a: "Yes. The first three rounds use easy patterns — counting in steps, multiples, countdowns. From round 4 the patterns widen to geometric, squares and triangular numbers, and from round 8 the full set joins in: cubes, Fibonacci, primes, powers and interleaved sequences.",
  },
  {
    q: "When does a run end?",
    a: "Only when you choose to end it — tap End run and your results screen shows your score, how many you got right, your personal best and a share card. Play again deals freshly generated sequences.",
  },
  {
    q: "Can I play What's Next? on my phone?",
    a: "Yes. Tap a number, or use the number keys 1–4 on a keyboard. It works in any modern browser on phones, tablets, laptops and school computers.",
  },
  {
    q: "Are the sequences the same every day?",
    a: "No — What's Next? is an unlimited game, not a daily. There is no puzzle of the day; every round generates a new sequence, so you can play as many runs as you like.",
  },
];

export default function WhatsNextPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "What's Next?",
          slug: "whats-next",
          description:
            "An unlimited number-sequence game: four numbers hide one pattern — pick the number that comes next from four options, 100 points per correct answer, endless freshly generated sequences, no timer and no daily lock.",
          genre: "Puzzle / Number Sequence",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <WhatsNextGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Number sequence game · Free · No timer
          </p>
          <h1 className="mt-3 ku-h1">
            What&rsquo;s Next?
          </h1>
          <P>
            Four numbers, one hidden pattern, four possible next numbers —
            only one of them is right. Every correct answer is worth 100
            points, every wrong answer teaches you the rule, and the
            sequences are generated fresh every round, so the game never
            runs out. No timer, no lives, no daily lock: the run ends only
            when you say so.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">A pattern game that never runs dry</SectionTitle>
        <P>
          What&rsquo;s Next? is the site&rsquo;s first pure numbers game:{" "}
          <strong>every round shows four numbers that follow one real
          mathematical rule, and you have to spot it.</strong> The rule
          might be as plain as adding 7 each time, or as sneaky as two
          sequences woven together — but it is always a real rule, and the
          reveal always names it, so a wrong answer is a lesson, not a
          dead end.
        </P>
        <P>
          The sequences are not written out in advance. Each round is
          generated from one of seventeen rule families — arithmetic,
          multiples, countdowns, geometric, squares, cubes, triangular
          numbers, Fibonacci, primes, powers, multiply-and-add and more —
          with fresh numbers every time. That means no two runs ever show
          the same set of sequences, and there is no deck to exhaust.
          Below the game you will find the full rules, the scoring table,
          honest tips and answers to every question new players ask.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play What&rsquo;s Next?</SectionTitle>
        <P>A run lasts as long as you want it to — two minutes or two hundred sequences. Here is the whole flow:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Read the four numbers.</strong>{" "}
            They sit at the top of the card, followed by a question mark.
            Look for the step between them — is it adding, multiplying,
            squaring, or two patterns woven together?
          </li>
          <li>
            <strong className="text-ink">2. Pick the next number.</strong>{" "}
            Tap one of the four options, or press keys 1–4 on a keyboard.
            The three wrong options are always close to the right one, so
            guessing by size alone will not save you.
          </li>
          <li>
            <strong className="text-ink">3. See the rule.</strong>{" "}
            A correct pick lights up green for +100. A wrong pick shows red,
            the right answer lights up green, and the rule is spelled out —
            so you always learn the pattern before moving on.
          </li>
          <li>
            <strong className="text-ink">4. Keep going.</strong>{" "}
            The next sequence arrives by itself after a short pause. There is
            no timer and no limit — play ten sequences or a hundred. The
            patterns get trickier as the run goes on.
          </li>
          <li>
            <strong className="text-ink">5. End the run when you like.</strong>{" "}
            Tap End run and your results screen shows your score, how many
            you got right, your personal best and a share card. Play again
            generates fresh sequences.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: one hundred points a sequence, nothing else</SectionTitle>
        <P>
          Scoring is deliberately simple: every correct answer is worth 100
          points, and nothing else pays. There is no time bonus, no combo and
          no penalty for a wrong answer — your score is exactly 100 times the
          number of sequences you solved.
        </P>
        <CopyTable
          headers={["What happens", "Points"]}
          rows={[
            ["Correct answer", "+100"],
            ["Wrong answer", "0 — and the rule is explained"],
            ["Ending the run", "Score is banked; best score saved on your device"],
            ["Playing again", "Freshly generated sequences, score starts at 0"],
          ]}
        />
        <P>
          Because the sequences are generated, there is no perfect-run
          ceiling to chase — the number that matters is your correct count
          against your answered count, which the results screen shows next
          to your score, plus your best streak of correct answers in a row.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to spot more patterns</SectionTitle>
        <Tips
          items={[
            {
              title: "Check the gaps first",
              body: "Subtract each number from the next one. If the gaps are all the same, it is arithmetic. If the gaps grow by the same amount each time, it is a growing-steps pattern — and the next gap is one step bigger again.",
            },
            {
              title: "Divide before you add",
              body: "If the numbers grow fast — 2, 6, 18, 54 — try dividing each number by the one before it. A steady ratio means multiply each time, and the next number is just one more multiplication away.",
            },
            {
              title: "Square and cube numbers are worth memorising",
              body: "1, 4, 9, 16, 25 and 1, 8, 27, 64 are the two lists that unlock the most rounds. If a sequence looks like it is jumping by odd amounts, check whether the numbers themselves are squares or cubes.",
            },
            {
              title: "Split the sequence in two",
              body: "When the gaps jump around — big, small, big, small — the sequence is probably two patterns woven together. Look at the 1st and 3rd numbers together, then the 2nd and 4th: each pair has its own steady step.",
            },
            {
              title: "Test your guess on all four numbers",
              body: "A pattern that fits the first two numbers but breaks the fourth is the wrong pattern. Before you tap, run your rule across all four shown numbers — the right rule fits every one of them.",
            },
            {
              title: "Learn from the reveal, don't skip it",
              body: "A wrong answer shows you the rule for a reason. Pause on it for a second and work out why it fits — the same family (a square shift, a prime step, a double-and-drop) shows up again in later rounds.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">What&rsquo;s Next? FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["whats-next"]} />
      </div>
      </div>
    </>
  );
}
