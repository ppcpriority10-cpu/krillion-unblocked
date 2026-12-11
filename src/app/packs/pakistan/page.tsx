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

const TITLE = "Pakistan Pack — Krillion Unblocked";
const DESCRIPTION =
  "Forty prompts about Pakistan — its cities and rivers, cricket and hockey greats, food, films, music, poets and festivals. Twenty from the main answer bank, twenty written for this pack.";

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
    </div>
  );
}
