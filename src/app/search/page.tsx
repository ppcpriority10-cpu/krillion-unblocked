import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { RESULTS_PER_GROUP, searchSite } from "@/lib/search";
import { SearchForm, SearchHeader, SearchResults } from "@/components/site/SearchPageChrome";

const TITLE = "Search — Krillion Unblocked";
const DESCRIPTION = "Search Krillion Unblocked: find a game, a story, a Guess question or a daily prompt — prompt text only, answers are never shown.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/search" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/search`,
    type: "website",
  },
  // Search results pages must not be indexed.
  robots: { index: false, follow: true },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const q = (rawQ ?? "").trim();
  const results = searchSite(q, RESULTS_PER_GROUP);

  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <SearchHeader />
      <SearchForm q={q} />
      <SearchResults q={q} results={results} />
    </div>
  );
}
