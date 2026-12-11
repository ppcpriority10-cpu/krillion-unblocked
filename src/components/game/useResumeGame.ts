"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearResumeState,
  loadResumeState,
  type ResumeState,
} from "@/lib/game-extras";

/**
 * (25) Resume game — reads a saved in-progress game for `gameKey`.
 *
 * The ready screen shows ResumePrompt when `saved` is non-null.
 * Saving happens in the game component: on every answered prompt
 * it calls saveResumeState(...) from @/lib/game-extras, and on
 * finish (phase === "finished" ONLY) it calls
 * clearResumeState(gameKey). QUIT-to-menu deliberately keeps the
 * save, so the player can resume after quitting. Restoring the
 * snapshot into the live
 * game is the usePromptGame `initialState` option — see WIRING.md.
 *
 * A daily resume from another date is already discarded by
 * loadResumeState (that day's deck no longer exists); an unlimited
 * resume older than a week is discarded too.
 */
export function useResumeGame(gameKey: string) {
  const [saved, setSaved] = useState<ResumeState | null>(null);

  useEffect(() => {
    setSaved(loadResumeState(gameKey));
  }, [gameKey]);

  /** Re-read storage (e.g. after the player discards elsewhere). */
  const refresh = useCallback(() => {
    setSaved(loadResumeState(gameKey));
  }, [gameKey]);

  /** Drop the saved game and hide the Resume prompt. */
  const discard = useCallback(() => {
    clearResumeState(gameKey);
    setSaved(null);
  }, [gameKey]);

  return { saved, discard, refresh };
}
