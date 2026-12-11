"use client";

import Link from "next/link";

/**
 * My Stats page wrapper chrome.
 *
 * `my-stats/page.tsx` stays a server component; the eyebrow, h1
 * and intro live here. StatsClient below it is already wired.
 */
export function MyStatsHeader() {
  return (
    <header className="max-w-3xl">
      <p className="ku-eyebrow">{"My Stats"}</p>
      <h1 className="mt-3 ku-h1">{"Your stats"}</h1>
      <p className="ku-lede">
        {"Your streaks, past daily results and personal bests — read only from this browser. Nothing here leaves your device, and nothing is shared with other players."}
      </p>
      <p className="mt-4">
        <Link href="/#games" className="text-sm font-bold text-steel hover:underline">
          ← {"Back to all games"}
        </Link>
      </p>
    </header>
  );
}
