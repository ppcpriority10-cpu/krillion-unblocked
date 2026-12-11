import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import pack from "@/data/pakistan-pack.json";
import bankIndex from "@/data/prompts-bank.json";
import {
  PackBackLink,
  PackCount,
  PackCtas,
  PackQuestionsHeading,
} from "@/components/site/PacksChrome";

const TITLE = "Pakistan Pack — 40 Prompts About Pakistan";
const DESCRIPTION = "Forty prompts about Pakistan — cities and rivers, cricket and hockey greats, food, films, music, poets and festivals. Play the pack free.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/packs/pakistan",
});

/** Category display order + labels (bank categories are lowercase). */
const CATEGORY_ORDER = [
  "geography",
  "sports",
  "food",
  "movies",
  "music",
  "history",
  "science",
  "general",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  geography: "Geography",
  sports: "Sports",
  food: "Food",
  movies: "Movies",
  music: "Music",
  history: "History",
  science: "Science",
  general: "General",
};

type Question = { text: string; category: string };

export default function PakistanPackPage() {
  // Curated prompts are ids into the main bank — resolve their question
  // text + category from the shipped index. New prompts carry their own.
  // QUESTIONS ONLY are rendered here — never answers, tiers or counts.
  const byId = new Map(bankIndex.map((p) => [p.id, p]));
  const questions: Question[] = [
    ...pack.curated.map((c) => {
      const entry = byId.get(c.id);
      return {
        text: entry?.text ?? c.id,
        category: entry?.category ?? "general",
      };
    }),
    ...pack.prompts.map((p) => ({ text: p.text, category: p.category })),
  ];

  const grouped = new Map<string, Question[]>();
  for (const q of questions) {
    const list = grouped.get(q.category) ?? [];
    list.push(q);
    grouped.set(q.category, list);
  }
  const categories = CATEGORY_ORDER.filter((c) => grouped.has(c));

  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <PackBackLink />

      <header className="max-w-3xl">
        <p className="ku-eyebrow">
          Prompt Packs
        </p>
        <h1 className="mt-3 ku-h1">
          {pack.name}
        </h1>
        <p className="ku-lede">
          {pack.description}
        </p>
        <p className="mt-4 text-sm font-bold text-foreground">
          <PackCount n={pack.counts.total} /> — {pack.counts.curated} from
          the main answer bank, {pack.counts.new} written for this pack.
        </p>
        <PackCtas />
      </header>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          The pack at a glance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-bold text-foreground">Category</th>
                <th className="py-2 pr-3 font-bold text-foreground">Prompts</th>
                <th className="py-2 font-bold text-foreground">What it covers</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Sports</td>
                <td className="py-2 pr-3">17</td>
                <td className="py-2">Cricketers, hockey and squash greats, stadiums, formats</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Geography</td>
                <td className="py-2 pr-3">8</td>
                <td className="py-2">Cities, rivers, mountains, places to visit, languages</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Food</td>
                <td className="py-2 pr-3">5</td>
                <td className="py-2">Dishes, street food, desserts</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Movies</td>
                <td className="py-2 pr-3">3</td>
                <td className="py-2">Films, TV dramas, actors</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">History</td>
                <td className="py-2 pr-3">2</td>
                <td className="py-2">Poets and the past</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">Music</td>
                <td className="py-2 pr-3">2</td>
                <td className="py-2">Singers and composers</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-3 font-bold text-foreground">General</td>
                <td className="py-2 pr-3">2</td>
                <td className="py-2">Festivals, authors</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-bold text-foreground">Science</td>
                <td className="py-2 pr-3">1</td>
                <td className="py-2">A famous scientist</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Sports carries the pack — seventeen of the forty prompts — and
          that is no accident. Cricket is the subject Pakistanis argue
          about most, which makes it the subject with the widest spread
          of answers: everyone knows the same few names first, and the
          players only a real fan remembers sit higher up the tiers.
          Geography is next, with cities, rivers and mountains, and
          places to visit in Lahore, Karachi and Islamabad.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          What is in the Pakistan Pack
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The pack starts where most Pakistan quizzes start — cities,
          rivers and mountains — and then goes where most of them stop.
          There are prompts for cricketers, hockey players and squash
          greats, for cricket grounds and formats, for street food and
          desserts, for films and TV dramas, for poets, festivals,
          scientists and authors. A place to visit in Lahore is a
          different question from a place to visit in Karachi, and both
          are different from a place to visit in Pakistan — the pack
          asks all three, because the answers change each time.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Twenty of the prompts come from the main answer bank, chosen
          because they already belonged to this theme. Twenty were
          written for the pack, to fill the gaps the bank left — the
          squash greats, the TV dramas, the places to visit in each big
          city. Together they make a pack that works as a whole: a tour
          of the country in forty questions, from the Indus to the
          dinner table.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          How the pack plays
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The same forty prompts play across all three daily answer
          games, and each game scores them differently. In Krillion the
          rare answer wins, so the cricketer only a real fan remembers
          outscores the one on every poster. In Noillirk the crowd&apos;s
          answer wins, so the same prompt rewards the name everyone
          gives first. In Krillion City the same climb runs upward
          instead of down. One pack, three games, three kinds of
          thinking — and the{" "}
          <a href="/rarity-checker" className="font-bold text-primary underline underline-offset-2">
            Rarity Checker
          </a>{" "}
          will tell you, answer by answer, where your pick landed.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          That is also why the pack is good practice for the daily game.
          The prompts here are drawn from the same bank the daily dive
          uses, so the instincts you build on Pakistani cricketers and
          cities carry straight into tomorrow&apos;s mixed dive. Play
          the pack in{" "}
          <a href="/unlimited" className="font-bold text-primary underline underline-offset-2">
            unlimited
          </a>{" "}
          to drill it without waiting for the daily reset.
        </p>
      </section>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Why these prompts score the way they do
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          Rarity is not about difficulty — it is about how many people
          give the same answer. The famous names crowd the bottom tiers
          because they are the first names anyone thinks of; the
          less-cited player, the smaller city, the older film climb
          higher because fewer people reach them. A prompt like “Name a
          Pakistani cricketer” has a deep spread for exactly that reason:
          a country that loves one sport produces a long list of names,
          from the ones on every billboard to the ones only a scorecard
          reader knows.
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          The same rule runs through the whole pack. The big cities sit
          low, the smaller places sit high. The famous dish sits low,
          the street food only a local knows sits high. If you want to
          score well on these prompts, think one step past the first
          answer — and if you want to see where that step lands, check it
          before the daily game.
        </p>
      </section>

      <div className="mt-12 max-w-3xl">
        <PackQuestionsHeading />
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Only the questions are listed here — the answers stay in the game.
        </p>

        {categories.map((category) => (
          <section key={category} className="mt-8">
            <h3 className="font-serif text-xl font-bold tracking-tight text-foreground">
              {CATEGORY_LABELS[category] ?? category}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {grouped.get(category)!.map((q) => (
                <li
                  key={q.text}
                  className="rounded-lg border border-border bg-card px-4 py-3 text-[15px] leading-relaxed text-foreground"
                >
                  {q.text}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-12 max-w-3xl space-y-5">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground">
          Pakistan Pack questions
        </h2>
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-foreground">How many prompts are in the Pakistan Pack?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Forty. Twenty come from the main answer bank and twenty were written for the pack. Sports carries the most with seventeen prompts, then geography with eight, food with five, movies with three, history and music with two each, and general and science with one prompt each.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Are the pack&apos;s answers published on this page?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. This page lists the questions only — the answers stay in the game, like everywhere else on the site. You can check one answer&apos;s tier in the Rarity Checker, but the full answer lists are never published anywhere for any prompt.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I play the Pakistan Pack every day?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              The pack&apos;s prompts live in the same bank the daily games draw from, so you will meet them in Krillion, Noillirk and Krillion City — and you can drill all forty in the unlimited game whenever you like, with no daily limit.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Is this an official Krillion pack?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              No. This is an original pack made for Krillion Unblocked, an independent site not affiliated with krillion.io. The official game sells its own themed packs for $5 each; this pack is free, and it exists only here, on this site.
            </p>
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Can I suggest a prompt for the Pakistan Pack?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              Yes — the Submit a Prompt page is where it goes. A good suggestion names a wide category with many real answers, like a city, a dish or a player, and comes with a few example answers and a guess at how common each one is.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
