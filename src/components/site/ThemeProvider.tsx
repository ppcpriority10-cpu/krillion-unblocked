"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Theme provider — dark mode for Krillion Unblocked (2026-12-11).
 *
 * Uses next-themes (already a dependency; sonner.tsx already reads
 * useTheme from it) with the `.dark` class strategy, which is what
 * globals.css uses (`@custom-variant dark (&:is(.dark *))` and the
 * `.dark` token block). Light is the default; on a first visit with
 * no stored choice the system preference wins (enableSystem).
 * The choice persists in localStorage under `krillion-theme`.
 * next-themes injects a small blocking script that sets the class
 * before first paint, so there is no light-flash on dark visits.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
      storageKey="krillion-theme"
    >
      {children}
    </NextThemesProvider>
  );
}
