/**
 * Pretty game loader (beauty 15) — the shared krill-and-wave loading
 * state shown while a game loads, replacing the old empty dark box.
 *
 * Drop-in for next/dynamic `loading` (see GameShell.tsx) and for any
 * in-game boot state (e.g. Colour Memory's boot phase). Light tone
 * sits on the cream site theme; dark tone sits inside the games' own
 * dark cards. Purely presentational — no client hooks needed.
 *
 * WIRING (follow-up, not done here — GameShell.tsx and the game
 * pages belong to the port worker / coordinator):
 *   GameShell: replace its local GameLoading with
 *     loading: () => <GameLoader />
 *   Game pages: switch to the Lazy* wrappers so the loader is reached
 *   at all (pages currently import the game components directly).
 *   ColourMemoryGame: render <GameLoader tone="dark" compact /> in its
 *   `phase === "boot"` branch instead of the pulsing grey bar.
 */
export function GameLoader({
  label = "Loading game…",
  tone = "light",
  compact = false,
}: {
  /** Text under the krill. */
  label?: string;
  /** "light" for site pages, "dark" for inside a game's dark card. */
  tone?: "light" | "dark";
  /** Shorter box for in-card use; default keeps the old 560px height so the page doesn't jump. */
  compact?: boolean;
}) {
  const text = tone === "dark" ? "text-white/75" : "text-muted-foreground";
  const dot = tone === "dark" ? "bg-white/60" : "bg-steel/50";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex ${compact ? "min-h-[240px]" : "min-h-[560px]"} flex-col items-center justify-center gap-4 px-4 py-10`}
    >
      <img
        src="/krill-v2.svg"
        alt=""
        aria-hidden="true"
        width={120}
        height={70}
        className="ku-loader-krill h-[70px] w-[120px] select-none"
        draggable={false}
      />
      <p className={`font-game-ui text-sm font-bold tracking-[0.2em] ${text}`}>
        {label}
      </p>
      <span className="flex items-center gap-1.5" aria-hidden="true">
        <span className={`ku-loader-dot h-2 w-2 rounded-full ${dot}`} />
        <span
          className={`ku-loader-dot h-2 w-2 rounded-full ${dot}`}
          style={{ animationDelay: "0.18s" }}
        />
        <span
          className={`ku-loader-dot h-2 w-2 rounded-full ${dot}`}
          style={{ animationDelay: "0.36s" }}
        />
      </span>
      <style>{`
        @keyframes ku-loader-bob {
          0%, 100% { transform: translateY(0) rotate(-2deg); }
          50% { transform: translateY(-9px) rotate(2deg); }
        }
        .ku-loader-krill { animation: ku-loader-bob 2.4s ease-in-out infinite; }
        @keyframes ku-loader-pulse {
          0%, 100% { opacity: 0.35; transform: scale(0.85); }
          50% { opacity: 1; transform: scale(1.15); }
        }
        .ku-loader-dot { animation: ku-loader-pulse 1.1s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ku-loader-krill, .ku-loader-dot { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
