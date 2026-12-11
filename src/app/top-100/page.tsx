import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import data from "@/data/top-100-rarest.json";

const TITLE = "Top 100 Rarest Answers — Krillion Unblocked";
const DESCRIPTION = "The 100 rarest answers in the Krillion bank — 50 One in a Krillion answers and 50 Deep Cuts, one per prompt. A showcase, not the full bank.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/top-100" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/top-100`,
    type: "website",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

interface Entry {
  prompt: string;
  answer: string;
  category: string;
  tierSize: number;
}

interface Group {
  tier: string;
  tierName: string;
  entries: Entry[];
}

const GROUPS = (data as { groups: Group[] }).groups;

export default function Top100Page() {
  return (
    <main className="ku-page-enter mx-auto w-full max-w-3xl px-4 py-8">
      <p className="ku-eyebrow">
        From the Krillion bank
      </p>
      <h1 className="mt-2 ku-h1">
        Top 100 Rarest Answers
      </h1>
      <p className="ku-lede">
        The rarest answers in the whole Krillion bank — 50 from the very
        rarest tier and 50 Deep Cuts, one answer per prompt. These are the
        answers almost nobody thinks of, which is exactly why they score
        the most in Krillion. This is a showcase of 100 answers out of
        more than a million — the full bank is never published.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Want to test your own answer? Try the{" "}
        <Link href="/rarity-checker" className="font-bold text-primary underline underline-offset-2">
          Rarity Checker
        </Link>
        .
      </p>

      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The list at a glance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Group</th>
                <th className="py-2 pr-3 font-bold text-foreground">Answers</th>
                <th className="py-2 pr-3 font-bold text-foreground">Points each</th>
                <th className="py-2 font-bold text-foreground">Rule</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">One in a Krillion</td>
                <td className="py-2 pr-3">50</td>
                <td className="py-2 pr-3">100</td>
                <td className="py-2">The single rarest answer on its prompt.</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Deep Cut</td>
                <td className="py-2 pr-3">50</td>
                <td className="py-2 pr-3">85</td>
                <td className="py-2">The rarest Deep Cut on its prompt, where no One in a Krillion answer was chosen.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          One answer per prompt, a hundred prompts in all. The bank holds
          7,704 prompts, so this list is a window, not a catalogue: it
          shows what the top of the bank looks like, and nothing more.
        </p>
      </section>

      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How the Top 100 is chosen
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The list is picked by a fixed method, not by taste. For each
          prompt we look at its rarest tier first: the rarest tier present
          wins, and where several prompts hold that tier, the smallest
          tier wins — the answer shared with the fewest others. Ties are
          broken by the earliest prompt, then the first answer in the
          tier. No answer is picked twice and no prompt appears twice.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That method is the point of the page. Other rare-answer lists
          are hand-picked highlights from one day&apos;s dive; this one is
          a rule applied to the whole bank, and the rule is printed here
          so anyone can see how an answer earned its place. A list chosen
          by a rule you can check is worth more than a list chosen by
          someone&apos;s favourites.
        </p>
      </section>

      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What makes an answer this rare
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Read down the list and a pattern appears: the rarest answers
          are specific, not famous. For “Name a book by A B Yehoshua” the
          rarest answer is <em>The Only Daughter</em> — a real book, but
          not the one anyone reaches for first. For “Name a famous
          building by Affonso Eduardo Reidy” it is <em>Casa Carmen
          Portinho</em>; for Amanda Levete, <em>Malator,
          Pembrokeshire</em>. The first answer everyone thinks of is
          never here, and that is the whole lesson.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Rarity comes in a few shapes: a smaller example of the thing
          asked for, a local one, an older one, or a precise one where
          most people give a vague one. The famous answer is crowded
          because it is famous; the rare answer is rare because it takes
          one more step of knowledge. Study the pattern, not the list —
          the list belongs to our bank, and memorising it will not help
          you on any other game.
        </p>
      </section>

      {GROUPS.map((group) => (
        <section key={group.tier} className="mt-8">
          <h2 className="flex items-baseline gap-2 text-xl font-bold">
            {group.tierName}
            <span className="text-sm font-semibold text-muted-foreground">
              {group.entries.length} answers
            </span>
          </h2>
          <ol className="mt-3 space-y-2">
            {group.entries.map((entry, i) => (
              <li
                key={`${group.tier}-${i}`}
                className="rounded-2xl border border-border bg-card px-4 py-3"
              >
                <p className="text-sm text-muted-foreground">{entry.prompt}</p>
                <p className="mt-0.5 font-mono text-[15px] font-bold">
                  {entry.answer}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {entry.category}
                  {entry.tierSize > 1
                    ? ` · one of ${entry.tierSize} in this tier`
                    : " · the only answer in this tier"}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How to use this list
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Use it to learn what “rare” looks like, then go and play. Pick
          a prompt, think of the answer everyone gives, and then think one
          step past it — smaller, older, local, precise. Check your
          instinct in the{" "}
          <Link href="/rarity-checker" className="font-bold text-primary underline underline-offset-2">
            Rarity Checker
          </Link>{" "}
          before the daily game, and see whether your one-step-past
          answer climbs a tier. That habit, repeated, is worth more than
          any list.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Two honest limits. First, these are our bank&apos;s rarest
          answers: Krillion Unblocked is an independent site, not
          affiliated with krillion.io, and the official game scores its
          own answers separately. Second, the list is a showcase — the
          full bank of more than a million answers is never published,
          and the hundred answers here are one per prompt, chosen by the
          method above. Browse the questions themselves, without answers,
          in the{" "}
          <Link href="/prompt-explorer" className="font-bold text-primary underline underline-offset-2">
            Prompt Explorer
          </Link>
          .
        </p>
      </section>

      <section className="mt-12 space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Top 100 questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">Are these the official game&apos;s rarest answers?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. These are the rarest answers in our own 7,704-prompt bank. Krillion Unblocked is independent and not affiliated with krillion.io, the official game, which scores its own answers separately. An answer that is rare here may score differently there, on a different bank.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Why is there only one answer per prompt?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Because the list is a showcase of the bank&apos;s extremes, not a dump of its contents. One answer per prompt keeps the list to a hundred entries and stops it becoming a cheat sheet. The full answer list for any prompt is never published anywhere on the site.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can an answer on this list score differently tomorrow?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Not in our games. Tiers in our bank are fixed, so an answer that is One in a Krillion on its prompt stays One in a Krillion. What changes is whether that prompt comes up in your daily game — and whether you think of the answer in twenty-five seconds.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">How do I check my own answer&apos;s tier?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Use the Rarity Checker: pick the prompt, type your answer, and it returns that one answer&apos;s tier and points. It never shows the rest of the board, so checking one answer cannot spoil the prompt — or any prompt after it.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Will the Top 100 change?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              It changes only when the bank changes. New prompts are added through the Submit a Prompt page, and as the bank grows the selection rule is run again, so an answer can enter — or leave — the list. The method stays the same either way.
            </p>
          </div>
        </div>
      </section>

      <p className="mt-10 text-center">
        <Link
          href="/krillion-unblocked"
          className="ku-btn ku-btn-primary ku-btn-md"
        >
          Play today&apos;s dive →
        </Link>
      </p>
    </main>
  );
}
