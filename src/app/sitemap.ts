import type { MetadataRoute } from "next";
import { STORIES } from "@/data/stories";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  // Fixed lastmod for static routes: 2026-11-23 is the HEAD commit date, i.e.
  // the date these pages last changed. Never a fresh "today" date here — a
  // fabricated "updated today" date on every request trains crawlers to distrust lastmod.
  const lastModified = "2026-11-23";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE.url}/`, lastModified, changeFrequency: "daily", priority: 1 },
    { url: `${SITE.url}/krillion-unblocked`, lastModified, changeFrequency: "daily", priority: 0.95 },
    { url: `${SITE.url}/unlimited`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/noillirk`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/krillion-city`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/word-hunt`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/whats-your-guess`, lastModified, changeFrequency: "daily", priority: 0.85 },
    { url: `${SITE.url}/colour-memory`, lastModified, changeFrequency: "daily", priority: 0.85 },
    { url: `${SITE.url}/sequence`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    // Added 2026-12-10 (Wave 3 wiring) — Wave 2 small + Wave 3 medium ports.
    // Fixed date: the day these routes landed. Same scheme as above.
    { url: `${SITE.url}/color-logo`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/tipping-point`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/group-up`, lastModified: "2026-12-10", changeFrequency: "daily", priority: 0.85 },
    { url: `${SITE.url}/true-or-false`, lastModified: "2026-12-10", changeFrequency: "daily", priority: 0.85 },
    { url: `${SITE.url}/coin-maze`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/air-hockey`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/traffic-jam`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/tile-fit`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    // Added 2026-12-10 (Wave 4 wiring) — routes landed in Wave 3.
    { url: `${SITE.url}/songless`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/size-it-up`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    // Added 2026-12-10 (Wave 4 wiring) — route landed concurrently (Otto worker).
    { url: `${SITE.url}/otto`, lastModified: "2026-12-10", changeFrequency: "daily", priority: 0.85 },
    // Added 2026-12-10 (fix-everything round) — /noillirk-unlimited route ported,
    // Riddle (19th game) + /packs hub + /packs/pakistan built. Fixed date, same scheme.
    { url: `${SITE.url}/noillirk-unlimited`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/riddle`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.8 },
    // Added 2026-12-11 (functions round) — What's Next? (20th game).
    { url: `${SITE.url}/whats-next`, lastModified: "2026-12-11", changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/packs`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/packs/pakistan`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    // Added 2026-12-10 (completion round) — Phase 2 tool pages + Phase 3
    // site-wide pages. Fixed date, same scheme.
    { url: `${SITE.url}/rarity-checker`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/top-100`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/print-today`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE.url}/prompt-explorer`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/submit-prompt`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/weekly-challenge`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/for-teachers`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/seasonal-events`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/stories`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    // Created 2026-12-10 (Wave 1 what's-new worker) — fixed date, same scheme as above.
    { url: `${SITE.url}/whats-new`, lastModified: "2026-12-10", changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE.url}/how-to-play`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE.url}/faq`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE.url}/about`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE.url}/contact`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE.url}/privacy-policy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/disclaimer`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];

  const storyRoutes: MetadataRoute.Sitemap = STORIES.map((s) => ({
    url: `${SITE.url}/stories/${s.slug}`,
    lastModified: s.date,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...storyRoutes];
}
