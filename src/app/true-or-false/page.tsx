import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyTrueOrFalseGame as TrueOrFalseGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "True or False — Daily True/False Quiz";
const DESCRIPTION = "Play True or False free: five original statements a day — capitals, science, animals, history. Tap TRUE or FALSE, 100 points each.";

const GAME = getGame("true-or-false")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/true-or-false",
  ogImage: "/og/true-or-false.jpg",
});

const FAQS = [
  {
    q: "How does scoring work in True or False?",
    a: "Every correct answer scores exactly 100 points and every wrong answer scores 0 — no streak bonus, no timer, no partial credit. A perfect round of five is 500 points, and every statement is worth the same, so there is no reason to rush or to save your best thinking for later.",
  },
  {
    q: "Why do I see an explanation after every statement?",
    a: "Because the learning is the game. Each reveal gives a one-line explanation of the true fact, so by statement five you genuinely know five new things — whether you were right or wrong.",
  },
  {
    q: "Are the same statements asked every day?",
    a: "No — five statements are served by the date from a bank of 1,825 original statements (365 days × 5), so every player on the same calendar day gets the same five, no statement repeats within the year, and next year's same date brings a different five.",
  },
  {
    q: "What is Practice mode?",
    a: "The endless version of the game: fresh rounds of five random statements from a separate practice pool, as many as you like. Practice never touches your daily result or your daily streak — only finishing the daily five counts toward the streak.",
  },
  {
    q: "Can I play the daily more than once?",
    a: "No — one attempt per day. Once you finish the five, the game shows your score, your share grid and a countdown to midnight. If you want more, Practice mode is right there.",
  },
  {
    q: "What kinds of statements are in the quiz?",
    a: "General knowledge you can check: capitals, languages and currencies, animals and nature, science, space, history, the human body, sport, music and art, maths, language and everyday life. Every statement is one short sentence, clearly true or clearly false — no trick wording, no invented statistics.",
  },
];

export default function TrueOrFalsePage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "True or False",
          slug: "true-or-false",
          description:
            "A daily true/false quiz: five original statements, tap TRUE or FALSE, 100 points per correct answer, with a one-line explanation after every statement.",
          genre: "Trivia / Quiz",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <TrueOrFalseGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-block rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily quiz game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            True or False
          </h1>
          <P>
            True or False is a daily true/false quiz: five original statements a
            day, one tap for TRUE or FALSE,{" "}
            <strong>100 points for every correct answer</strong>, a perfect round
            is 500. Every reveal carries a one-line explanation, so a wrong answer
            still teaches you the fact. Same five statements for everyone today;
            endless Practice rounds when the daily is done.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">The whole game is one decision</SectionTitle>
        <P>
          There is no typing, no timer and no second chance — just a statement and
          your judgement. The statements cover the whole of general knowledge:
          capitals and countries, animals and nature, science and space, history,
          the human body, sport, music and everyday life. Each one is written to be
          clearly true or clearly false, and each reveal tells you the fact behind
          it, so a wrong answer still leaves you smarter. The same five statements
          go to everyone each day, and the daily resets at local midnight, like the
          flagship{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
            Krillion Unblocked
          </Link>{" "}
          daily.
        </P>

        <SectionTitle id="how-to-play">How to play</SectionTitle>
        <ol className="mt-4 max-w-3xl list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-steel">
          <li>
            <strong className="text-foreground">Read the statement.</strong> Five are
            drawn daily from a bank of 1,825 — one short sentence each, and every one
            of them is either clearly true or clearly false.
          </li>
          <li>
            <strong className="text-foreground">Tap TRUE or FALSE.</strong> Big
            buttons, one tap, no typing. There is no timer, so think first.
          </li>
          <li>
            <strong className="text-foreground">Read the explanation.</strong> The
            reveal tells you whether you were right and the one-line fact behind it.
          </li>
          <li>
            <strong className="text-foreground">Finish five, get your report.</strong>{" "}
            Your total out of 500, your ✅/❌ grid and a spoiler-free share box.
          </li>
          <li>
            <strong className="text-foreground">Keep going in Practice.</strong> After
            the daily five — or any time — Practice deals endless fresh rounds of five.
            It never touches your daily result or streak.
          </li>
        </ol>

        <SectionTitle id="scoring">Scoring: flat, fair, 500 at the top</SectionTitle>
        <CopyTable
          headers={["Result", "Points", "What it means"]}
          rows={[
            ["✅ Correct", "100", "You judged the statement right."],
            ["❌ Wrong", "0", "The statement went the other way — read the explanation."],
            ["Perfect round (5/5)", "500", "Every statement right. The top score."],
            ["3 of 5 correct", "300", "A solid round — most of the facts landed."],
          ]}
        />
        <P>
          The scoring is deliberately flat: no streak bonus, no speed bonus, no
          partial credit. A statement about the capital of Japan is worth exactly
          the same as a statement about the Moon landing, so the only skill that
          matters is knowing — or honestly guessing — what is true. Most rival
          true-or-false games add a countdown or a speed bonus; here the clock
          never appears, and the score is a pure record of judgement.
        </P>

        <SectionTitle id="tips">Three habits of good true-or-false players</SectionTitle>
        <Tips
          items={[
            {
              title: "Watch for always, never and every",
              body: "False statements are written to sound plausible — a wrong capital, a swapped planet, a number one off. But a statement that claims something universal is usually the false one: the world is full of exceptions, and the word 'always' is the tell. If a statement feels a little too neat, slow down.",
            },
            {
              title: "Read the explanation, not just the tick",
              body: "The point is the fact, not the point. The one-line explanation after each statement is the part you will still remember tomorrow — the score is gone by midnight.",
            },
            {
              title: "Guess rather than skip",
              body: "There is no penalty for a wrong answer beyond the 100 points you would have scored anyway, and a 50/50 guess is right half the time. Commit, then learn from the reveal.",
            },
          ]}
        />

        <SectionTitle id="faq">True or False FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <P>
          Prefer estimating numbers instead of judging statements?{" "}
          <Link className="font-semibold text-steel hover:underline" href="/whats-your-guess">
            What&apos;s Your Guess?
          </Link>{" "}
          asks you to guess the figure, five questions a day.
        </P>

        <MoreGames exclude={["true-or-false"]} />
      </div>
      </div>
    </>
  );
}
