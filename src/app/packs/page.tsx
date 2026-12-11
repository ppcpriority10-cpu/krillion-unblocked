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
    </div>
  );
}
