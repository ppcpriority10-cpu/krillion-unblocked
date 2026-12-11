import type { GameIconName } from "@/components/site/GameIcon";
import type { GameArtKind } from "@/components/site/GameArt";

export type GameCategory = "Answer Games" | "Word & Puzzle" | "Brain Games";

export interface GameMeta {
  /** URL path segment, e.g. "krillion-unblocked" -> /krillion-unblocked */
  slug: string;
  name: string;
  icon: GameIconName;
  category: GameCategory;
  tagline: string;
  description: string;
  badge: "Daily" | "Unlimited";
  /** Card icon chip gradient (literal Tailwind classes). */
  chip: string;
  /** Illustrated key art scene shown on the card thumbnail. */
  artKind: GameArtKind;
  /** Per-game share image (1200×630 JPG in public/og/) for openGraph / Twitter cards. */
  ogImage: string;
  /**
   * Per-game identity accent (hex). Single source of truth for the game's
   * colour: the card renders it through `color-mix()` with the theme's
   * `--foreground` token, so it stays readable on the cream theme and
   * keeps working if the theme changes — never hardcode a second theme.
   * Wave 3 follow-up: each game page has its own inline <header>
   * (src/app/<slug>/page.tsx) — wire game.accent / game.mark there.
   */
  accent: string;
  /** Per-game identity mark: one text glyph shown on the card next to the name. */
  mark: string;
}

export const GAMES: GameMeta[] = [
  {
    slug: "krillion-unblocked",
    name: "Krillion Unblocked",
    icon: "squid",
    category: "Answer Games",
    tagline: "The rarer your answer, the deeper you dive.",
    description:
      "Seven prompts, 25 seconds each. Give the most UNCOMMON answer you can think of — obvious picks sink, deep cuts score. One attempt a day.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-cyan-500 to-sea-800",
    artKind: "ocean",
    ogImage: "/og/krillion-unblocked.jpg",
    accent: "#0B7EA6",
    mark: "≈",
  },
  {
    slug: "noillirk",
    name: "Noillirk",
    icon: "balloon",
    category: "Answer Games",
    tagline: "The reverse dive — most common answer wins.",
    description:
      "Its own seven prompts, flipped upside down: the MOST popular answer scores highest. Think like the crowd and float to 7,000 metres of altitude.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-sky-400 to-sky-700",
    artKind: "sky",
    ogImage: "/og/noillirk.jpg",
    accent: "#0369A1",
    mark: "↑",
  },
  {
    slug: "krillion-city",
    name: "Krillion City",
    icon: "city",
    category: "Answer Games",
    tagline: "The rarer your answer, the higher you climb.",
    description:
      "Its own seven daily prompts, same rare-wins scoring, opposite direction: fly up the skyline from street level to the edge of space. Seven prompts, 25 seconds each, one attempt a day.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-indigo-500 to-slate-800",
    artKind: "sky",
    ogImage: "/og/krillion-city.jpg",
    accent: "#4F46E5",
    mark: "▤",
  },
  {
    slug: "word-hunt",
    name: "Word Hunt",
    icon: "grid",
    category: "Word & Puzzle",
    tagline: "Chase words across a 4×4 letter grid.",
    description:
      "Link neighbouring letters into words before the 90-second timer drains. Longer words score steeply — a fresh grid is dealt every day.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-amber-400 to-orange-600",
    artKind: "meadow",
    ogImage: "/og/word-hunt.jpg",
    accent: "#B45309",
    mark: "▦",
  },
  {
    slug: "whats-your-guess",
    name: "What's Your Guess?",
    icon: "gauge",
    category: "Brain Games",
    tagline: "How close can you get to the truth?",
    description:
      "Five estimation questions a day. Type a number, see the real answer and your accuracy — being 90% close scores 90 points.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-emerald-400 to-emerald-700",
    artKind: "space",
    ogImage: "/og/whats-your-guess.jpg",
    accent: "#047857",
    mark: "◐",
  },
  {
    slug: "colour-memory",
    name: "Colour Memory",
    icon: "palette",
    category: "Brain Games",
    tagline: "Stare. Memorise. Recreate the exact colour.",
    description:
      "A colour flashes for three seconds, then vanishes. Recreate it with RGB sliders and score by how close your match lands. Five rounds a day.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-violet-500 to-fuchsia-600",
    artKind: "studio",
    ogImage: "/og/colour-memory.jpg",
    accent: "#6D28D9",
    mark: "◉",
  },
  {
    slug: "sequence",
    name: "Sequence",
    icon: "pulse",
    category: "Brain Games",
    tagline: "Watch the pattern. Repeat it. Repeat it longer.",
    description:
      "Coloured pads flash a growing pattern. Echo it back correctly and it grows by one. How long can your memory stretch? Unlimited play.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-rose-400 to-rose-600",
    artKind: "arcade",
    ogImage: "/og/sequence.jpg",
    accent: "#BE123C",
    mark: "♪",
  },
  // Wave 2 small ports (2026-12-10) — entries added by Wave 3 wiring.
  {
    slug: "color-logo",
    name: "Color Logo",
    icon: "dropper",
    category: "Brain Games",
    tagline: "One part recoloured wrong — rebuild the brand's true colour.",
    description:
      "A famous logo has one part coloured wrong. Rebuild the brand's true colour with three sliders — 3 logos a round, scored out of 30, unlimited rounds.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-fuchsia-500 to-pink-600",
    artKind: "logo",
    ogImage: "/og/color-logo.jpg",
    accent: "#9D174D",
    mark: "◍",
  },
  {
    slug: "tipping-point",
    name: "Tipping Point",
    icon: "scale",
    category: "Brain Games",
    tagline: "Slide it over the edge — find the true balance point.",
    description:
      "Every object has one spot where it balances on a point, and it is almost never the middle. Slide it over the narrowing fulcrum — 5 rounds, 1,000 points on the line.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-teal-500 to-teal-700",
    artKind: "balance",
    ogImage: "/og/tipping-point.jpg",
    accent: "#0F766E",
    mark: "△",
  },
  {
    slug: "group-up",
    name: "Group Up",
    icon: "layers",
    category: "Word & Puzzle",
    tagline: "Sixteen words, four hidden links. Sort the grid.",
    description:
      "Sort 16 words into 4 hidden groups of 4 that share a connection. Four mistakes allowed — one shared puzzle a day, plus endless practice.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-lime-500 to-green-700",
    artKind: "groups",
    ogImage: "/og/group-up.jpg",
    accent: "#15803D",
    mark: "⊞",
  },
  {
    slug: "true-or-false",
    name: "True or False",
    icon: "check-x",
    category: "Answer Games",
    tagline: "Five statements, two buttons, no hiding place.",
    description:
      "Five original true/false statements a day — capitals, science, animals, history and more. Tap TRUE or FALSE, 100 points per correct answer, plus endless practice.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-blue-500 to-blue-700",
    artKind: "verdict",
    ogImage: "/og/true-or-false.jpg",
    accent: "#1E40AF",
    mark: "✓",
  },
  // Wave 3 medium ports (2026-12-10) — routes landed before wiring ran.
  {
    slug: "coin-maze",
    name: "Coin Maze",
    icon: "coin",
    category: "Word & Puzzle",
    tagline: "Slide, collect every coin, outrun the chaser.",
    description:
      "Slide through a garden hedge maze, collect every sun coin, and stay ahead of the chaser that replays your route eight seconds behind you.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-yellow-400 to-amber-600",
    artKind: "maze",
    ogImage: "/og/coin-maze.jpg",
    accent: "#A16207",
    mark: "◎",
  },
  {
    slug: "air-hockey",
    name: "Air Hockey",
    icon: "puck",
    category: "Word & Puzzle",
    tagline: "A puck that only knows one speed: full.",
    description:
      "A sliding puzzle on a 12×12 board. Slide the puck, collect 3 keys in order and unlock the exit — endless stages, one clock that never stops.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-orange-500 to-red-600",
    artKind: "rink",
    ogImage: "/og/air-hockey.jpg",
    accent: "#9A3412",
    mark: "●",
  },
  {
    slug: "traffic-jam",
    name: "Traffic Jam",
    icon: "car",
    category: "Word & Puzzle",
    tagline: "Slide the jam, free the red car.",
    description:
      "Slide cars and trucks out of the way and drive the red car out. Three hand-designed stages, then endless generated jams — one clock across every stage.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-red-500 to-rose-700",
    artKind: "street",
    ogImage: "/og/traffic-jam.jpg",
    accent: "#B91C1C",
    mark: "▬",
  },
  {
    slug: "tile-fit",
    name: "Tile Fit",
    icon: "puzzle",
    category: "Word & Puzzle",
    tagline: "Fit the pieces, clear the board, survive the grey block.",
    description:
      "Drag colourful blocks onto a 9×9 board, fill rows, columns and 3×3 boxes to clear them — and survive the big grey block every 10 moves. No timer.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-violet-500 to-purple-700",
    artKind: "tiles",
    ogImage: "/og/tile-fit.jpg",
    accent: "#A21CAF",
    mark: "▣",
  },
  // Wave 4 (2026-12-10) — routes landed in Wave 3 (ReadyShell worker).
  {
    slug: "songless",
    name: "Songless",
    icon: "note",
    category: "Brain Games",
    tagline: "Name it from a blip — 0.1 seconds is worth 10,000 points.",
    description:
      "Five songs per run, in rising difficulty from Easy to Brutal. Name each song from the shortest clip you dare — the more audio you play, the less it's worth. No timer, unlimited runs.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-fuchsia-500 to-purple-700",
    artKind: "music",
    ogImage: "/og/songless.jpg",
    accent: "#86198F",
    mark: "♫",
  },
  {
    slug: "size-it-up",
    name: "Size It Up",
    icon: "expand",
    category: "Brain Games",
    tagline: "How big is it, really? Resize the silhouette to match.",
    description:
      "Two silhouettes, one real size. Resize the target until it looks right next to the reference — five rounds, factor-based scoring, no timer, unlimited runs.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-amber-500 to-orange-700",
    artKind: "measure",
    ogImage: "/og/size-it-up.jpg",
    accent: "#92400E",
    mark: "↕",
  },
  // Wave 4 (2026-12-10) — route landed concurrently with this wave (Otto worker).
  {
    slug: "otto",
    name: "Otto",
    icon: "magnifier",
    category: "Brain Games",
    tagline: "One crowded scene a day, 500 animals, and one of them is Otto.",
    description:
      "Somewhere in today's crowd of 500 dressed-up animals, one of them is Otto. Match the full clue — species, scarf, hat, top and item — and beat the clock. Wrong taps cost 10 seconds; hints cost 60.",
    badge: "Daily",
    chip: "bg-gradient-to-br from-lime-400 to-emerald-700",
    artKind: "crowd",
    ogImage: "/og/otto.jpg",
    accent: "#365314",
    mark: "⌕",
  },
  // 19th game (2026-12-10) — first monthly new game. Unlimited riddle deck.
  {
    slug: "riddle",
    name: "Riddle",
    icon: "question",
    category: "Brain Games",
    tagline: "One riddle, four answers — only one of them is right.",
    description:
      "150 original riddles in a shuffled deck: pick the one right answer from four, 100 points per correct answer. A wrong answer shows you the right one and the run carries on — no timer, no daily lock.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-purple-600 to-indigo-800",
    artKind: "riddle",
    ogImage: "/og/riddle.jpg",
    accent: "#7E22CE",
    mark: "?",
  },
  // 20th game (2026-12-11) — second monthly new game. Procedural number sequences.
  {
    slug: "whats-next",
    name: "What's Next?",
    icon: "trend",
    category: "Brain Games",
    tagline: "Spot the pattern — what number comes next?",
    description:
      "Four numbers hide one real pattern: pick the number that comes next from four options, 100 points per correct answer. Sequences are generated fresh every round from seventeen rule families, so the game never runs out — no timer, no daily lock.",
    badge: "Unlimited",
    chip: "bg-gradient-to-br from-teal-500 to-emerald-800",
    artKind: "sequence",
    ogImage: "/og/whats-next.jpg",
    accent: "#0F766E",
    mark: "→",
  },
];

export const GAME_CATEGORIES: { name: GameCategory; blurb: string }[] = [
  {
    name: "Answer Games",
    blurb: "Type one answer per prompt. Either dive for rare answers or think with the crowd.",
  },
  {
    name: "Word & Puzzle",
    blurb: "Letter grids and vocabulary chases against the clock.",
  },
  {
    name: "Brain Games",
    blurb: "Estimation, colour perception and pure memory training.",
  },
];

export function getGame(slug: string): GameMeta | undefined {
  return GAMES.find((g) => g.slug === slug);
}
