import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { faqJsonLd } from "@/lib/schema";
import { Faq } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { RarityChecker } from "./RarityChecker";

const TITLE = "Krillion Answer Checker — Check Any Answer's Rarity";
const DESCRIPTION = "Check any Krillion answer's rarity tier free: pick a prompt, type your answer, and see its tier — Plankton to One in a Krillion.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/rarity-checker" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/rarity-checker`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  },
};

const FAQS = [
  {
    q: "Is this the Krillion answer checker?",
    a: "Yes — this is the answer checker players look for: pick any prompt from the Krillion bank, type your answer, and see the tier it would score. It works for the daily dive, the unlimited game and the themed packs, because all three draw on the same 7,704-prompt bank.",
  },
  {
    q: "Why did my answer come back Plankton?",
    a: "Plankton is the bottom tier, worth 10 points: the answer almost everyone gives first. It is correct, just crowded. To climb, get more specific — swap the obvious pick for a less famous example in the same category, and check the tier again before you commit to it in the daily game.",
  },
  {
    q: "Does the checker spoil tomorrow's answers?",
    a: "No. It reveals only the tier of the answer you typed — never the rest of the board, and never the answers to a prompt you have not played. The full answer lists are never published anywhere on the site, so checking one answer cannot spoil a future daily.",
  },
  {
    q: "What does it mean if my answer is not found?",
    a: "A miss means the answer is not in our bank for that prompt — not that the idea is wrong. First try the closest spelling: capitals, accents and a leading “the” are ignored, but a different word is a different answer. If it still misses, the bank simply does not hold it yet.",
  },
  {
    q: "Can I check an answer before I play the daily?",
    a: "You can, but you would be checking against prompts you have not seen yet, which spoils the surprise. The checker is built for after you play: confirm a tier, settle an argument with yourself, and carry the lesson into tomorrow instead of the answer.",
  },
  {
    q: "Does this checker use the official game's answers?",
    a: "No. Krillion Unblocked is an independent site, not affiliated with krillion.io, the official game. This checker runs on our own 7,704-prompt bank, so a tier here is our bank's tier — a different bank, with different answers and different tiers. The official game scores its own answers separately.",
  },
];

export default function RarityCheckerPage() {
  return (
    <main className="ku-page-enter mx-auto w-full max-w-3xl px-4 py-8">
      <JsonLd data={faqJsonLd(FAQS)} />
      <p className="ku-eyebrow">
        Tool
      </p>
      <h1 className="mt-2 ku-h1">
        Rarity Checker
      </h1>
      <p className="ku-lede">
        The Krillion answer checker for Krillion Unblocked: pick any of the
        7,704 prompts in our bank, type the answer you gave, and see the
        rarity tier it would score — Plankton to One in a Krillion — with
        its points. It checks one answer at a time and never shows the rest
        of the board, so nothing else gets spoiled. Free, no login, no
        download.
      </p>
      <div className="mt-6">
        <RarityChecker />
      </div>
      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How the answer checker works
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The checker does one job, in three steps. First, pick a prompt:
          today&apos;s seven Krillion prompts sit below the tool as quick
          chips, and any other prompt in the bank is one search away. Then
          type your answer — spelling is forgiving in the same small ways
          the game is, so capitals and punctuation do not matter. Then read
          the tier: its name and its points, and nothing else.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That last part is the whole design. Other checkers hand you the
          full answer sheet for the prompt, which turns a game into a
          lookup table. Ours loads only the tier of the answer you typed,
          so checking one answer can never spoil the other six prompts of
          the day — or any day after it.
        </p>
      </section>
      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What each tier is worth
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Every accepted answer lands in one of six tiers. The tier your
          answer lands in is its exact value in the game — the same table
          the checker grades against, and the same table the daily dive
          uses.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Tier</th>
                <th className="py-2 pr-3 font-bold text-foreground">Points</th>
                <th className="py-2 pr-3 font-bold text-foreground">Depth</th>
                <th className="py-2 font-bold text-foreground">What it means</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Plankton</td>
                <td className="py-2 pr-3">10</td>
                <td className="py-2 pr-3">100 m</td>
                <td className="py-2">The answer almost everyone gives first. Correct, just crowded.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Too Clever</td>
                <td className="py-2 pr-3">15</td>
                <td className="py-2 pr-3">150 m</td>
                <td className="py-2">The “obscure” pick that turns out not to be obscure at all.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Schooler</td>
                <td className="py-2 pr-3">30</td>
                <td className="py-2 pr-3">300 m</td>
                <td className="py-2">A solid answer plenty of players land on.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Rare</td>
                <td className="py-2 pr-3">60</td>
                <td className="py-2 pr-3">600 m</td>
                <td className="py-2">Known to many, said first by few.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Deep Cut</td>
                <td className="py-2 pr-3">85</td>
                <td className="py-2 pr-3">850 m</td>
                <td className="py-2">A genuinely deep answer most players never reach.</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">One in a Krillion</td>
                <td className="py-2 pr-3">100</td>
                <td className="py-2 pr-3">1,000 m</td>
                <td className="py-2">The rarest answer on the prompt.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Every point sinks you ten metres. A perfect dive — seven
          100-point answers — is 700 points and 7,000 metres. The{" "}
          <Link href="/top-100" className="font-bold text-primary underline underline-offset-2">
            Top 100 Rarest Answers
          </Link>{" "}
          shows what the very top of this table looks like in practice:
          fifty One in a Krillion answers and fifty Deep Cuts, one per
          prompt.
        </p>
      </section>
      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          When to check an answer
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The best time is after the daily dive. You typed something, the
          game scored it, and you want to know whether a different answer
          would have done better. Check it here and remember the lesson,
          not the answer — the lesson is what carries over to tomorrow,
          when the prompts are new and the same instinct will be tested
          again.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The second-best time is before an unlimited run.{" "}
          <Link href="/unlimited" className="font-bold text-primary underline underline-offset-2">
            Unlimited
          </Link>{" "}
          is where you practise, and the checker is the practice partner:
          test a hunch, see its tier, and learn which of your instincts
          are crowded and which are genuinely rare. A hunch that keeps
          landing in Plankton is telling you something about how you think,
          and that is worth more than the points.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The third time is when the game rejects an answer. A miss in the
          checker usually means a spelling difference, not a bad answer —
          try the closest spelling first. If it still misses, the bank does
          not hold that answer yet, and you can say so on the{" "}
          <Link href="/submit-prompt" className="font-bold text-primary underline underline-offset-2">
            Submit a Prompt
          </Link>{" "}
          page when you suggest a prompt of your own.
        </p>
      </section>
      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What the checker never shows
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          It never shows the full answer list for a prompt, the other tiers
          on that prompt, or how many answers sit in each tier. That is
          not a missing feature — it is the rule that keeps the game a
          game. The moment a full sheet is public, the daily dive stops
          being a test of what you know and becomes a test of what you
          looked up.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          So the checker answers exactly one question — what tier did this
          answer get — and stops there. If you want to browse what the
          games can ask, the{" "}
          <Link href="/prompt-explorer" className="font-bold text-primary underline underline-offset-2">
            Prompt Explorer
          </Link>{" "}
          lists every prompt in the bank, questions only, for the same
          reason: you can study the shape of the game without ever seeing
          an answer you have not earned.
        </p>
      </section>
      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Rarity Checker questions
        </h2>
        {FAQS.map((f) => (
          <Faq key={f.q} q={f.q}>
            <p>{f.a}</p>
          </Faq>
        ))}
      </section>
      <p className="mt-10 text-center">
        <Link
          href="/top-100"
          className="ku-btn ku-btn-secondary ku-btn-md"
        >
          See the Top 100 Rarest Answers →
        </Link>
      </p>
    </main>
  );
}
