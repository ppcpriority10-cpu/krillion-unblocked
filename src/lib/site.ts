export const SITE = {
  name: "Krillion Unblocked",
  shortName: "Krillion",
  // Live host (Hostinger temp subdomain) until the domain-connect
  // decision lands; every share link + metadata URL derives from this.
  // (Fixed 2026-12-11: was the deleted Vercel URL krillion-unblocked.vercel.app.)
  url: "https://bubbly-palegreen-goldfish-43.hostingersite.com",
  tagline: "Free daily browser games",
  description:
    "Play Krillion Unblocked and twenty free daily browser games: answer puzzles, word games, estimation, colour memory, music, logic and more. No login, no download — new challenges every day.",
  email: "hello@krillionunblocked.com",
} as const;

/** Host without the scheme, for in-game watermarks (derived from SITE.url). */
export const SITE_HOST = SITE.url.replace(/^https?:\/\//, "");
