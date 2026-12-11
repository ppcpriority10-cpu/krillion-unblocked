import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { RarityChecker } from "./RarityChecker";

const TITLE = "Rarity Checker — Krillion Unblocked";
const DESCRIPTION =
  "Type an answer and see its rarity tier. Pick one of today's prompts or search the bank — the checker shows only your answer's tier, never the full board.";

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
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RarityCheckerPage() {
  return (
    <main className="ku-page-enter mx-auto w-full max-w-3xl px-4 py-8">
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
