import Link from "next/link";

/**
 * Yesterday mode links — replay yesterday's daily set for Krillion,
 * Noillirk and Krillion City.
 *
 * A yesterday game is practice only: it never writes today's daily
 * record and never touches the streak (the game components force
 * `relaxed: true` through the Relaxed-mode plumbing in usePromptGame,
 * and the deck comes from dailyPrompts(yesterdayKey(), gameKey) —
 * see functions-round-yesterday.md for the one hook patch still
 * needed before this plays yesterday's set).
 *
 * HOME WIRING (coordinator): render <YesterdayLink /> on the home
 * page — see the exact insertion snippet in
 * functions-round-yesterday.md. This workstream does not edit
 * src/app/page.tsx or src/components/site/HomeChrome.tsx.
 */

const YESTERDAY_GAMES = [
  {
    href: "/krillion-unblocked/yesterday",
    name: "Krillion",
    verb: "yesterday's dive",
  },
  {
    href: "/noillirk/yesterday",
    name: "Noillirk",
    verb: "yesterday's climb",
  },
  {
    href: "/krillion-city/yesterday",
    name: "Krillion City",
    verb: "yesterday's climb",
  },
] as const;

/** Home card: all three yesterday games in one place. */
export function YesterdayLink() {
  return (
    <div className="mx-auto max-w-5xl px-4">
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-extrabold tracking-tight text-ink">
          Missed yesterday?
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Play yesterday&apos;s seven prompts again — same scoring, practice only. It never
          counts toward today&apos;s game, your streak or your daily record.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {YESTERDAY_GAMES.map((g) => (
            <Link
              key={g.href}
              href={g.href}
              className="ku-btn ku-btn-secondary ku-btn-sm"
            >
              Play {g.verb} — {g.name} →
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Single-game link, rendered under a game on its page — the entry
 * point into Yesterday mode, and the way back to today's game from
 * a /yesterday page. `label` carries the direction, e.g.
 * "Missed yesterday? Play yesterday's dive →" or
 * "← Back to today's dive".
 */
export function YesterdayGameLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 text-center">
      <Link href={href} className="ku-btn ku-btn-secondary ku-btn-sm">
        {label}
      </Link>
    </div>
  );
}
