"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { ComponentType } from "react";
import { GameLoader } from "./GameLoader";

/**
 * Shared game-page links (Phase 3, item 17) — rendered under EVERY
 * game on the site at once, because every game page renders its game
 * through one of the lazy exports below (directly, or through a
 * ReadyShell wrapper that renders the same export). One line, no
 * pop-up, no tracking:
 *   - "Was this fun? Tell us" -> /contact (Feedback topic)
 *   - "Report a problem" -> /contact with the Bug report topic and
 *     the game slug in a `game=` param
 *   - "Back to all games" -> the home games grid
 *
 * NOTE (flagged for the coordinator): ContactForm only prefills the
 * topic from `?subject=` today — it does not yet read the `game=`
 * param, so the game name does not reach the mailto subject line
 * until a one-line ContactForm change reads it. The link already
 * carries the game; the form side is the remaining step.
 */
function GamePageLinks({ slug, name }: { slug: string; name: string }) {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-6">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-4 py-5 text-center shadow-sm sm:flex-row sm:justify-between sm:text-left">
        <p className="text-sm font-semibold text-foreground">
          Was this fun?
          <span className="mt-0.5 block text-xs font-normal text-muted-foreground sm:mt-0 sm:inline sm:text-sm">
            {" "}
            Your feedback keeps the games honest.
          </span>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/contact?subject=Feedback"
            className="ku-btn ku-btn-secondary ku-btn-sm"
          >
            Tell us
          </Link>
          <Link
            href={`/contact?subject=Bug+report&game=${encodeURIComponent(slug)}`}
            className="ku-btn ku-btn-secondary ku-btn-sm"
          >
            Report a problem with {name}
          </Link>
          <Link href="/#games" className="ku-btn ku-btn-primary ku-btn-sm">
            Back to all games →
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Wrap a lazy game export so the shared links render directly under
 * the game on every page that uses it. Props pass through untouched.
 */
function withGameLinks(
  Lazy: ComponentType<any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  slug: string,
  name: string
): ComponentType<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  function WrappedGame(props: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
    return (
      <>
        <Lazy {...props} />
        <GamePageLinks slug={slug} name={name} />
      </>
    );
  }
  return WrappedGame;
}

/**
 * M10 — lazy game shells.
 *
 * `ssr: false` is not allowed with `next/dynamic` in a Server Component,
 * so the dynamic imports live here, in one tiny client component. Game
 * pages (server components) import the lazy wrapper instead of the game
 * itself: the page shell (title, description, FAQ) stays server-rendered
 * and the heavy game code loads as its own chunk after the shell paints.
 * Each loader only runs when its game actually renders, so a page
 * downloads exactly one game chunk.
 *
 * LCP follow-up: on Krillion, Otto and Colour Memory the ready screen
 * IS the LCP element, and the lazy paint regressed LCP (Krillion
 * 404→504ms, Otto 408→536ms, Colour Memory 284→360ms on localhost).
 * Those three imports carry `webpackPreload: true`, so the browser
 * fetches the chunk in parallel with the page instead of waiting for
 * hydration — the chunk stays a separate file, the code split is
 * untouched, only its fetch starts earlier. The other games keep plain
 * lazy loading: their ready screens paint fast enough without it.
 *
 * Port note (2026-12-10, extra 1 step 1a): this file lands staged with
 * only the 7 games that exist in this worktree. The 11 port-game
 * exports (LazyAirHockeyGame, LazyCoinMazeGame, LazyColorLogoGame,
 * LazyGroupUpGame, LazyOttoGame, LazySizeItUpGame, LazySonglessGame,
 * LazyTileFitGame, LazyTippingPointGame, LazyTrueOrFalseGame,
 * LazyTrafficJamGame) are added in Waves 2/3 as each game component
 * lands — adding them now would fail `tsc` (TS2307, modules not
 * found). Reference copy with all 18 exports is snapshotted at
 * port-source/src/components/site/GameShell.tsx.
 */

const LazyAirHockeyGameInner = dynamic(
  () => import("@/components/games/AirHockeyGame").then((m) => m.AirHockeyGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyAirHockeyGame = withGameLinks(LazyAirHockeyGameInner, "air-hockey", "Air Hockey");
const LazyCoinMazeGameInner = dynamic(
  () => import("@/components/games/CoinMazeGame").then((m) => m.CoinMazeGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyCoinMazeGame = withGameLinks(LazyCoinMazeGameInner, "coin-maze", "Coin Maze");
const LazyColorLogoGameInner = dynamic(
  () => import("@/components/games/ColorLogoGame").then((m) => m.ColorLogoGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyColorLogoGame = withGameLinks(LazyColorLogoGameInner, "color-logo", "Color Logo");
const LazyColourMemoryGameInner = dynamic(
  () =>
    import(
      /* webpackPreload: true */
      "@/components/games/ColourMemoryGame"
    ).then((m) => m.ColourMemoryGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyColourMemoryGame = withGameLinks(LazyColourMemoryGameInner, "colour-memory", "Colour Memory");
const LazyGroupUpGameInner = dynamic(
  () => import("@/components/games/GroupUpGame").then((m) => m.GroupUpGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyGroupUpGame = withGameLinks(LazyGroupUpGameInner, "group-up", "Group Up");
const LazyGuessGameInner = dynamic(
  () => import("@/components/games/GuessGame").then((m) => m.GuessGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyGuessGame = withGameLinks(LazyGuessGameInner, "whats-your-guess", "What's Your Guess?");
const LazyKrillionCityGameInner = dynamic(
  () =>
    import("@/components/games/KrillionCityGame").then((m) => m.KrillionCityGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyKrillionCityGame = withGameLinks(LazyKrillionCityGameInner, "krillion-city", "Krillion City");
const LazyKrillionGameInner = dynamic(
  () =>
    import(
      /* webpackPreload: true */
      "@/components/games/KrillionGame"
    ).then((m) => m.KrillionGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyKrillionGame = withGameLinks(LazyKrillionGameInner, "krillion-unblocked", "Krillion Unblocked");
const LazyNoillirkGameInner = dynamic(
  () =>
    import(
      /* webpackPreload: true */
      "@/components/games/NoillirkGame"
    ).then((m) => m.NoillirkGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyNoillirkGame = withGameLinks(LazyNoillirkGameInner, "noillirk", "Noillirk");
const LazyOttoGameInner = dynamic(
  () =>
    import(
      /* webpackPreload: true */
      "@/components/games/OttoGame"
    ).then((m) => m.OttoGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyOttoGame = withGameLinks(LazyOttoGameInner, "otto", "Otto");
const LazyRiddleGameInner = dynamic(
  () => import("@/components/games/RiddleGame").then((m) => m.RiddleGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyRiddleGame = withGameLinks(LazyRiddleGameInner, "riddle", "Riddle");
const LazySequenceGameInner = dynamic(
  () => import("@/components/games/SequenceGame").then((m) => m.SequenceGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazySequenceGame = withGameLinks(LazySequenceGameInner, "sequence", "Sequence");
const LazySizeItUpGameInner = dynamic(
  () => import("@/components/games/SizeItUpGame").then((m) => m.SizeItUpGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazySizeItUpGame = withGameLinks(LazySizeItUpGameInner, "size-it-up", "Size It Up");
const LazySonglessGameInner = dynamic(
  () => import("@/components/games/SonglessGame").then((m) => m.SonglessGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazySonglessGame = withGameLinks(LazySonglessGameInner, "songless", "Songless");
const LazyTileFitGameInner = dynamic(
  () => import("@/components/games/TileFitGame").then((m) => m.TileFitGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyTileFitGame = withGameLinks(LazyTileFitGameInner, "tile-fit", "Tile Fit");
const LazyTippingPointGameInner = dynamic(
  () =>
    import("@/components/games/TippingPointGame").then((m) => m.TippingPointGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyTippingPointGame = withGameLinks(LazyTippingPointGameInner, "tipping-point", "Tipping Point");
const LazyTrafficJamGameInner = dynamic(
  () =>
    import("@/components/games/TrafficJamGame").then((m) => m.TrafficJamGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyTrafficJamGame = withGameLinks(LazyTrafficJamGameInner, "traffic-jam", "Traffic Jam");
const LazyTrueOrFalseGameInner = dynamic(
  () => import("@/components/games/TrueOrFalseGame").then((m) => m.TrueOrFalseGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyTrueOrFalseGame = withGameLinks(LazyTrueOrFalseGameInner, "true-or-false", "True or False");
const LazyWordHuntGameInner = dynamic(
  () => import("@/components/games/WordHuntGame").then((m) => m.WordHuntGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyWordHuntGame = withGameLinks(LazyWordHuntGameInner, "word-hunt", "Word Hunt");
const LazyWhatsNextGameInner = dynamic(
  () => import("@/components/games/WhatsNextGame").then((m) => m.WhatsNextGame),
  { ssr: false, loading: () => <GameLoader /> },
);
export const LazyWhatsNextGame = withGameLinks(LazyWhatsNextGameInner, "whats-next", "What's Next?");
