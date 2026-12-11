import type { Metadata } from "next";
import { StatsClient } from "./StatsClient";
import { MyStatsHeader } from "@/components/site/MyStatsChrome";
import { SITE } from "@/lib/site";

const TITLE = "My Stats — Krillion Unblocked";
const DESCRIPTION = "Your personal game stats — streaks, past daily results and personal bests, stored only in your browser. No account, no server.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/my-stats" },
  // This page shows the visitor's own localStorage data, which is
  // different for every visitor — it must not be indexed.
  robots: { index: false },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/my-stats`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function MyStatsPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <MyStatsHeader />

      <StatsClient />
    </div>
  );
}
