import type { ReactNode } from "react";
import { gameFontVariables } from "@/lib/fonts";

/**
 * M7: game fonts load only on game routes — Press Start 2P, Silkscreen
 * and Nunito are rendered above the fold here (game logos, HUD, cards)
 * but nowhere else on the site, so home/info pages skip their preloads.
 * The variables ride on a plain wrapper div; CSS variables inherit, so
 * every game component below renders with the right families.
 */
export default function GameFontsLayout({ children }: { children: ReactNode }) {
  return <div className={gameFontVariables}>{children}</div>;
}
