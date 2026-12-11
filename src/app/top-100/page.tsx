import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import data from "@/data/top-100-rarest.json";

const TITLE = "Top 100 Rarest Answers — Krillion Unblocked";
const DESCRIPTION =
  "The 100 rarest answers in the Krillion bank — 50 One in a Krillion answers and 50 Deep Cuts, one per prompt. A showcase, not the full bank.";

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
        The rarest answers in the whole bank — 50 from the very rarest
        tier and 50 Deep Cuts, one answer per prompt. These are the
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
