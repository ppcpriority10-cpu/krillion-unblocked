import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { LazyWhatsNextGame as WhatsNextGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "What's Next? — Number Sequence Game | Spot the Pattern";
const DESCRIPTION = "Play What's Next? free: four numbers, one hidden pattern — pick the number that comes next. 100 points per answer, endless sequences.";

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
    a: "Endless. Every round is generated fresh from a real mathematical rule — arithmetic, geometric, squares, cubes, Fibonacci, primes and more — so no two runs ever show the same set of sequences and the game never runs out. There is no puzzle of the day; every round generates a new sequence.",
  },
  {
    q: "What happens when I answer wrong?",
    a: "Nothing bad. The right number turns green and the rule is written out — for example, “Add 7 each time” — so every round teaches you its pattern before the next one arrives. A wrong answer loses you only the 100 points that sequence was worth.",
  },
  {
    q: "How does scoring work?",
    a: "Every correct answer is worth 100 points, flat. There is no timer and no combo, so your score is simply 100 times the number of sequences you solved in the run. A run ends only when you tap End run, and you will see your points total, how many sequences you solved, your best run so far and a share card.",
  },
  {
    q: "Do the sequences get harder?",
    a: "Yes. The first three rounds use easy patterns — counting in steps, multiples, countdowns. From round 4 the patterns widen to geometric, squares and triangular numbers, and from round 8 the full set joins in: cubes, Fibonacci, primes, powers and interleaved sequences.",
  },
  {
    q: "Can I play What's Next? on my phone?",
    a: "Yes. Tap a number, or use the number keys 1–4 on a keyboard. It works in any modern browser on phones, tablets, laptops and school computers.",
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
            only one of them is right. What&apos;s Next? is the site&apos;s
            number-sequence game: every correct answer is worth 100 points,
            every wrong answer teaches you the rule, and the sequences are
            generated fresh every round from seventeen rule families, so the
            game never runs out. No timer, no lives, no daily lock: you decide when the run ends.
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
          dead end. Number series are the classic inductive-reasoning test
          in IQ and aptitude exams, and this game is that test with the
          timer taken away.
        </P>
        <P>
          The sequences are not written out in advance. Each round is
          generated from one of seventeen rule families, with fresh numbers
          every time. That means no two runs ever show the same set of
          sequences, and there is no deck to exhaust. The full list of
          families is below — it is the whole game, in one table.
        </P>
        <CopyTable
          headers={["Rule family", "What it does", "Example"]}
          rows={[
            ["Arithmetic", "Adds the same number each step", "3, 7, 11, 15, …"],
            ["Countdown", "Subtracts the same number each step", "20, 17, 14, 11, …"],
            ["Multiples", "Counts in multiples of a number", "6, 12, 18, 24, …"],
            ["Geometric", "Multiplies by the same number", "2, 6, 18, 54, …"],
            ["Halving", "Divides by the same number", "64, 32, 16, 8, …"],
            ["Squares", "Square numbers in order", "1, 4, 9, 16, …"],
            ["Cubes", "Cube numbers in order", "1, 8, 27, 64, …"],
            ["Triangular", "Adds 1, then 2, then 3…", "1, 3, 6, 10, …"],
            ["Growing steps", "The gaps themselves grow steadily", "5, 8, 14, 23, …"],
            ["Prime steps", "Steps are prime numbers in order", "2, 5, 10, 17, …"],
            ["Fibonacci", "Each term is the sum of the two before", "1, 1, 2, 3, 5, …"],
            ["Primes", "Prime numbers in order", "2, 3, 5, 7, 11, …"],
            ["Powers", "Powers of the same base", "1, 2, 4, 8, 16, …"],
            ["Multiply and add", "Multiply, then add, then repeat", "3, 7, 15, 31, …"],
            ["Squares, shifted", "Squares plus a fixed number", "2, 5, 10, 17, …"],
            ["Two interleaved", "Two patterns woven together", "1, 10, 2, 20, …"],
            ["Double and drop", "Double, then drop by a fixed amount", "5, 8, 14, 26, …"],
          ]}
        />
        <P>
          Everything below the game covers the rules, the points table,
          honest tips and the questions new players ask most.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play What&rsquo;s Next?</SectionTitle>
        <P>A run lasts as long as you want it to — two minutes or two hundred sequences. Here is the whole flow, and the checklist that solves most rounds:</P>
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
            A right pick turns green and adds 100. A wrong pick turns red,
            the correct number turns green, and the rule is written out —
            so every round teaches you its pattern.
          </li>
          <li>
            <strong className="text-ink">4. Keep going.</strong>{" "}
            The next sequence arrives by itself after a short pause. There is
            no timer and no limit — play ten sequences or a hundred. The
            patterns get trickier as the run goes on.
          </li>
          <li>
            <strong className="text-ink">5. End the run when you like.</strong>{" "}
            Tap End run to see your points, how many sequences you solved,
            your best run and a share card. Play again
            generates fresh sequences.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: one hundred points a sequence, nothing else</SectionTitle>
        <P>
          Scoring is deliberately simple: every correct answer is worth 100
          points, and nothing else pays. There is no time bonus, no combo and
          no penalty for a wrong answer — your score is exactly 100 times the
          number of sequences you solved. That flat rate is the point of the
          game: the only thing being measured is how many patterns you can
          spot, not how fast you spot them.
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
        <SectionTitle id="tips">Seven tips to spot more patterns</SectionTitle>
        <Tips
          items={[
            {
              title: "Check the gaps first",
              body: "Subtract each number from the next one and write the gaps underneath. If the gaps are all the same, it is arithmetic. If the gaps grow by the same amount each time, it is a growing-steps pattern — and the next gap is one step bigger again.",
            },
            {
              title: "If the gaps have gaps, follow them down",
              body: "When the gaps are not constant, subtract again: the gaps of the gaps. A constant second row means the pattern is quadratic — a square rule in disguise — and you can extend the bottom row and add back up. Two rounds of differences settle almost every placement question.",
            },
            {
              title: "Divide before you add",
              body: "If the numbers grow fast — 2, 6, 18, 54 — try dividing each number by the one before it. A steady ratio means multiply each time, and the next number is just one more multiplication away. When the jumps get large quickly, check a ratio before you trust a difference.",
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
