import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { SEARCH_INDEX_META } from "@/data/search-index";
import { PromptExplorerChrome } from "@/components/site/PromptExplorerChrome";

const TITLE = "Prompt Explorer — Krillion Unblocked";
const DESCRIPTION =
  "Browse every prompt in the Krillion Unblocked answer bank by category — the questions only, never the answers. 7,704 prompts across nine categories.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/prompt-explorer",
});

export default function PromptExplorerPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        Browse the bank
      </p>
      <h1 className="mt-3 ku-h1">
        Prompt Explorer
      </h1>
      <p className="ku-lede">
        Every question the daily games can ask — {SEARCH_INDEX_META.promptCount.toLocaleString()}{" "}
        prompts across nine categories. This page shows the prompts only: the
        answer lists are never published anywhere, so browsing here cannot
        spoil tomorrow&apos;s game.
      </p>
      <PromptExplorerChrome />
    </div>
  );
}
