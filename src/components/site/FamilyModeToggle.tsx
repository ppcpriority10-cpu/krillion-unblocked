"use client";

import { useEffect, useState } from "react";
import { loadFamilyMode, saveFamilyMode } from "@/lib/personal";

/**
 * Family Mode toggle (Phase 3, item 9).
 *
 * A family-safe toggle, persisted in this browser only. The merged
 * prompt bank is already school-safe, so the toggle is a filter that
 * has nothing to filter out today plus a clear label — the label is
 * the honest part: while it is on, the header shows a "Family Mode"
 * badge on every page, including game pages. The preference is
 * stored as `krillion:family-mode` (and mirrored to
 * `document.documentElement.dataset.familyMode`) so game code can
 * read it later without a new storage key.
 */
export function FamilyModeToggle({
  compact = false,
  onChange,
}: {
  compact?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setOn(loadFamilyMode());
    setReady(true);
  }, []);

  const toggle = () => {
    const next = !on;
    setOn(next);
    saveFamilyMode(next);
    onChange?.(next);
  };

  if (!ready) return null;

  return (
    <div className={compact ? "" : "rounded-2xl border border-border bg-card p-5"}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-foreground">
            {compact ? "Family Mode" : "Family Mode — school-safe play"}
          </p>
          {!compact && (
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              Every prompt on this site is already school-safe, so Family Mode
              adds a clear label instead of a new filter: while it is on, the
              header shows a Family Mode badge on every page. The setting
              lives only in this browser.
            </p>
          )}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Family Mode"
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
            on ? "bg-emerald-600" : "bg-muted-foreground/40"
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
              on ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>
      {!compact && on && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
          <span aria-hidden="true">✓</span> Family Mode is on — school-safe
          prompts only
        </p>
      )}
    </div>
  );
}
