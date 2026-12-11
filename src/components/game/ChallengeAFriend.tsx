"use client";

import { useState } from "react";
import { clipboardCopy } from "@/lib/share";

/**
 * Challenge a Friend — a clearly labelled block on a game's results
 * screen. The copied text is the game's own share text, which
 * already carries the date, the score and a link to the same daily
 * set, so a friend plays the exact same challenge and compares.
 */
export function ChallengeAFriend({
  text,
  dark = false,
}: {
  /** The game's share text (date + score + play link). */
  text: string;
  /** Dark variant for dark-panel games (Krillion, Noillirk, City,
      Colour Memory, Sequence). Default is the light card look. */
  dark?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const ok = await clipboardCopy(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className={`mt-4 rounded-2xl border p-4 text-center ${
        dark
          ? "border-white/15 bg-white/5"
          : "border-border bg-muted/40"
      }`}
    >
      <p
        className={`text-sm font-bold ${
          dark ? "text-white" : "text-foreground"
        }`}
      >
        🤝 Challenge a Friend
      </p>
      <p
        className={`mt-1 text-xs leading-relaxed ${
          dark ? "text-white/70" : "text-muted-foreground"
        }`}
      >
        Send this to a friend — same day, same game. Can they beat your
        score?
      </p>
      <button
        type="button"
        onClick={copy}
        className={`mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full px-6 text-sm font-bold transition-opacity hover:opacity-90 ${
          dark
            ? "bg-[#F5C242] text-[#0B2233]"
            : "bg-primary text-primary-foreground"
        }`}
      >
        {copied ? "Challenge copied ✓" : "Copy challenge"}
      </button>
    </div>
  );
}
