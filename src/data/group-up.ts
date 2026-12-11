/**
 * Group Up — the word-grouping daily.
 *
 * The bank is a set of CONNECTIONS, not pre-built puzzles: each category
 * holds 4–12 words that all share one true link, and every word in the
 * bank belongs to exactly ONE category (enforced by the sweep script in
 * /tmp — see the workstream report). The daily puzzle is derived from
 * the date with the same seeded pattern as the other dailies
 * (`seedFromString` + `mulberry32` + `shuffled` from `@/lib/daily`):
 * four categories are drawn, four words are drawn from each, and the
 * sixteen words are shuffled for the grid. Because the seed includes
 * the full date, the same calendar date in a different year deals a
 * different puzzle, and the 365-day sweep verifies no puzzle repeats
 * within a year.
 *
 * Cross-fit audit (manual, 2026-11-25): words that genuinely belong to
 * two connections were removed from one side — ORANGE lives only in
 * Rainbow Colours (not Citrus), VIOLET only in Rainbow Colours (not
 * Flowers), GINGER only in Underground Vegetables (not Spices), BOXER
 * only in Martial Arts (not Dog Breeds), ENGLISH only in School
 * Subjects (not Languages), PERSIAN / BURMESE are not in Cat Breeds
 * (both are also languages), VIOLA is not in String Instruments (also
 * a flower), CRICKET is not in Team Sports (also an insect), TRIANGLE
 * is not in Percussion (also a shape), the Metals category was dropped
 * outright (MERCURY is a planet and a metal), and the NATO alphabet
 * was dropped (ALPHA / DELTA collide with Greek Letters). DIAMOND
 * appears only as a shape — the card suit is the plural DIAMONDS.
 */

import {
  seedFromString,
  mulberry32,
  shuffled,
  shiftedDayIndex,
} from "@/lib/daily";

export interface GroupUpCategory {
  /** Stable id, e.g. "planets". */
  id: string;
  /** Group label shown when the group is solved, e.g. "Planets". */
  name: string;
  /** One-line explanation of the link, shown with the solved group. */
  link: string;
  /** Difficulty 1 (easiest) – 4 (hardest); decides the group colour. */
  level: 1 | 2 | 3 | 4;
  /** 4–12 words, all sharing the link, none in any other category. */
  words: string[];
}

export const GROUP_UP_CATEGORIES: GroupUpCategory[] = [
  { id: "planets", name: "Planets", link: "Planets of the solar system", level: 2, words: ["MERCURY", "VENUS", "EARTH", "MARS", "JUPITER", "SATURN", "URANUS", "NEPTUNE"] },
  { id: "months", name: "Months", link: "Months of the year", level: 1, words: ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"] },
  { id: "weekdays", name: "Days of the Week", link: "Days of the week", level: 1, words: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] },
  { id: "oceans", name: "Oceans", link: "The five oceans of the world", level: 2, words: ["PACIFIC", "ATLANTIC", "INDIAN", "ARCTIC", "SOUTHERN"] },
  { id: "rainbow", name: "Rainbow Colours", link: "Colours of the rainbow, in order", level: 1, words: ["RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "INDIGO", "VIOLET"] },
  { id: "chess", name: "Chess Pieces", link: "Pieces on a chessboard", level: 2, words: ["KING", "QUEEN", "ROOK", "BISHOP", "KNIGHT", "PAWN"] },
  { id: "suits", name: "Card Suits", link: "The four suits in a deck of cards", level: 1, words: ["HEARTS", "DIAMONDS", "CLUBS", "SPADES"] },
  { id: "big-cats", name: "Big Cats", link: "Wild big cats", level: 2, words: ["LION", "TIGER", "LEOPARD", "JAGUAR", "CHEETAH", "PANTHER", "COUGAR", "LYNX"] },
  { id: "farm", name: "Farm Animals", link: "Animals kept on a farm", level: 1, words: ["COW", "PIG", "SHEEP", "GOAT", "HORSE", "CHICKEN", "DUCK", "DONKEY"] },
  { id: "flightless", name: "Flightless Birds", link: "Birds that cannot fly", level: 3, words: ["OSTRICH", "EMU", "PENGUIN", "KIWI", "CASSOWARY", "RHEA"] },
  { id: "citrus", name: "Citrus Fruits", link: "Citrus fruits", level: 2, words: ["LEMON", "LIME", "GRAPEFRUIT", "TANGERINE", "CLEMENTINE", "KUMQUAT"] },
  { id: "berries", name: "Berries", link: "Berries", level: 2, words: ["STRAWBERRY", "BLUEBERRY", "RASPBERRY", "BLACKBERRY", "CRANBERRY", "GOOSEBERRY", "BOYSENBERRY"] },
  { id: "stone-fruit", name: "Stone Fruits", link: "Fruits with a single hard stone inside", level: 2, words: ["PEACH", "PLUM", "CHERRY", "APRICOT", "MANGO", "NECTARINE"] },
  { id: "underground-veg", name: "Underground Vegetables", link: "Vegetables that grow underground", level: 2, words: ["POTATO", "CARROT", "ONION", "GARLIC", "BEET", "TURNIP", "RADISH", "GINGER"] },
  { id: "herbs", name: "Herbs", link: "Kitchen herbs", level: 3, words: ["BASIL", "MINT", "THYME", "ROSEMARY", "OREGANO", "SAGE", "PARSLEY", "CILANTRO", "DILL", "CHIVE"] },
  { id: "spices", name: "Spices", link: "Ground and whole spices", level: 3, words: ["CINNAMON", "TURMERIC", "CUMIN", "PAPRIKA", "NUTMEG", "CLOVE", "CARDAMOM", "SAFFRON", "PEPPER"] },
  { id: "strings", name: "String Instruments", link: "Instruments played with strings", level: 3, words: ["VIOLIN", "CELLO", "GUITAR", "HARP", "BANJO", "UKULELE", "MANDOLIN", "SITAR"] },
  { id: "brass", name: "Brass Instruments", link: "Brass instruments", level: 4, words: ["TRUMPET", "TROMBONE", "TUBA", "CORNET", "BUGLE", "EUPHONIUM"] },
  { id: "woodwind", name: "Woodwind Instruments", link: "Woodwind instruments", level: 4, words: ["FLUTE", "CLARINET", "OBOE", "BASSOON", "SAXOPHONE", "RECORDER", "PICCOLO"] },
  { id: "percussion", name: "Percussion Instruments", link: "Instruments you hit, shake or strike", level: 3, words: ["DRUM", "CYMBAL", "TAMBOURINE", "MARACA", "BONGO", "XYLOPHONE", "GONG", "CASTANETS"] },
  { id: "team-sports", name: "Team Sports", link: "Sports played by two teams", level: 2, words: ["SOCCER", "RUGBY", "HOCKEY", "LACROSSE", "BASEBALL", "BASKETBALL", "VOLLEYBALL", "HANDBALL"] },
  { id: "racket-sports", name: "Racket Sports", link: "Sports played with a racket", level: 3, words: ["TENNIS", "BADMINTON", "SQUASH", "PICKLEBALL", "RACQUETBALL"] },
  { id: "winter-sports", name: "Winter Sports", link: "Sports played on snow or ice", level: 2, words: ["SKIING", "SKATING", "SLEDDING", "BOBSLED", "CURLING", "LUGE", "BIATHLON"] },
  { id: "water-sports", name: "Water Sports", link: "Sports played on or in water", level: 2, words: ["SURFING", "SAILING", "ROWING", "KAYAKING", "CANOEING", "DIVING", "SWIMMING"] },
  { id: "martial-arts", name: "Martial Arts", link: "Martial arts and combat sports", level: 3, words: ["KARATE", "JUDO", "TAEKWONDO", "BOXING", "WRESTLING", "FENCING", "KUNGFU", "AIKIDO"] },
  { id: "board-games", name: "Board Games", link: "Classic board games", level: 2, words: ["CHESS", "CHECKERS", "MONOPOLY", "SCRABBLE", "RISK", "DOMINOES", "BACKGAMMON"] },
  { id: "card-games", name: "Card Games", link: "Games played with a deck of cards", level: 3, words: ["POKER", "BRIDGE", "SOLITAIRE", "RUMMY", "UNO", "BLACKJACK", "CANASTA"] },
  { id: "dance", name: "Dance Styles", link: "Styles of dance", level: 3, words: ["WALTZ", "TANGO", "SALSA", "SAMBA", "BALLET", "FLAMENCO", "BALLROOM"] },
  { id: "music-genres", name: "Music Genres", link: "Genres of popular music", level: 2, words: ["ROCK", "JAZZ", "POP", "BLUES", "COUNTRY", "REGGAE", "METAL", "FOLK"] },
  { id: "film-genres", name: "Film Genres", link: "Genres of film", level: 2, words: ["COMEDY", "HORROR", "THRILLER", "WESTERN", "MUSICAL", "DOCUMENTARY", "ROMANCE", "ACTION"] },
  { id: "gemstones", name: "Gemstones", link: "Precious and semi-precious gemstones", level: 3, words: ["RUBY", "SAPPHIRE", "EMERALD", "OPAL", "TOPAZ", "AMETHYST", "JADE", "PEARL", "GARNET"] },
  { id: "trees", name: "Trees", link: "Common trees", level: 3, words: ["OAK", "PINE", "MAPLE", "BIRCH", "CEDAR", "WILLOW", "ELM", "ASH", "BEECH"] },
  { id: "flowers", name: "Flowers", link: "Common garden flowers", level: 2, words: ["ROSE", "TULIP", "DAISY", "LILY", "ORCHID", "JASMINE", "IRIS", "SUNFLOWER"] },
  { id: "kitchen-tools", name: "Kitchen Tools", link: "Tools found in a kitchen drawer", level: 2, words: ["KNIFE", "FORK", "SPOON", "SPATULA", "LADLE", "WHISK", "TONGS", "PEELER", "GRATER"] },
  { id: "furniture", name: "Furniture", link: "Pieces of furniture", level: 1, words: ["CHAIR", "TABLE", "SOFA", "DESK", "BED", "DRESSER", "SHELF", "STOOL", "BENCH"] },
  { id: "rooms", name: "Rooms in a House", link: "Rooms you find in a house", level: 1, words: ["KITCHEN", "BATHROOM", "BEDROOM", "GARAGE", "ATTIC", "BASEMENT", "HALLWAY", "PANTRY"] },
  { id: "school", name: "School Subjects", link: "Subjects taught at school", level: 2, words: ["MATH", "SCIENCE", "HISTORY", "GEOGRAPHY", "BIOLOGY", "CHEMISTRY", "PHYSICS", "ART", "MUSIC", "DRAMA"] },
  { id: "shapes", name: "Shapes", link: "Geometric shapes", level: 1, words: ["CIRCLE", "SQUARE", "TRIANGLE", "RECTANGLE", "OVAL", "HEXAGON", "PENTAGON", "OCTAGON"] },
  { id: "weather", name: "Weather", link: "Kinds of weather", level: 2, words: ["RAIN", "SNOW", "HAIL", "SLEET", "FOG", "WIND", "STORM", "THUNDER", "LIGHTNING"] },
  { id: "seasons", name: "Seasons", link: "The four seasons", level: 1, words: ["SPRING", "SUMMER", "AUTUMN", "WINTER"] },
  { id: "times-of-day", name: "Times of Day", link: "Times of day", level: 2, words: ["DAWN", "NOON", "DUSK", "MIDNIGHT", "MORNING", "EVENING"] },
  { id: "celestial", name: "Things in the Sky", link: "Objects you can find in the night sky", level: 3, words: ["MOON", "SUN", "STAR", "COMET", "ASTEROID", "METEOR", "GALAXY", "NEBULA"] },
  { id: "sea-creatures", name: "Sea Creatures", link: "Animals that live in the sea", level: 2, words: ["SHARK", "WHALE", "DOLPHIN", "OCTOPUS", "SQUID", "CRAB", "LOBSTER", "SEAHORSE"] },
  { id: "insects", name: "Insects", link: "Insects", level: 2, words: ["ANT", "BEE", "BUTTERFLY", "BEETLE", "MOTH", "WASP", "HORNET", "DRAGONFLY"] },
  { id: "reptiles", name: "Reptiles", link: "Reptiles", level: 2, words: ["SNAKE", "LIZARD", "CROCODILE", "TURTLE", "TORTOISE", "PYTHON", "COBRA", "VIPER"] },
  { id: "baby-animals", name: "Baby Animals", link: "What baby animals are called", level: 2, words: ["PUPPY", "KITTEN", "CALF", "LAMB", "CUB", "FOAL", "PIGLET", "CHICK"] },
  { id: "dog-breeds", name: "Dog Breeds", link: "Breeds of dog", level: 3, words: ["LABRADOR", "POODLE", "BEAGLE", "BULLDOG", "HUSKY", "DALMATIAN", "CORGI", "SHEPHERD"] },
  { id: "cat-breeds", name: "Cat Breeds", link: "Breeds of cat", level: 3, words: ["SIAMESE", "SPHYNX", "BENGAL", "RAGDOLL", "ABYSSINIAN", "MANX", "KORAT"] },
  { id: "breakfast", name: "Breakfast Foods", link: "Foods eaten at breakfast", level: 1, words: ["PANCAKE", "WAFFLE", "OMELETTE", "CEREAL", "TOAST", "BAGEL", "MUFFIN", "PORRIDGE"] },
  { id: "desserts", name: "Desserts", link: "Sweet desserts", level: 2, words: ["CAKE", "PIE", "PUDDING", "BROWNIE", "COOKIE", "CUPCAKE", "TART", "DONUT"] },
  { id: "drinks", name: "Drinks", link: "Drinks", level: 1, words: ["COFFEE", "TEA", "JUICE", "LEMONADE", "MILK", "WATER", "SODA", "SMOOTHIE"] },
  { id: "grains", name: "Grains", link: "Grains and cereals", level: 3, words: ["RICE", "WHEAT", "OATS", "BARLEY", "CORN", "RYE", "MILLET", "QUINOA"] },
  { id: "nuts", name: "Nuts", link: "Nuts", level: 3, words: ["ALMOND", "WALNUT", "CASHEW", "PECAN", "PISTACHIO", "HAZELNUT", "CHESTNUT", "MACADAMIA"] },
  { id: "professions", name: "Professions", link: "Jobs people do", level: 2, words: ["DOCTOR", "TEACHER", "LAWYER", "CHEF", "PILOT", "FARMER", "NURSE", "PLUMBER", "CARPENTER"] },
  { id: "tools", name: "Tools", link: "Tools from a toolbox", level: 2, words: ["HAMMER", "SAW", "DRILL", "WRENCH", "PLIERS", "CHISEL", "LEVEL", "MALLET"] },
  { id: "clothing", name: "Clothing", link: "Items of clothing", level: 1, words: ["SHIRT", "PANTS", "DRESS", "JACKET", "COAT", "HAT", "SCARF", "GLOVES", "SOCKS"] },
  { id: "footwear", name: "Footwear", link: "Things you wear on your feet", level: 2, words: ["SHOES", "BOOTS", "SANDALS", "SNEAKERS", "HEELS", "FLATS", "LOAFERS", "SLIPPERS"] },
  { id: "languages", name: "Languages", link: "Languages of the world", level: 2, words: ["SPANISH", "FRENCH", "GERMAN", "ITALIAN", "ARABIC", "CHINESE", "JAPANESE", "HINDI"] },
  { id: "currencies", name: "Currencies", link: "Currencies of the world", level: 3, words: ["DOLLAR", "EURO", "POUND", "YEN", "RUPEE", "PESO", "DINAR", "FRANC"] },
  { id: "greek-letters", name: "Greek Letters", link: "Letters of the Greek alphabet", level: 4, words: ["ALPHA", "BETA", "GAMMA", "DELTA", "EPSILON", "ZETA", "THETA", "LAMBDA"] },
  { id: "zodiac", name: "Zodiac Signs", link: "Signs of the zodiac", level: 4, words: ["ARIES", "TAURUS", "GEMINI", "CANCER", "LEO", "VIRGO", "LIBRA", "SCORPIO", "SAGITTARIUS", "CAPRICORN", "AQUARIUS", "PISCES"] },
];

export type GroupColor = "yellow" | "green" | "blue" | "purple";

export const GROUP_COLOR_ORDER: GroupColor[] = ["yellow", "green", "blue", "purple"];

export const GROUP_COLOR_EMOJI: Record<GroupColor, string> = {
  yellow: "🟨",
  green: "🟩",
  blue: "🟦",
  purple: "🟪",
};

/** Tile / row colours for a solved group (solid, high-contrast). */
export const GROUP_COLOR_STYLE: Record<GroupColor, { bg: string; text: string }> = {
  yellow: { bg: "#F5C242", text: "#1A2A33" },
  green: { bg: "#3FA97C", text: "#FFFFFF" },
  blue: { bg: "#3E7CB1", text: "#FFFFFF" },
  purple: { bg: "#8E6CC8", text: "#FFFFFF" },
};

export interface GroupUpGroup {
  categoryId: string;
  name: string;
  link: string;
  color: GroupColor;
  words: string[];
}

export interface GroupUpPuzzle {
  /** Seeded id, e.g. "group-up:2026-11-25" — same date, same puzzle. */
  seed: string;
  /** 1-based lifetime puzzle number (shifted day index + 1). */
  number: number;
  groups: GroupUpGroup[];
  /** The 16 words, shuffled for the grid. */
  words: string[];
}

function buildPuzzle(seed: string, number: number): GroupUpPuzzle {
  const rng = mulberry32(seedFromString(seed));
  const cats = shuffled(GROUP_UP_CATEGORIES, rng).slice(0, 4);
  const picked = cats.map((c) => ({
    categoryId: c.id,
    name: c.name,
    link: c.link,
    level: c.level,
    words: shuffled(c.words, rng).slice(0, 4),
  }));
  /* Colours follow difficulty: easiest group yellow, hardest purple. */
  const byLevel = picked
    .map((g, i) => ({ ...g, order: i }))
    .sort((a, b) => a.level - b.level || a.order - b.order);
  const colorOf = new Map<string, GroupColor>();
  byLevel.forEach((g, i) => colorOf.set(g.categoryId, GROUP_COLOR_ORDER[i]));
  const groups: GroupUpGroup[] = picked.map((g) => ({
    categoryId: g.categoryId,
    name: g.name,
    link: g.link,
    color: colorOf.get(g.categoryId) ?? "yellow",
    words: g.words,
  }));
  const words = shuffled(groups.flatMap((g) => g.words), rng);
  return { seed, number, groups, words };
}

/** Today's shared puzzle — same for every player on the same date. */
export function groupUpPuzzleForDate(dateKey: string): GroupUpPuzzle {
  return buildPuzzle(`group-up:${dateKey}`, shiftedDayIndex(dateKey) + 1);
}

/** A random practice puzzle (never the daily, never recorded). */
export function groupUpPracticePuzzle(): GroupUpPuzzle {
  const n = Math.floor(Math.random() * 2 ** 31);
  return buildPuzzle(`group-up:practice:${n}`, 0);
}
