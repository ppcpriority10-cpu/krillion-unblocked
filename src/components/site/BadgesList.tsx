"use client";

import { useEffect, useState } from "react";
import { BADGES, loadBadges, type EarnedBadge } from "@/lib/badges";

/**
 * Badges list — every badge with its earned/locked state, read from
 * the visitor's own localStorage (`krillion:badges`).
 *
 * The site-wide child wires it into My Stats with:
 *   import { BadgesList } from "@/components/site/BadgesList";
 *   <BadgesList />
 * Suggested placement: in `src/app/my-stats/StatsClient.tsx`,
 * below the summary strip, above the per-game cards.
 */
export function BadgesList() {
  const [earned, setEarned] = useState<EarnedBadge[]>([]);

  useEffect(() => {
    setEarned(loadBadges());
  }, []);

  const byId = new Map(earned.map((b) => [b.id, b]));

  return (
    <section aria-label="Badges" className="mt-6">
      <h2 className="text-lg font-bold">Badges</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Earned on this device only — play the games to collect them all.
      </p>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {BADGES.map((def) => {
          const got = byId.get(def.id);
          return (
            <li
              key={def.id}
              className={`rounded-2xl border p-4 ${
                got
                  ? "border-amber-300 bg-amber-50"
                  : "border-border bg-card opacity-70"
              }`}
            >
              <p className="flex items-center gap-2 font-bold">
                <span aria-hidden="true">{got ? "🏅" : "🔒"}</span>
                {def.name}
                <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                  {def.game}
                </span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {got ? def.blurb : def.howTo}
              </p>
              {got && (
                <p className="mt-1 text-xs font-semibold text-muted-foreground">
                  Earned{" "}
                  {new Date(got.earnedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  {got.detail ? ` · ${got.detail}` : ""}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {earned.length} of {BADGES.length} earned on this device.
      </p>
    </section>
  );
}
