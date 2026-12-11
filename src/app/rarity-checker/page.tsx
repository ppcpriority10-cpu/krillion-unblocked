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
        Wondering how rare your answer is? Pick a prompt, type the answer,
        and see its tier — from Plankton (everyone says it) to One in a
        Krillion (almost nobody does). The checker only ever reveals the
        tier of the answer you typed; the rest of the board stays hidden.
      </p>
      <div className="mt-6">
        <RarityChecker />
      </div>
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
