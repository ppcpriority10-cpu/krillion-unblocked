"use client";

import { useEffect, useState } from "react";
import { todayKey } from "@/lib/daily";
import { findRarestAnswer, type RarestAnswer } from "@/lib/rarest";
import type { GameKey } from "@/data/prompts";

/**
 * Rarest Answer of the Day — one answer, from today's set, shown
 * AFTER the game (Krillion's finished screen) and on home.
 *
 * The site-wide child wires the home copy with:
 *   import { RarestAnswerToday } from "@/components/site/RarestAnswerToday";
 *   <RarestAnswerToday />
 * (default gameKey is "krillion"; pass gameKey="noillirk" or
 * "krillion-city" for those games' own daily sets.)
 */
export function RarestAnswerToday({
  gameKey = "krillion",
  dateKey,
  dark = false,
}: {
  gameKey?: GameKey;
  dateKey?: string;
  /** Dark variant for the dark-panel game screens (Krillion's dive
      log). Default is the light card look (home). */
  dark?: boolean;
}) {
  const key = dateKey ?? todayKey();
  const [rarest, setRarest] = useState<RarestAnswer | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    findRarestAnswer(key, gameKey)
      .then((r) => {
        if (!cancelled) setRarest(r);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key, gameKey]);

  if (failed) return null;

  return (
    <div
      className={`rounded-2xl border p-4 text-left ${
        dark ? "border-white/15 bg-white/5" : "border-border bg-card"
      }`}
    >
      <p
        className={`text-xs font-bold uppercase tracking-[0.16em] ${
          dark ? "text-white/60" : "text-muted-foreground"
        }`}
      >
        Rarest answer of the day
      </p>
      {!rarest ? (
        <p className={`mt-2 text-sm ${dark ? "text-white/70" : "text-muted-foreground"}`}>
          Finding today&apos;s rarest answer…
        </p>
      ) : (
        <>
          <p className={`mt-2 text-sm leading-relaxed ${dark ? "text-white/90" : "text-foreground"}`}>
            {rarest.prompt.text}
          </p>
          <p className={`mt-1 font-mono text-lg font-black ${dark ? "text-white" : "text-foreground"}`}>
            {rarest.answer}
          </p>
          <p className={`mt-1 text-sm ${dark ? "text-white/60" : "text-muted-foreground"}`}>
            {rarest.tierName} · {rarest.points} points in Krillion
            {rarest.tierSize > 1
              ? ` · one of ${rarest.tierSize} in that tier`
              : " · the only answer in that tier"}
          </p>
        </>
      )}
    </div>
  );
}
