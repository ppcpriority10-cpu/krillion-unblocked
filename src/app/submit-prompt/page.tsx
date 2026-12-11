import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { SubmitPromptChrome } from "@/components/site/SubmitPromptChrome";

const TITLE = "Submit a Prompt — Krillion Unblocked";
const DESCRIPTION = "Suggest a prompt for the Krillion Unblocked answer games. Every suggestion is held for moderation — nothing is added to the bank automatically.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/submit-prompt",
});

export default function SubmitPromptPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        Help grow the bank
      </p>
      <h1 className="mt-3 ku-h1">
        Submit a Prompt
      </h1>
      <p className="ku-lede">
        Got a good “Name a…” question the games should ask? Send it in. Every
        suggestion is held for a human review first — prompts are only added
        when they have plenty of real answers, so the bank stays honest.
      </p>
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        A good prompt has many real answers, not one right one. &ldquo;Name a fruit&rdquo;
        works — banana, quince, mango, durian and a hundred more all count.
        &ldquo;Name the capital of France&rdquo; does not, because there is only one
        answer and no rarity to score. The best prompts name a wide category, fit one
        of the nine bank categories, and come with a few example answers and a guess at
        how common each one is.
      </p>
      <SubmitPromptChrome />
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The rarity test
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Before you send a prompt, run it through one test: can you name
          five real answers to it, from the obvious to the obscure? If
          you can, the prompt probably has a real spread — a crowded
          bottom tier and a rare top — and it will score well. If you can
          only name one or two, the prompt has no rarity in it, and no
          game can be built on it.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Prompt</th>
                <th className="py-2 pr-3 font-bold text-foreground">Verdict</th>
                <th className="py-2 font-bold text-foreground">Why</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Name a fruit</td>
                <td className="py-2 pr-3">Good</td>
                <td className="py-2">Hundreds of real answers, from banana to quince — a full spread of tiers.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Name a moon of Saturn</td>
                <td className="py-2 pr-3">Good</td>
                <td className="py-2">Dozens of moons, from Titan down to the small shepherd moons — famous to obscure.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Name the capital of France</td>
                <td className="py-2 pr-3">Too narrow</td>
                <td className="py-2">One answer only. No rarity to score, so no game.</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Name the 44th president</td>
                <td className="py-2 pr-3">Too narrow</td>
                <td className="py-2">One answer only — a quiz question, not a rarity prompt.</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Name something blue</td>
                <td className="py-2 pr-3">Too broad</td>
                <td className="py-2">Almost anything counts, so the answers cannot be tiered fairly.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The sweet spot sits between those two failures: a category wide
          enough to hold a hundred answers, and narrow enough that every
          answer is clearly in or out. “Name a river in Pakistan” passes
          the test — the Indus crowds the bottom, and a smaller river
          climbs. “Name a thing” does not, and neither does “Name the
          longest river in Pakistan”.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How submitting works
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Write the prompt the way the game would ask it — starting with
          “Name a…” — pick the category it fits, and add a few example
          answers with a guess at how common each one is. Your name is
          optional; give one if you want the credit, leave it blank if
          you do not. Then send it. Your suggestion is listed as awaiting
          review, and nothing is added to the bank automatically.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Before you send, check the{" "}
          <a href="/prompt-explorer" className="font-bold text-primary underline underline-offset-2">
            Prompt Explorer
          </a>{" "}
          — all 7,704 prompts in the bank are listed there, questions
          only. If your idea is already in the bank, there is nothing to
          add; if it is not, your suggestion fills a real gap, and that
          is exactly what the review is looking for.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What happens after you submit
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          A person reads every suggestion — there is no automatic
          approval, and no automatic rejection either. The review checks
          four things: does the prompt have many real answers, does it
          fit one of the nine categories, is the wording clear enough
          that every player reads it the same way, and is it already in
          the bank under different words? A prompt that passes all four
          is added, with its answer list built and tiered like the rest
          of the bank.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Building the answer list is the slow part, and it is why review
          takes time. A prompt is not finished when the question is
          written — it is finished when its answers are gathered and
          sorted into tiers, from the Plankton answer everyone gives to
          the One in a Krillion almost nobody does. The{" "}
          <a href="/packs/pakistan" className="font-bold text-primary underline underline-offset-2">
            Pakistan Pack
          </a>{" "}
          shows what the finished work looks like: twenty prompts from
          the main bank and twenty written for the pack, each one with a
          full spread behind it.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What we cannot use
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Some prompts can never work, however good they sound. A
          question with one right answer has no rarity. A question with
          no real answers — “Name a purple mammal” — has nothing to tier.
          A question that needs a picture, a sound or a map to answer
          does not fit a game played in typed words. And a question that
          is personal, offensive or aimed at a living person&apos;s
          private life is out entirely.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Duplicates are the most common rejection, and the easiest to
          avoid: the same prompt in different words is still the same
          prompt. “Name a river in France” and “Name a French river” are
          one prompt, not two. A quick search in the explorer before you
          submit saves the review a step — and gets a genuinely new idea
          into the bank faster.
        </p>
      </section>
      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Submit a Prompt questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">Do I need an account to submit a prompt?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. There are no accounts on this site at all. Write your prompt, pick a category, and send it — your name is optional, and nothing about you is stored or shared. The form asks for a question, a category and a few example answers, and nothing else.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">How long does review take?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              There is no fixed timetable. Suggestions are reviewed in batches by a person, and building a prompt&apos;s full answer list takes longer than reading the question. Your suggestion stays listed as awaiting review until a decision is made, so nothing is ever silently dropped.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Will my name be shown with my prompt?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Only the name you choose to give, and only if you give one. The form&apos;s name field is optional, and a prompt can be submitted with no name at all. No email address is asked for or kept, and no account is created.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I suggest a whole pack theme?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Yes — a theme idea with a few sample prompts is welcome, and it is how packs begin. The Pakistan Pack started exactly that way: one theme, forty prompts, half from the bank and half written for the pack, covering a whole country in one set.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">What if my prompt is already in the bank?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Then it is skipped as a duplicate — the same prompt in different words is still the same prompt. Search the Prompt Explorer first, using a word from your question, to check before you submit and save the review a step.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
