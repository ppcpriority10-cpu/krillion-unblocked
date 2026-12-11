"use client";

import { useCallback, useEffect, useState } from "react";
import {
  loadPassAndPlayPref,
  loadRelaxedPref,
  savePassAndPlayPref,
  saveRelaxedPref,
} from "@/lib/game-extras";

/**
 * (24) Relaxed mode — persisted per-game preference.
 *
 * `relaxed` is chosen on the ready screen, before the game starts.
 * The game component passes it to usePromptGame (see WIRING.md):
 * the timer never starts and the finished game is never written
 * to the daily record or the streak — relaxed plays are practice
 * only. The preference itself survives reloads, so a player who
 * likes relaxed stays relaxed.
 */
export function useRelaxedMode(gameKey: string) {
  const [relaxed, setRelaxedState] = useState(false);

  useEffect(() => {
    setRelaxedState(loadRelaxedPref(gameKey));
  }, [gameKey]);

  const toggle = useCallback(() => {
    setRelaxedState((v) => {
      saveRelaxedPref(gameKey, !v);
      return !v;
    });
  }, [gameKey]);

  const setRelaxed = useCallback(
    (v: boolean) => {
      saveRelaxedPref(gameKey, v);
      setRelaxedState(v);
    },
    [gameKey]
  );

  return { relaxed, toggle, setRelaxed };
}

/**
 * (23) Pass-and-play — persisted per-game preference.
 *
 * When on, prompts alternate between Player 1 and Player 2
 * (prompt i belongs to player i % 2) and both scores are shown by
 * PassAndPlayBar / PassAndPlayResult. The scoring itself is
 * derived from the results order in @/lib/game-extras, so this
 * hook only owns the on/off preference.
 */
export function usePassAndPlay(gameKey: string) {
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    setEnabledState(loadPassAndPlayPref(gameKey));
  }, [gameKey]);

  const toggle = useCallback(() => {
    setEnabledState((v) => {
      savePassAndPlayPref(gameKey, !v);
      return !v;
    });
  }, [gameKey]);

  const setEnabled = useCallback(
    (v: boolean) => {
      savePassAndPlayPref(gameKey, v);
      setEnabledState(v);
    },
    [gameKey]
  );

  return { enabled, toggle, setEnabled };
}
