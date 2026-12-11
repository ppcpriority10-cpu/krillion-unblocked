"use client";

import Link from "next/link";

/**
 * Packs pages chrome (Pakistan Pack — first bank-growth batch, extras §26).
 *
 * `packs/page.tsx` and `packs/pakistan/page.tsx` stay server components;
 * headings, link labels and CTA labels live here. Pack names,
 * descriptions and prompt questions are content and stay English —
 * they are rendered by the server pages.
 */

/** Hub eyebrow + h1 + intro. */
export function PacksHeader() {
  return (
    <header className="max-w-3xl">
      <p className="ku-eyebrow">{"Prompt Packs"}</p>
      <h1 className="mt-3 ku-h1">{"Prompt Packs"}</h1>
      <p className="ku-lede">
        {"Themed prompt collections for the daily answer games. One pack so far — more to come."}
      </p>
    </header>
  );
}

/** "More packs are on the way." note under the hub list. */
export function PacksMoreComing() {
  return (
    <p className="ku-card max-w-3xl p-5 text-[15px] leading-relaxed text-muted-foreground">
      {"More packs are on the way."}
    </p>
  );
}

/** "{n} prompts" count line. */
export function PackCount({ n }: { n: number }) {
  return <>{"{n} prompts".replace("{n}", String(n))}</>;
}

/** Card link into a pack's detail page. */
export function PackViewLink({ href }: { href: string }) {
  return (
    <Link
      className="ku-btn ku-btn-primary ku-btn-md mt-4"
      href={href}
    >
      {"View the pack"} →
    </Link>
  );
}

/** Back link to the hub, shown on a pack detail page. */
export function PackBackLink() {
  return (
    <p className="mb-6">
      <Link
        className="text-sm font-bold text-steel hover:underline"
        href="/packs"
      >
        ← {"All packs"}
      </Link>
    </p>
  );
}

/** "The prompts" heading above the question list. */
export function PackQuestionsHeading() {
  return (
    <h2 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
      {"The prompts"}
    </h2>
  );
}

/** CTA row on a pack detail page: unlimited + today's daily game. */
export function PackCtas() {
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      <Link
        className="ku-btn ku-btn-primary ku-btn-md"
        href="/unlimited"
      >
        {"Play unlimited"}
      </Link>
      <Link
        className="ku-btn ku-btn-secondary ku-btn-md"
        href="/krillion-unblocked"
      >
        {"Play today's daily game"}
      </Link>
    </div>
  );
}
