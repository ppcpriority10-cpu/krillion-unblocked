"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shared tab-hide pause (audit H11).
 *
 * Returns `true` while the tab is hidden. When the tab hides it also
 * calls `onHidden` once, so the owning game can freeze its own clock
 * (deadline-based timers, rAF counters, audio) — the hook itself only
 * observes visibility, it never touches game state.
 *
 * Deliberately one-way: the game stays paused when the tab comes back
 * and only resumes when the player taps Resume. A timer that silently
 * restarts the moment the tab is visible again would ambush a player
 * who alt-tabbed back mid-prompt.
 *
 * `enabled` gates the listener (e.g. only while a round is actually
 * running, so hiding the tab on a ready screen does nothing).
 */
export function useVisibilityPause(
  enabled: boolean,
  onHidden: () => void
): boolean {
  const [hidden, setHidden] = useState(false);
  const onHiddenRef = useRef(onHidden);
  onHiddenRef.current = onHidden;

  useEffect(() => {
    if (!enabled) return;
    const onChange = () => {
      if (document.hidden) {
        setHidden(true);
        onHiddenRef.current();
      } else {
        setHidden(false);
      }
    };
    document.addEventListener("visibilitychange", onChange);
    // The tab may already be hidden when the listener attaches.
    if (document.hidden) onChange();
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [enabled]);

  return hidden;
}
