import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { SubmitPromptChrome } from "@/components/site/SubmitPromptChrome";

const TITLE = "Submit a Prompt — Krillion Unblocked";
const DESCRIPTION =
  "Suggest a prompt for the Krillion Unblocked answer games. Every suggestion is held for moderation — nothing is added to the bank automatically.";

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
      <SubmitPromptChrome />
    </div>
  );
}
