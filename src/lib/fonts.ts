/**
 * M7: game fonts — loaded only on game routes, via the per-route
 * layouts (src/app/<game>/layout.tsx). Press Start 2P, Silkscreen and
 * Nunito are rendered above the fold on game pages (logos, HUD chips,
 * cards) but nowhere else, so keeping them in the root layout made
 * every page — home, info, stories — preload files it never renders.
 * Crimson Text + Space Mono were removed in the 2026-12-10 font reduction
 * (3 fonts now: Press Start 2P, Silkscreen, Nunito). Body text is Nunito;
 * serif display type is Georgia (system serif, no download).
 *
 * All weights below are used somewhere in src (verified by grep):
 * Silkscreen 400 (unlabeled chips) + 700, Nunito 400–900, Press
 * Start 2P 400 only. Space Mono italic was dropped from the root
 * layout — zero italic uses in src.
 */
import { Nunito, Press_Start_2P, Silkscreen } from "next/font/google";

/** Chunky arcade pixel font — game logos (KRILLION, NOILLIRK). */
export const pixelLogo = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pixel",
  display: "swap",
});

/** Small pixel UI font — buttons, tabs, HUD chips. */
export const pixelUi = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pixel-ui",
  display: "swap",
});

/** Clean rounded sans — the v23 Krillion UI font (modern, not pixel). */
export const gameUi = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-game-ui",
  display: "swap",
});

/** All three game-font CSS variables, for the per-route game layouts. */
export const gameFontVariables =
  `${pixelLogo.variable} ${pixelUi.variable} ${gameUi.variable}`;
