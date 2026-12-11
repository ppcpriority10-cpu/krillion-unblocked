"use client";

import { useEffect, useRef, useState } from "react";

/**
 * (17) Animated score count-up.
 *
 * Returns a number that eases from 0 to `target` in ~900ms
 * (cubic ease-out). Fast on purpose — the results screen should
 * never make the player wait for their score.
 *
 * Reduced motion: returns the final number immediately, no
 * animation. `start` lets the caller hold the animation until the
 * results screen is actually visible.
 */
export function useCountUp(
  target: number,
  opts?: { duration?: number; start?: boolean }
): number {
  const duration = opts?.duration ?? 900;
  const start = opts?.start ?? true;
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!start) {
      setValue(target);
      return;
    }
    if (typeof window !== "undefined") {
      try {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setValue(target);
          return;
        }
      } catch {
        // matchMedia unavailable — fall through to the animation
      }
    }
    if (target <= 0) {
      setValue(0);
      return;
    }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration, start]);

  return value;
}
