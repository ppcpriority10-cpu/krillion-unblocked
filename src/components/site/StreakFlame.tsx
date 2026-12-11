/**
 * Streak flame — the little gold flame that marks a live daily streak
 * (beauty 18). One shared mark so the badge on the home page and the
 * My Stats cards always show the same flame. Uses the theme's coin
 * gold, so it stays on-palette in the cream theme.
 */
export function StreakFlame({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      className={`inline-block h-[1em] w-[1em] shrink-0 text-coin ${className}`}
      fill="currentColor"
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}
