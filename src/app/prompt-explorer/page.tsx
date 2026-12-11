import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { SEARCH_INDEX_META } from "@/data/search-index";
import { PromptExplorerChrome } from "@/components/site/PromptExplorerChrome";

const TITLE = "Prompt Explorer — Browse All 7,704 Krillion Prompts";
const DESCRIPTION = "Browse every prompt in the Krillion Unblocked answer bank by category — the questions only, never the answers. 7,704 prompts across nine categories.";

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
      <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        The nine categories are general knowledge (1,904 prompts), geography (1,536),
        history (1,277), animals (587), music (575), movies (508), science (445), sports
        (442) and food (430). Pick a category to browse its questions — the same prompts
        feed the Krillion dive, the Noillirk climb and the Krillion City skyline.
      </p>
      <PromptExplorerChrome />
    </div>
  );
}
