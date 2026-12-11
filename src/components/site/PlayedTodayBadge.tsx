"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { todayKey } from "@/lib/daily";
import {
  gameKeyForSlug,
  hasPlayedToday,
  listDailyResults,
  loadStreak,
} from "@/lib/storage";
import { liveStreakCount } from "@/lib/weekly";
import { StreakFlame } from "@/components/site/StreakFlame";

/** Forward arrow. */
function Arrow() {
  return <span aria-hidden="true">→</span>;
}

/**
 * Small client badge for the Game of the Day section: reads the visitor's
 * own localStorage on mount and shows whether today's game is already
 * played (with the score), or still waiting. Server-rendered home can't
 * see localStorage, so this is a tiny client island — same pattern as
 * Greeting on the same page.
 */
export function PlayedTodayBadge({ slug }: { slug: string }) {
  const [state, setState] = useState<"loading" | "played" | "not-played">(
    "loading"
  );
  const [score, setScore] = useState<string>("");
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    setStreak(liveStreakCount(loadStreak(gameKeyForSlug(slug))));
    if (hasPlayedToday(slug)) {
      const [today] = listDailyResults(slug, 1);
      if (today && today.date === todayKey()) {
        setScore(`${today.total} / ${today.max}`);
      }
      setState("played");
    } else {
      setState("not-played");
    }
  }, [slug]);

  if (state === "loading") {
    return <p className="text-sm text-muted-foreground">{"Checking your play…"}</p>;
  }

  const streakLine =
    streak > 0 ? (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-base">
        <StreakFlame />
        <span className="text-sm font-bold">
          {"{n} {day} in a row"
            .replace("{n}", String(streak))
            .replace("{day}", streak === 1 ? "day" : "days")}
        </span>
      </span>
    ) : null;

  if (state === "played") {
    return (
      <p className="text-sm leading-relaxed text-foreground">
        <span className="font-bold">
          {score
            ? "Played today — {score}.".replace("{score}", score)
            : "Played today."}
        </span>{" "}
        {streakLine}{" "}
        {"Come back at midnight for a fresh one, or"}{" "}
        <Link href="/my-stats" className="font-bold text-steel hover:underline">
          {"see all your stats"} <Arrow />
        </Link>
      </p>
    );
  }

  return (
    <p className="text-sm leading-relaxed text-foreground">
      <span className="font-bold">{"Not played yet today."}</span>{" "}
      {streak > 0 ? (
        <>
          {streakLine} — {"keep it alive!"}{" "}
        </>
      ) : null}
      {"Your score and streak are saved in your browser when you finish —"}{" "}
      <Link href="/my-stats" className="font-bold text-steel hover:underline">
        {"see your stats"} <Arrow />
      </Link>
    </p>
  );
}
