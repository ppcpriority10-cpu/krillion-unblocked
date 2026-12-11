import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import pack from "@/data/pakistan-pack.json";
import { PackCount, PackViewLink, PacksHeader, PacksMoreComing } from "@/components/site/PacksChrome";

const TITLE = "Krillion Prompt Packs — Themed Daily Games";
const DESCRIPTION = "Themed prompt collections for the daily answer games — starting with the Pakistan Pack: forty prompts about Pakistan. More packs to come.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/packs",
});

export default function PacksPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <PacksHeader />

      <div className="mt-10 max-w-3xl space-y-6">
        <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
            {pack.name}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
            {pack.description}
          </p>
          <p className="mt-4 text-sm font-bold text-foreground">
            <PackCount n={pack.counts.total} />
          </p>
          <PackViewLink href="/packs/pakistan" />
        </article>

        <PacksMoreComing />
      </div>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Packs at a glance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Pack</th>
                <th className="py-2 pr-3 font-bold text-foreground">Prompts</th>
                <th className="py-2 pr-3 font-bold text-foreground">Theme</th>
                <th className="py-2 font-bold text-foreground">Status</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Pakistan Pack</td>
                <td className="py-2 pr-3">40</td>
                <td className="py-2">Cities and rivers, cricket and hockey greats, food, films, music, poets and festivals</td>
                <td className="py-2">Live — free</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">More packs</td>
                <td className="py-2 pr-3">40 each</td>
                <td className="py-2">One theme per pack, same shape as the Pakistan Pack</td>
                <td className="py-2">Coming soon</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What is a prompt pack?
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          A pack is forty prompts on one theme, played across all three
          daily answer games — Krillion, Noillirk and Krillion City. The
          daily dive mixes every category; a pack stays on one subject
          for its whole run, so you go deep on something you know or
          train something you do not. The same forty prompts test three
          different skills: your rare-answer instincts in Krillion, your
          crowd-reading in Noillirk, and your climb in Krillion City.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That three-game twist is what makes a pack more than a quiz
          list. One prompt — “Name a Pakistani cricketer” — has a rare
          answer that wins in Krillion and a crowd answer that wins in
          Noillirk, and the same question plays differently in each. A
          pack is the only place on the site where you meet the same
          question three ways, and the comparison teaches you more about
          rarity than any single game can.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Packs are for training, not just playing
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          A pack is the practice tool for a weak category. If geography
          prompts keep costing you points in the daily game, a geography
          pack is forty chances to learn where your instincts go wrong —
          and the{" "}
          <a href="/rarity-checker" className="font-bold text-primary underline underline-offset-2">
            Rarity Checker
          </a>{" "}
          will tell you, answer by answer, which of your picks were
          crowded and which were genuinely rare. The daily game tests you
          once a day; a pack lets you drill the same muscle until it
          holds.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The Pakistan Pack opens the series because it proves the shape
          works on a real theme: twenty prompts drawn from the main bank
          and twenty written for the pack, covering cities, rivers,
          cricket and hockey greats, food, films, music, poets and
          festivals. Every pack after it follows the same shape — forty
          prompts, one theme, free, with no account and nothing to
          install.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Our packs are free — and independent
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The official game at krillion.io sells its themed packs — Words
          &amp; Language, At the Movies, Sports and Geography — for $5
          each, with thirty stages apiece. Our packs are different in
          every way that matters: they are free, they are original, and
          they are ours. Krillion Unblocked is an independent site, not
          affiliated with krillion.io, and no pack here costs anything or
          asks you to sign in.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          If you have a theme in mind for the next pack, the{" "}
          <a href="/submit-prompt" className="font-bold text-primary underline underline-offset-2">
            Submit a Prompt
          </a>{" "}
          page is where it goes — a theme idea with a few sample prompts
          is how packs begin. And if you want to see what the whole bank
          can ask, the{" "}
          <a href="/prompt-explorer" className="font-bold text-primary underline underline-offset-2">
            Prompt Explorer
          </a>{" "}
          lists all 7,704 prompts by category, questions only.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Prompt Packs questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">How many prompts are in a pack?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Forty. The Pakistan Pack holds forty prompts — twenty drawn from the main answer bank and twenty written for the pack. Every future pack follows the same shape: forty prompts on one theme, playable across the daily answer games on this site.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Do packs cost anything?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. Every pack on this site is free, with no account and nothing to install. The official game sells its themed packs for $5 each; ours are original packs, built for this site, and free — that is the whole difference.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I play a pack in Noillirk and Krillion City too?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Yes. A pack&apos;s prompts feed all three daily answer games, so the same forty questions play three ways: rare answer wins in Krillion, crowd answer wins in Noillirk, and the same climb runs upward in Krillion City — one pack, three games.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Will there be more packs?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Yes. Each new pack follows the same shape — forty prompts on one theme, playable across the daily answer games, free. Themes are chosen from what players ask for, so a suggestion on the Submit a Prompt page genuinely shapes what comes next.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Are the pack answers published anywhere?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. A pack page lists its questions only — the answers stay in the game, like everywhere else on this site. You can check a single answer&apos;s tier in the Rarity Checker, but the full answer lists are never published.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
