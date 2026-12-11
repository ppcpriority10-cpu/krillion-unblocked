# ArcadeUI extras — wiring guide (Wave 2 bundle)

All six pieces are built and exported from `ArcadeUI.tsx` (+
`@/lib/game-extras` and the hooks beside this file). Nothing in the
game components changes until the points below are wired in —
this file is the exact integration contract for the coordinator
(or the worker who owns the game components / `usePromptGame`).

Game components: `src/components/games/KrillionGame.tsx`,
`NoillirkGame.tsx`, `KrillionCityGame.tsx`. Unlimited is
`KrillionGame mode="unlimited"` (route `src/app/unlimited/`).
Storage gameKeys: `"krillion"`, `"noillirk"`, `"krillion-city"`.

## 1. Ready screen — mode toggles + resume (all three games)

```tsx
import {
  GameModeToggles, ResumePrompt,
} from "@/components/game/ArcadeUI";
import { useRelaxedMode, usePassAndPlay } from "@/components/game/useGameModes";
import { useResumeGame } from "@/components/game/useResumeGame";

const relaxedMode = useRelaxedMode("krillion");      // gameKey per game
const passPlay = usePassAndPlay("krillion");
const resume = useResumeGame("krillion");

// inside {game.phase === "ready"}:
<ResumePrompt
  saved={resume.saved}
  onResume={() => { /* §4 below */ }}
  onDiscard={resume.discard}
  clean
/>
<GameModeToggles
  relaxed={relaxedMode.relaxed}
  onToggleRelaxed={relaxedMode.toggle}
  passAndPlay={passPlay.enabled}
  onTogglePassAndPlay={passPlay.toggle}
  clean
/>
```

Toggles must be chosen before `game.start()` — they are read when
the game starts. Preferences persist per game in localStorage
(`krillion:<gameKey>:relaxed`, `krillion:<gameKey>:passplay`).

## 2. Relaxed mode (24) — timer off + no record

In the `usePromptGame({...})` call, pass the relaxed flag:

```tsx
const game = usePromptGame({
  gameKey: "krillion",
  scoring: "rare",
  daily: mode === "daily",
  promptsPerGame: 7,
  secondsPerPrompt: relaxedMode.relaxed ? Number.POSITIVE_INFINITY : 25,
  relaxed: relaxedMode.relaxed,          // NEW option — see hook diff §5
});
```

And in the question theatre, tell the bar there is no timer:

```tsx
<AnswerBar ... relaxed={relaxedMode.relaxed} />
```

Behaviour: no countdown badge (an "∞ RELAXED" pill shows instead),
no expiry auto-pass, and — via the hook diff — the finished relaxed
game never writes the daily record or the streak. Relaxed plays are
practice only (recorded decision; user can change it). A relaxed
daily still plays today's 7 prompts; only the save is skipped.

## 3. Pass-and-play (23) — alternate prompts, both scores shown

While playing, next to the `PipsChip` in the HUD:

```tsx
{passPlay.enabled && (
  <PassAndPlayBar results={game.results} index={game.index} clean />
)}
```

On the finished screen, above the `ResultsLog`:

```tsx
{passPlay.enabled && <PassAndPlayResult results={game.results} clean />}
```

Rules (in `@/lib/game-extras`): prompt `i` belongs to player
`i % 2` (P1 takes prompts 1, 3, 5, 7; P2 takes 2, 4, 6). Scores
derive from `game.results` order — no hook change needed. The
winner line shows on the finished screen; a tie is called a tie.
Pass-and-play works in daily and unlimited alike. Note: in daily
mode the shared total still saves as the (single) daily record —
per-player records are not stored.

## 4. Resume game (25) — persist, offer, clear

Save progress on every answered prompt (in the game component,
e.g. an effect on `game.results` / `game.index` while playing):

```tsx
import { saveResumeState, clearResumeState } from "@/lib/game-extras";

useEffect(() => {
  if (game.phase !== "question" && game.phase !== "reveal") return;
  saveResumeState({
    gameKey: "krillion",
    mode: isUnlimited ? "unlimited" : "daily",
    dateKey: game.dateKey,
    index: game.index,
    results: game.results,
    sessionScore: game.session.score,
    sessionCount: game.session.count,
    deckIds: game.deck.map((p) => p.id),
    savedAt: Date.now(),
  });
}, [game.phase, game.index, game.results]);

// on finish — clear so a completed game never offers Resume:
useEffect(() => {
  if (game.phase === "finished") clearResumeState("krillion");
}, [game.phase]);
```

Resume (the `onResume` in §1) needs the hook diff in §5: pass the
saved snapshot as `initialState` to `usePromptGame` and re-mount
the game (e.g. key the inner component by a `resumeNonce`, or call
a `resumeFrom(saved)` that sets the initial state and starts).
Daily resumes only work same-day — `loadResumeState` already
discards a daily save from another date (that day's deck no
longer exists). Unlimited resumes keep the exact shuffled deck
(deck ids are stored) and are discarded after 7 days.

## 5. usePromptGame diff (small, coordinator-owned)

`src/hooks/usePromptGame.ts` — two optional options:

```ts
interface Options {
  // ...existing
  /** (24) relaxed: skip the per-question timer AND skip
      finishDaily (no daily record, no streak bump). */
  relaxed?: boolean;
  /** (25) resume: start mid-game from a saved snapshot. */
  initialState?: {
    index: number;
    results: PromptResult[];
    session?: { score: number; count: number };
    deckIds?: string[];
  };
}
```

- Timer effect: `if (phase !== "question" || opts.relaxed) return;`
  (with `secondsPerPrompt: Infinity` from §2 the interval would
  never fire anyway — the flag is belt-and-braces, and it also
  keeps `timeLeft` from ever rendering a bogus number).
- `finishDaily`: `if (opts.relaxed) { setPhase("finished"); return; }`
  before `saveDailyRecord` / `bumpStreak` — the results screen
  still shows, nothing is recorded.
- Boot effect: when `initialState` is present, initialise
  `index` / `results` / `session` from it, reorder `deck` by
  `deckIds` (daily deck is date-derived; unlimited deck is the
  stored shuffle), set phase to `"question"` instead of `"ready"`.

## 6. Results screen — mascot + count-up + celebration (11 / 17 / 14)

In the `{game.phase === "finished"}` block (daily only — unlimited
has no finished screen), at the top of the results panel:

```tsx
import { CountUp, ResultsMascot, WinCelebration } from "@/components/game/ArcadeUI";

// mascot above the big number (results screen only, never in the canvas):
<ResultsMascot width={132} />

// big depth/altitude + points count up instead of appearing instantly:
<CountUp value={targetDepth} />m
<CountUp value={game.total} /> POINTS

// confetti + shining badge when the score is good or a new best.
// Place inside the results panel (add `relative` to the panel);
// the confetti overlays that panel only and unmounts itself.
<WinCelebration
  total={game.total}
  max={game.max}
  gameKey="krillion"
  dateKey={game.dateKey}
  clean
/>
```

Rules (in `@/lib/game-extras`): "good" = total ≥ 60% of max;
"new best" = total beats every previous daily total for that game
(today's own record excluded — it was saved just before the
screen renders). Count-up runs ~900ms and shows the final number
immediately under `prefers-reduced-motion`; confetti renders
nothing under reduced motion. Neither blocks the results screen
or the replay buttons (confetti is `pointer-events-none` and
self-removing).

## 7. What was NOT changed

- `RarityReveal.tsx`, `ShareBox.tsx`, `TimerBadge`, game route
  pages (`src/app/...`), `src/data/prompts-bank.json`,
  `src/data/daily-sets.json`, `src/lib/site.ts` — untouched.
- No deploy, no commits. `tsc --noEmit` must pass (one
  pre-existing error in `src/lib/db.ts` — PrismaClient not
  generated — is ignored, not fixed).
