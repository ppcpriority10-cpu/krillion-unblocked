/**
 * Size It Up — the silhouette catalogue.
 *
 * Every item is a simple silhouette drawn in code (one SVG path in a
 * 100×100 box) with a real, checkable size. The compared extent of
 * each silhouette spans the full box, so the game can scale any two
 * items against each other by their real sizes.
 *
 * Sizes are the commonly published figure for the dimension named:
 * animals/vehicles use body length (birds use wingspan), buildings
 * and trees use height, planets and balls use diameter.
 *
 * AREA items (countries) are different: their compared quantity is
 * land area in km², and the drawn side of the silhouette is the side
 * of an equal-area square — sqrt(area) — so a country 4x the area
 * shows 2x the side. Their `sizeM` is that square side in metres,
 * which keeps every ratio/scoring helper working unchanged, while
 * `sizeLabel`/`formatArea` show the real km² figure. Area items only
 * ever pair with other area items (see dealRun).
 */

export type SizeDimension = "length" | "height" | "diameter" | "wingspan" | "area";

export type SizeCategory =
  | "Animals"
  | "Dinosaurs"
  | "Nature"
  | "Vehicles"
  | "Buildings"
  | "Everyday"
  | "Space"
  | "Places";

export interface SizeItem {
  id: string;
  name: string;
  /** real size of the compared dimension, in metres */
  sizeM: number;
  dimension: SizeDimension;
  category: SizeCategory;
  /** silhouette fill colour */
  color: string;
  /** SVG path data in a 0 0 100 100 box; the compared extent spans the box */
  path: string;
  /** real area in km² — only for dimension "area" */
  areaKm2?: number;
  /** optional second path drawn on top of the silhouette (e.g.
      Earth's continents) in `detailColor` */
  detail?: string;
  detailColor?: string;
}

/**
 * Build a country item from its real area. `sizeM` is the side of an
 * equal-area square in metres (sqrt of the area), so the drawn side
 * scales with sqrt(area) and all the linear ratio/scoring math just
 * works. Areas are the commonly published total-area figures.
 */
function areaItem(
  id: string,
  name: string,
  areaKm2: number,
  color: string,
  path: string
): SizeItem {
  return {
    id,
    name,
    sizeM: Math.sqrt(areaKm2) * 1000,
    dimension: "area",
    category: "Places",
    color,
    path,
    areaKm2,
  };
}

export const SIZE_ITEMS: SizeItem[] = [
  /* ---------------- Animals ---------------- */
  {
    id: "blue-whale",
    name: "Blue whale",
    sizeM: 25,
    dimension: "length",
    category: "Animals",
    color: "#3B6E8F",
    path: "M4 53 C4 45 14 39 28 37 C44 35 60 37 72 42 L80 45 L86 36 L88 45 L97 43 L91 51 L97 59 L88 57 L86 66 L80 57 L72 60 C60 67 44 69 28 67 C14 65 4 61 4 53 Z M58 37 L63 27 L67 37 Z M38 66 L32 76 L28 74 L34 64 Z",
  },
  {
    id: "humpback-whale",
    name: "Humpback whale",
    sizeM: 16,
    dimension: "length",
    category: "Animals",
    color: "#5B8DB5",
    path: "M4 52 C4 45 14 39 28 37 C42 35 58 37 70 42 L80 46 L88 37 L90 46 L97 43 L91 52 L96 60 L87 58 L85 66 L78 58 L70 61 C58 67 42 69 28 67 C14 65 4 60 4 52 Z M54 37 L58 27 L64 37 Z M30 64 L20 82 L15 79 L24 61 Z M36 66 L30 77 L26 75 L32 64 Z",
  },
  {
    id: "elephant",
    name: "African elephant",
    sizeM: 6.4,
    dimension: "length",
    category: "Animals",
    color: "#6B7280",
    path: "M16 28 C20 22 28 18 38 16 C48 14 60 16 70 20 C78 22 86 26 88 32 C90 38 88 46 86 52 L86 88 L78 88 L78 64 L70 64 L70 88 L62 88 L62 64 L50 64 L50 88 L42 88 L42 64 L38 64 L38 88 L30 88 L30 64 C32 58 30 52 26 48 L16 46 C13 41 13 33 16 28 Z M20 26 C28 20 38 22 40 30 C42 38 40 48 34 56 C30 61 24 60 21 54 C18 47 17 34 20 26 Z M12 42 C8 54 8 68 12 78 C14 84 18 86 20 81 C21 77 18 73 16 68 C13 60 13 50 16 44 Z M14 48 L7 58 L11 61 L17 52 Z M88 30 L95 34 L93 52 L89 52 L88 36 Z",
  },
  {
    id: "giraffe",
    name: "Giraffe",
    sizeM: 5.5,
    dimension: "height",
    category: "Animals",
    color: "#B45309",
    path: "M40 8 L44 2 L47 8 L50 2 L54 8 L56 10 L62 12 L60 18 L56 18 C60 28 64 38 70 46 C74 50 78 54 80 58 L84 58 L84 96 L78 96 L78 70 L72 70 L72 96 L66 96 L66 68 L48 68 L48 96 L42 96 L42 70 L36 70 L36 96 L30 96 L30 62 C32 56 36 52 40 48 C38 38 38 28 40 20 L38 14 L36 12 L40 10 Z M82 56 L88 58 L88 78 L92 84 L88 88 L84 82 L84 60 Z",
  },
  {
    id: "hippo",
    name: "Hippopotamus",
    sizeM: 4,
    dimension: "length",
    category: "Animals",
    color: "#7C6A8A",
    path: "M5 50 C5 44 8 40 14 39 L20 38 C22 32 28 28 36 28 C48 26 62 28 72 32 C80 34 88 38 90 44 C92 50 90 56 86 58 L86 84 L78 84 L78 64 L70 64 L70 84 L62 84 L62 64 L34 64 L34 84 L26 84 L26 64 L18 64 C12 64 5 60 5 55 Z M24 30 L27 23 L31 30 Z M33 29 L36 22 L40 29 Z M10 38 L12 34 L15 38 Z M90 42 L96 40 L96 48 L90 50 Z",
  },
  {
    id: "polar-bear",
    name: "Polar bear",
    sizeM: 2.8,
    dimension: "length",
    category: "Animals",
    color: "#9CA3AF",
    path: "M14 36 C16 30 20 27 26 26 C30 22 38 20 48 20 C58 21 68 24 76 28 C82 30 88 34 90 40 C92 46 90 52 86 54 L86 86 L78 86 L78 64 L70 64 L70 86 L62 86 L62 64 L34 64 L34 86 L26 86 L26 64 L18 64 C12 64 8 60 6 54 C5 51 5 47 6 44 L5 40 C5 37 8 35 11 35 Z M18 28 L20 19 L27 23 L25 30 Z M3 42 C2 47 4 54 9 57 L13 53 L12 44 Z M90 38 L96 36 L96 44 L90 46 Z",
  },
  {
    id: "lion",
    name: "Lion",
    sizeM: 2.4,
    dimension: "length",
    category: "Animals",
    color: "#A16207",
    path: "M20 26 C24 22 30 22 32 26 C36 24 40 28 38 32 C42 34 42 40 38 42 C40 46 36 50 32 48 C30 52 24 52 22 48 C16 50 10 46 12 42 C8 40 8 34 12 32 C10 28 14 24 20 26 Z M34 38 C40 32 52 30 62 32 C72 34 82 38 86 44 C88 50 86 56 82 58 L82 86 L74 86 L74 64 L66 64 L66 86 L58 86 L58 64 L44 64 L44 86 L36 86 L36 62 C34 56 32 48 34 38 Z M85 44 C90 40 95 40 96 44 C97 48 95 52 93 55 L96 58 L93 63 L89 60 L90 54 C90 50 88 47 85 47 Z",
  },
  {
    id: "tiger",
    name: "Bengal tiger",
    sizeM: 2.9,
    dimension: "length",
    category: "Animals",
    color: "#C2410C",
    path: "M10 42 C10 36 14 32 20 32 C22 28 26 25 32 24 C38 22 46 22 54 24 C62 26 70 29 76 32 C82 34 88 38 90 43 C92 49 90 55 86 57 L86 86 L78 86 L78 64 L70 64 L70 86 L62 86 L62 64 L34 64 L34 86 L26 86 L26 64 L18 64 C12 64 8 60 6 54 C5 50 6 46 10 42 Z M16 32 L17 22 L24 27 L22 33 Z M26 29 L28 19 L35 24 L33 31 Z M4 44 C3 48 5 54 9 56 L13 52 L12 44 Z M88 42 L94 32 L97 35 L94 48 C93 54 90 58 87 57 L88 52 C90 50 91 46 90 42 Z",
  },
  {
    id: "horse",
    name: "Horse",
    sizeM: 2.4,
    dimension: "length",
    category: "Animals",
    color: "#92400E",
    path: "M8 24 L12 14 L16 10 L18 14 L22 12 L24 18 L28 22 C32 28 36 36 40 42 L44 44 C54 42 66 44 74 48 C80 50 86 54 86 60 L86 88 L78 88 L78 64 L70 64 L70 88 L62 88 L62 64 L36 64 L36 88 L28 88 L28 64 L20 64 L20 88 L12 88 L12 62 C10 56 10 50 12 46 L16 42 C14 36 12 30 12 26 Z M26 20 C30 26 34 34 38 42 L34 44 C30 36 26 28 22 22 Z M86 52 C92 54 94 60 92 68 C90 76 88 82 84 86 L80 84 C84 78 86 70 85 62 C84 58 84 54 86 52 Z",
  },
  {
    id: "kangaroo",
    name: "Kangaroo",
    sizeM: 1.6,
    dimension: "height",
    category: "Animals",
    color: "#B45309",
    path: "M44 8 L47 2 L50 8 L52 2 L55 8 L57 12 L56 20 L58 28 C62 34 66 42 66 50 C74 56 82 66 86 76 L88 86 L82 88 L78 80 C72 72 66 64 62 58 L62 66 C64 72 66 78 64 84 L68 90 L68 96 L44 96 L44 88 L48 84 L46 74 L42 74 L42 96 L30 96 L30 90 L34 86 L34 78 C30 76 28 72 30 68 L36 60 L38 50 C38 42 40 36 44 32 L44 20 L42 20 L40 14 Z M46 44 L54 50 L52 56 L45 52 Z",
  },
  {
    id: "ostrich",
    name: "Ostrich",
    sizeM: 2.1,
    dimension: "height",
    category: "Animals",
    color: "#4B5563",
    path: "M46 6 L50 3 L54 6 L58 8 L62 10 L58 13 L55 13 L55 30 C54 38 56 44 60 48 C66 52 70 58 70 66 C70 74 66 80 60 82 L60 96 L54 96 L54 84 L50 84 L50 96 L44 96 L44 82 C38 80 34 74 34 66 C34 58 38 52 44 48 C46 44 47 38 46 30 L46 13 L43 13 L40 10 L44 8 Z M52 94 L60 96 L60 92 L54 90 Z M44 94 L36 96 L36 92 L42 90 Z",
  },
  {
    id: "penguin",
    name: "Emperor penguin",
    sizeM: 1.15,
    dimension: "height",
    category: "Animals",
    color: "#94A3B8",
    path: "M50 4 C59 4 64 13 64 26 C64 34 66 42 67 52 L68 66 L66 70 L66 80 L70 86 L68 92 L63 90 L61 96 L39 96 L37 90 L32 92 L30 86 L34 80 L34 70 L32 66 L33 52 C34 42 36 34 36 26 C36 13 41 4 50 4 Z M62 13 L70 16 L62 20 Z M34 50 C30 56 28 64 29 72 L24 74 C22 66 24 56 29 48 Z M66 50 C70 56 72 64 71 72 L76 74 C78 66 76 56 71 48 Z",
  },
  {
    id: "eagle",
    name: "Golden eagle",
    sizeM: 2.3,
    dimension: "wingspan",
    category: "Animals",
    color: "#374151",
    path: "M2 40 C14 34 28 34 40 38 L44 40 L47 32 L50 28 L53 32 L56 40 L60 38 C72 34 86 34 98 40 L94 46 L96 50 L88 52 L90 56 L80 58 L82 62 L70 60 L68 64 L58 58 L56 62 L58 72 L54 74 L52 68 L50 74 L48 68 L46 74 L44 72 L46 62 L44 58 L34 64 L32 60 L20 62 L22 58 L12 56 L14 52 L6 50 L8 46 Z",
  },
  {
    id: "shark",
    name: "Great white shark",
    sizeM: 6,
    dimension: "length",
    category: "Animals",
    color: "#64748B",
    path: "M4 52 C4 46 14 42 28 40 C40 39 52 40 64 43 L76 47 L86 36 L88 46 L96 42 L90 51 L95 59 L87 57 L86 66 L76 57 C64 64 48 67 32 66 C18 65 4 60 4 52 Z M46 40 L52 28 L60 40 Z M36 64 L30 76 L26 74 L32 62 Z M62 64 L60 72 L57 71 L58 63 Z",
  },
  {
    id: "manta-ray",
    name: "Manta ray",
    sizeM: 7,
    dimension: "wingspan",
    category: "Animals",
    color: "#7C8DA6",
    path: "M2 52 C14 44 30 40 44 42 L48 38 L50 34 L52 38 L56 42 C70 40 86 44 98 52 C86 58 70 62 56 60 L52 62 L50 68 L48 62 L44 60 C30 62 14 58 2 52 Z M49 60 L51 60 L53 96 L47 96 Z",
  },
  {
    id: "octopus",
    name: "Common octopus",
    sizeM: 1,
    dimension: "length",
    category: "Animals",
    color: "#9D174D",
    path: "M50 8 C64 8 72 20 72 34 C72 42 70 47 66 50 L70 58 C74 66 74 76 70 84 L64 82 C67 76 67 68 64 60 L62 52 L60 64 C60 74 58 84 54 90 L48 88 C50 82 51 74 51 66 L50 56 L49 66 C49 74 48 82 46 88 L40 90 C36 84 34 74 34 64 L32 52 L30 60 C27 68 27 76 30 82 L24 84 C20 76 20 66 24 58 L28 50 C24 47 22 42 22 34 C22 20 36 8 50 8 Z M26 40 C20 44 18 52 20 60 L14 58 C12 50 16 40 24 36 Z M74 40 C80 44 82 52 80 60 L86 58 C88 50 84 40 76 36 Z",
  },
  {
    id: "sea-turtle",
    name: "Leatherback turtle",
    sizeM: 1.8,
    dimension: "length",
    category: "Animals",
    color: "#166534",
    path: "M4 50 C4 46 8 43 12 43 L16 42 C18 34 28 28 40 27 C54 26 66 30 72 38 L80 40 L88 44 L84 50 L76 52 C72 60 60 64 48 64 C36 64 24 60 20 54 L12 54 C8 54 4 53 4 50 Z M28 62 C24 70 20 78 14 82 L10 78 C16 72 20 66 22 60 Z M68 62 L76 72 L72 76 L64 66 Z M86 44 L95 42 L95 48 L86 50 Z M2 48 C1 51 3 55 7 56 L10 52 L9 47 Z",
  },
  {
    id: "crocodile",
    name: "Saltwater crocodile",
    sizeM: 5,
    dimension: "length",
    category: "Animals",
    color: "#3F6212",
    path: "M3 50 C3 47 6 45 10 45 L18 45 C22 40 30 38 40 38 C52 38 62 40 70 43 L88 47 C92 49 95 51 96 53 L94 57 L86 57 C76 59 66 61 56 61 L48 61 L46 71 L42 71 L42 61 L26 61 L24 71 L20 71 L20 61 L12 61 C7 61 3 58 3 54 Z M12 44 L14 39 L17 44 Z M20 43 L22 38 L25 43 Z M28 38 L31 33 L34 38 Z M38 37 L41 32 L44 37 Z M48 37 L51 32 L54 37 Z M58 38 L61 33 L64 38 Z",
  },
  {
    id: "komodo-dragon",
    name: "Komodo dragon",
    sizeM: 3,
    dimension: "length",
    category: "Animals",
    color: "#8A7B52",
    path: "M4 50 C4 45 8 42 14 42 L20 42 C24 38 32 36 44 36 C56 36 66 38 74 41 L88 46 L96 49 L94 54 L86 54 C78 57 68 59 58 59 L56 59 L56 72 L50 72 L50 59 L30 59 L28 72 L22 72 L22 59 L12 59 C7 59 4 55 4 50 Z M10 42 L12 36 L15 42 Z M18 40 L20 34 L23 40 Z M4 49 L1 46 L2 50 L1 53 L4 52 Z",
  },
  {
    id: "python",
    name: "Reticulated python",
    sizeM: 6,
    dimension: "length",
    category: "Animals",
    color: "#4D7C0F",
    path: "M4 56 C10 48 18 46 26 50 C34 54 38 60 46 62 C54 64 58 60 66 54 C74 48 82 46 90 50 L98 50 L94 56 L92 58 C84 54 76 56 68 62 C60 68 56 72 48 72 C40 72 36 68 28 62 C20 56 12 56 4 64 Z M2 52 C2 47 6 44 11 44 C15 44 18 47 18 52 C18 57 15 60 11 60 C6 60 2 57 2 52 Z",
  },
  {
    id: "giant-squid",
    name: "Giant squid",
    sizeM: 12,
    dimension: "length",
    category: "Animals",
    color: "#7C2D12",
    path: "M50 4 C58 6 62 14 62 24 C62 32 60 40 56 46 L60 50 C62 54 62 58 60 60 L64 72 C66 80 66 88 62 94 L57 92 C60 86 60 78 58 70 L56 60 L55 72 C55 80 54 88 51 94 L47 94 C48 88 49 80 49 72 L48 60 L46 70 C44 78 44 86 47 92 L42 94 C38 88 38 80 40 72 L44 60 C42 58 42 54 44 50 L48 46 C44 40 42 32 42 24 C42 14 44 6 50 4 Z M42 14 L32 10 L36 22 L44 22 Z M58 14 L68 10 L64 22 L56 22 Z M52 58 L56 76 L60 94 L56 96 L52 78 Z M48 58 L44 76 L40 94 L44 96 L48 78 Z",
  },
  {
    id: "dolphin",
    name: "Bottlenose dolphin",
    sizeM: 2.7,
    dimension: "length",
    category: "Animals",
    color: "#0E7490",
    path: "M6 54 C4 50 8 46 14 44 C22 38 34 36 46 37 C58 38 68 41 76 45 L84 40 L86 47 L95 45 L89 52 L95 59 L86 57 L84 64 L76 57 C68 64 54 68 40 67 C26 66 12 62 6 58 Z M48 37 C50 30 54 26 58 25 L58 30 C56 33 54 35 54 38 Z M34 64 L28 74 L24 72 L30 62 Z M7 50 L2 48 L3 54 L7 55 Z",
  },
  {
    id: "orca",
    name: "Orca",
    sizeM: 8,
    dimension: "length",
    category: "Animals",
    color: "#475569",
    path: "M4 52 C4 46 12 42 26 40 C40 38 56 39 68 43 L78 47 L86 38 L88 47 L96 44 L90 52 L95 59 L87 57 L85 65 L76 58 C64 65 48 67 32 66 C18 65 4 60 4 52 Z M47 39 L49 22 L55 24 L54 40 Z M34 64 L28 74 L24 72 L30 62 Z",
  },
  {
    id: "gorilla",
    name: "Gorilla",
    sizeM: 1.7,
    dimension: "height",
    category: "Animals",
    color: "#78716C",
    path: "M42 8 C46 4 54 4 58 8 C60 12 60 16 58 20 L62 24 C68 26 72 32 72 40 L74 52 L78 58 L76 66 L70 64 L68 56 L66 62 L66 96 L58 96 L58 72 L54 72 L54 96 L46 96 L46 72 L42 72 L42 96 L34 96 L34 62 L32 56 L30 64 L24 66 L22 58 L26 52 L28 40 C28 32 32 26 38 24 L42 20 C40 16 40 12 42 8 Z M46 6 L50 2 L54 6 Z",
  },
  {
    id: "cat",
    name: "Domestic cat",
    sizeM: 0.46,
    dimension: "length",
    category: "Animals",
    color: "#57534E",
    path: "M10 50 C10 44 14 40 20 40 C22 35 26 31 32 30 C38 28 46 28 54 30 C62 32 70 36 76 40 L78 46 L78 86 L70 86 L70 64 L62 64 L62 86 L54 86 L54 64 L32 64 L32 86 L24 86 L24 64 L16 64 C12 64 10 60 10 56 Z M14 40 L15 29 L21 37 Z M24 36 L26 26 L32 35 Z M8 48 C6 51 7 56 10 58 L13 54 L12 48 Z M76 46 C84 38 92 36 95 41 C97 45 95 52 90 55 L88 50 C90 48 91 45 89 44 C87 43 82 45 78 48 Z",
  },
  {
    id: "dog",
    name: "Labrador dog",
    sizeM: 0.9,
    dimension: "length",
    category: "Animals",
    color: "#78350F",
    path: "M10 46 C10 40 14 36 20 36 C22 32 26 29 32 28 C38 27 46 27 54 29 C62 31 70 35 76 38 C80 40 84 44 84 48 L84 86 L76 86 L76 64 L68 64 L68 86 L60 86 L60 64 L36 64 L36 86 L28 86 L28 64 L24 64 L24 86 L16 86 L16 62 C12 60 10 56 10 52 Z M18 36 C16 42 16 48 18 54 L24 52 C23 46 23 40 24 36 Z M6 46 C4 50 6 56 10 58 L14 54 L13 46 Z M83 44 C88 36 94 36 96 41 C97 46 93 53 89 55 L87 50 C89 48 90 45 88 44 C86 43 84 44 83 46 Z",
  },
  {
    id: "rabbit",
    name: "Rabbit",
    sizeM: 0.4,
    dimension: "length",
    category: "Animals",
    color: "#78716C",
    path: "M12 52 C12 46 16 42 22 42 C26 36 34 34 44 34 C54 34 62 38 66 44 L70 44 C74 44 76 48 76 52 L76 58 L72 58 L72 84 L64 84 L64 66 L56 66 L56 84 L48 84 L48 66 L30 66 L30 84 L22 84 L22 66 L16 66 C13 66 12 62 12 58 Z M22 40 L24 18 L28 18 L28 40 Z M30 38 L34 16 L38 17 L36 40 Z M76 48 C80 46 84 48 84 52 C84 56 80 58 76 56 Z",
  },
  {
    id: "mouse",
    name: "House mouse",
    sizeM: 0.1,
    dimension: "length",
    category: "Animals",
    color: "#71717A",
    path: "M16 52 C16 46 20 42 26 42 C30 36 38 34 46 35 C54 36 60 40 62 46 C64 52 62 58 58 60 L58 84 L52 84 L52 66 L46 66 L46 84 L40 84 L40 66 L28 66 L28 84 L22 84 L22 64 C18 63 16 58 16 52 Z M26 40 C24 34 28 28 33 29 C37 30 38 36 36 41 Z M38 36 C37 30 41 25 45 26 C49 27 50 33 48 38 Z M14 50 C10 52 8 56 12 58 L16 56 L16 50 Z M60 50 C70 48 80 50 88 54 L96 52 L96 56 L88 58 C80 56 70 55 60 56 Z",
  },
  {
    id: "ant",
    name: "Ant",
    sizeM: 0.005,
    dimension: "length",
    category: "Animals",
    color: "#A8A29E",
    path: "M6 50 C6 46 10 43 15 43 C20 43 23 46 23 50 C23 54 20 57 15 57 C10 57 6 54 6 50 Z M20 49 L28 49 L28 53 L20 53 Z M28 48 C28 44 33 41 38 41 C43 41 47 44 47 48 C47 52 43 55 38 55 C33 55 28 52 28 48 Z M44 48 L54 48 L54 52 L44 52 Z M54 46 C54 40 62 36 72 36 C82 36 90 40 90 46 C90 52 82 56 72 56 C62 56 54 52 54 46 Z M32 54 L28 66 L24 74 L22 72 L26 64 L30 52 Z M38 55 L38 68 L36 76 L34 74 L36 66 L36 54 Z M44 54 L48 66 L52 74 L50 76 L46 68 L42 56 Z M12 44 L8 34 L14 30 L16 32 L11 36 L14 45 Z M16 43 L18 33 L24 30 L25 33 L20 36 L18 44 Z M6 50 L2 48 L3 53 L6 53 Z",
  },
  {
    id: "white-rhino",
    name: "White rhinoceros",
    sizeM: 3.8,
    dimension: "length",
    category: "Animals",
    color: "#7C7A6E",
    path: "M14 40 C16 34 22 30 30 29 C38 27 50 27 60 29 C70 31 78 34 82 38 L84 44 L84 86 L76 86 L76 64 L68 64 L68 86 L60 86 L60 64 L36 64 L36 86 L28 86 L28 64 L20 64 C14 64 10 60 10 54 C10 50 11 44 14 40 Z M8 38 L14 26 L18 38 Z M16 36 L20 28 L23 38 Z M26 30 L30 24 L33 31 Z M84 42 L92 44 L90 52 L84 50 Z",
  },
  {
    id: "grey-wolf",
    name: "Grey wolf",
    sizeM: 1.6,
    dimension: "length",
    category: "Animals",
    color: "#6B7280",
    path: "M12 44 C12 38 16 34 22 34 C24 30 28 27 34 26 C40 25 48 25 56 27 C64 29 72 32 78 36 C82 38 86 42 86 46 L86 86 L78 86 L78 64 L70 64 L70 86 L62 86 L62 64 L36 64 L36 86 L28 86 L28 64 L24 64 L24 86 L16 86 L16 60 C13 58 12 52 12 44 Z M20 34 L21 24 L27 31 Z M30 30 L32 20 L38 28 Z M8 44 C6 48 8 54 12 56 L16 52 L15 44 Z M86 44 C92 36 96 36 97 42 C98 48 94 56 88 58 L86 52 C88 50 89 47 88 44 Z",
  },
  {
    id: "cheetah",
    name: "Cheetah",
    sizeM: 1.5,
    dimension: "length",
    category: "Animals",
    color: "#D97706",
    path: "M10 46 C10 40 14 36 20 36 C22 31 26 28 32 27 C38 25 46 25 54 27 C62 29 70 32 76 36 C80 38 84 42 84 46 L84 88 L76 88 L76 64 L68 64 L68 88 L60 88 L60 64 L34 64 L34 88 L26 88 L26 64 L18 64 C13 64 10 60 10 56 Z M18 36 L19 26 L25 33 Z M28 32 L30 22 L36 30 Z M6 46 C4 50 6 56 10 58 L14 54 L13 46 Z M84 44 C90 38 96 40 96 46 C96 52 92 58 86 60 L84 54 C86 52 87 48 86 44 Z",
  },
  {
    id: "brown-bear",
    name: "Brown bear",
    sizeM: 2.4,
    dimension: "length",
    category: "Animals",
    color: "#78350F",
    path: "M12 38 C14 32 18 29 24 28 C28 22 36 20 46 20 C56 21 66 24 74 28 C80 30 86 34 88 40 C90 46 88 52 84 54 L84 86 L76 86 L76 64 L68 64 L68 86 L60 86 L60 64 L32 64 L32 86 L24 86 L24 64 L16 64 C10 64 6 60 5 54 C4 50 5 46 8 42 Z M30 24 C36 16 46 14 54 18 C50 20 44 22 40 26 Z M16 30 L18 21 L25 25 L23 32 Z M2 42 C1 47 3 54 8 57 L12 53 L11 44 Z M88 38 L94 36 L94 44 L88 46 Z",
  },
  {
    id: "giant-panda",
    name: "Giant panda",
    sizeM: 1.5,
    dimension: "length",
    category: "Animals",
    color: "#E5E7EB",
    path: "M50 6 C60 6 66 14 66 24 C66 30 64 34 62 38 L66 44 C72 50 74 60 72 70 C70 80 64 88 56 92 L44 92 C36 88 30 80 28 70 C26 60 28 50 34 44 L38 38 C36 34 34 30 34 24 C34 14 40 6 50 6 Z M36 10 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M50 10 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M30 52 C26 60 26 70 30 78 L36 76 C34 68 34 60 36 54 Z M70 52 C74 60 74 70 70 78 L64 76 C66 68 66 60 64 54 Z",
  },
  {
    id: "koala",
    name: "Koala",
    sizeM: 0.8,
    dimension: "length",
    category: "Animals",
    color: "#9CA3AF",
    path: "M10 70 L90 70 L90 76 L10 76 Z M50 8 C58 8 64 16 64 26 C64 32 62 36 60 40 C66 46 68 56 66 64 C64 70 60 72 56 72 L44 72 C40 72 36 70 34 64 C32 56 34 46 40 40 C38 36 36 32 36 26 C36 16 42 8 50 8 Z M34 12 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z M50 12 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z M38 56 L34 70 L40 70 L42 58 Z M62 56 L66 70 L60 70 L58 58 Z",
  },
  {
    id: "sloth",
    name: "Sloth",
    sizeM: 0.6,
    dimension: "length",
    category: "Animals",
    color: "#A16207",
    path: "M4 8 L96 8 L96 14 L4 14 Z M38 14 L40 30 L46 30 L44 14 Z M56 14 L54 30 L60 30 L62 14 Z M40 28 C48 24 56 24 62 30 C68 36 70 46 68 56 C66 66 60 72 52 72 C44 72 38 66 36 56 C34 46 34 34 40 28 Z M44 70 L42 82 L48 82 L50 72 Z M56 70 L58 82 L52 82 L50 72 Z M36 56 L28 62 L30 66 L38 62 Z",
  },
  {
    id: "red-deer",
    name: "Red deer",
    sizeM: 2,
    dimension: "length",
    category: "Animals",
    color: "#92400E",
    path: "M10 44 C10 38 14 34 20 34 C22 30 26 27 32 26 C38 24 46 24 54 26 C62 28 70 31 76 34 C80 36 84 40 84 44 L84 88 L76 88 L76 64 L68 64 L68 88 L60 88 L60 64 L34 64 L34 88 L26 88 L26 64 L18 64 C13 64 10 60 10 56 Z M20 34 L16 20 L22 12 L26 18 L30 26 L34 28 L32 36 Z M18 14 L14 4 L17 3 L20 12 Z M22 10 L22 2 L25 2 L25 11 Z M26 12 L30 4 L32 6 L28 14 Z M84 42 L90 40 L90 48 L84 50 Z",
  },
  {
    id: "american-bison",
    name: "American bison",
    sizeM: 3.5,
    dimension: "length",
    category: "Animals",
    color: "#57534E",
    path: "M10 44 C10 38 14 34 20 33 C22 26 28 20 38 18 C48 16 60 18 70 22 C78 25 86 29 88 35 C90 41 88 47 86 50 L86 86 L78 86 L78 64 L70 64 L70 86 L62 86 L62 64 L34 64 L34 86 L26 86 L26 64 L18 64 C12 64 10 60 10 54 Z M24 28 C28 18 38 12 50 12 C58 12 64 16 66 22 C58 18 48 18 40 22 C34 25 28 27 24 28 Z M12 36 L8 28 L13 30 L15 36 Z M20 32 L18 24 L23 27 L24 33 Z M12 48 L10 58 L14 58 L15 50 Z M88 38 L94 44 L92 54 L88 52 L88 44 Z",
  },
  {
    id: "dromedary-camel",
    name: "Dromedary camel",
    sizeM: 3,
    dimension: "length",
    category: "Animals",
    color: "#B45309",
    path: "M8 30 L12 20 L16 16 L19 20 L23 18 L25 24 L29 28 C33 34 37 40 41 44 L45 46 C55 44 67 46 75 50 C81 52 87 56 87 62 L87 88 L79 88 L79 64 L71 64 L71 88 L63 88 L63 64 L37 64 L37 88 L29 88 L29 64 L21 64 L21 88 L13 88 L13 62 C11 56 11 50 13 46 L17 42 C15 38 13 34 13 30 Z M44 46 C50 34 62 32 70 40 C64 40 56 42 50 46 Z M87 54 C93 56 95 62 93 70 C91 78 89 84 85 88 L81 86 C85 80 87 72 86 64 C85 60 85 56 87 54 Z",
  },
  {
    id: "wandering-albatross",
    name: "Wandering albatross",
    sizeM: 3.5,
    dimension: "wingspan",
    category: "Animals",
    color: "#E2E8F0",
    path: "M2 44 C16 40 30 40 42 43 L46 40 L49 34 L51 34 L53 40 L58 43 C70 40 84 40 98 44 L94 48 L96 52 L88 54 L90 58 L80 60 L82 63 L72 61 L70 64 L60 59 L58 63 L60 72 L56 74 L54 68 L51 74 L49 68 L47 74 L45 68 L43 72 L41 63 L39 59 L30 64 L28 61 L18 63 L20 60 L10 58 L12 54 L4 52 L6 48 Z M48 34 L50 28 L52 34 Z",
  },
  {
    id: "andean-condor",
    name: "Andean condor",
    sizeM: 3.2,
    dimension: "wingspan",
    category: "Animals",
    color: "#1F2937",
    path: "M2 42 C12 36 26 36 38 40 L44 42 L47 34 L50 30 L53 34 L56 42 L62 40 C74 36 88 36 98 42 L92 46 L95 50 L86 52 L89 56 L80 58 L82 62 L72 60 L70 64 L60 58 L58 62 L60 72 L56 74 L54 68 L52 74 L50 68 L48 74 L46 68 L44 72 L42 62 L40 58 L30 64 L28 60 L18 62 L20 58 L11 56 L14 52 L5 50 L8 46 Z",
  },
  {
    id: "mute-swan",
    name: "Mute swan",
    sizeM: 2.4,
    dimension: "wingspan",
    category: "Animals",
    color: "#F8FAFC",
    path: "M2 46 C14 42 28 42 40 45 L44 44 L48 36 L52 30 L56 34 L54 42 L58 45 C70 42 84 42 98 46 L92 50 L94 54 L86 56 L88 60 L78 62 L80 65 L70 63 L68 66 L58 61 L56 65 L58 74 L54 76 L52 70 L50 76 L48 70 L46 74 L44 65 L42 61 L32 66 L30 63 L20 65 L22 62 L12 60 L14 56 L6 54 L8 50 Z",
  },
  {
    id: "flamingo",
    name: "Flamingo",
    sizeM: 1.4,
    dimension: "height",
    category: "Animals",
    color: "#F472B6",
    path: "M46 8 L50 4 L54 8 L58 10 L56 16 L52 16 L52 28 C52 36 54 42 58 46 C64 50 68 56 68 64 C68 72 64 78 58 80 L58 96 L52 96 L52 82 L48 82 L48 96 L42 96 L42 80 C36 78 32 72 32 64 C32 56 36 50 42 46 C44 42 45 36 44 28 L44 16 L41 16 L39 10 L43 8 Z M54 6 L62 8 L60 12 L54 10 Z M58 78 L70 72 L74 76 L62 84 Z M36 58 C40 66 46 70 54 70 L54 74 C44 74 36 68 34 60 Z",
  },
  {
    id: "bee-hummingbird",
    name: "Bee hummingbird",
    sizeM: 0.057,
    dimension: "length",
    category: "Animals",
    color: "#0EA5E9",
    path: "M30 44 C34 38 42 36 50 38 C58 40 62 46 60 52 C58 58 52 62 46 62 C40 62 34 58 32 52 C30 50 30 47 30 44 Z M60 48 L76 46 L76 50 L60 52 Z M44 38 L38 22 L46 24 L50 36 Z M48 36 L52 18 L58 22 L54 38 Z M30 50 L16 56 L18 60 L32 56 Z M80 40 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M84 46 L84 60 L86 60 L86 46 Z",
  },
  {
    id: "narwhal",
    name: "Narwhal",
    sizeM: 5,
    dimension: "length",
    category: "Animals",
    color: "#7DD3FC",
    path: "M10 52 C10 46 18 42 30 40 C42 38 56 39 68 43 L78 47 L86 40 L88 47 L96 44 L90 52 L95 59 L87 57 L85 65 L76 58 C64 65 48 67 32 66 C20 65 10 60 10 52 Z M10 49 L1 45 L2 53 L10 53 Z M44 39 C46 36 50 35 54 37 L54 40 L44 40 Z M34 64 L28 74 L24 72 L30 62 Z",
  },
  {
    id: "sperm-whale",
    name: "Sperm whale",
    sizeM: 18,
    dimension: "length",
    category: "Animals",
    color: "#475569",
    path: "M6 50 C6 42 12 36 22 34 C32 32 44 32 56 34 C66 36 74 39 80 43 L86 38 L88 45 L96 42 L90 51 L95 59 L87 57 L86 65 L78 59 C68 65 54 68 40 67 C26 66 12 61 6 56 Z M60 34 C62 30 66 29 68 32 L68 35 L60 35 Z M36 64 L30 74 L26 72 L32 62 Z M8 54 L22 56 L22 60 L10 60 Z",
  },
  {
    id: "walrus",
    name: "Walrus",
    sizeM: 3.5,
    dimension: "length",
    category: "Animals",
    color: "#A16207",
    path: "M8 52 C8 44 14 38 24 36 C34 34 48 34 60 36 C70 38 78 41 84 45 L88 48 L88 54 L84 58 C76 63 64 66 52 66 C40 66 26 64 16 60 C10 58 8 56 8 52 Z M12 54 L10 66 L14 66 L15 56 Z M18 56 L17 68 L21 68 L22 57 Z M6 48 C4 52 5 58 9 60 L12 56 L11 48 Z M30 64 L26 76 L32 78 L36 66 Z M76 60 L86 70 L82 74 L72 64 Z M86 48 L94 46 L94 52 L86 54 Z",
  },
  {
    id: "manatee",
    name: "Manatee",
    sizeM: 3,
    dimension: "length",
    category: "Animals",
    color: "#78716C",
    path: "M6 50 C6 42 14 36 26 34 C38 32 52 33 64 36 C74 38 82 42 86 47 L86 53 C82 58 74 62 64 64 C52 66 38 66 26 64 C14 62 6 58 6 50 Z M86 46 L96 42 L96 58 L86 54 Z M30 62 L24 74 L20 72 L26 60 Z M4 48 C2 51 3 56 6 58 L10 54 L9 48 Z",
  },
  {
    id: "swordfish",
    name: "Swordfish",
    sizeM: 3,
    dimension: "length",
    category: "Animals",
    color: "#0369A1",
    path: "M30 50 C30 44 38 40 50 40 C60 40 68 43 74 46 L84 40 L86 47 L96 44 L90 52 L96 59 L86 57 L84 64 L74 58 C66 64 54 66 42 65 C34 64 30 60 30 54 Z M30 48 L4 44 L4 52 L30 52 Z M48 40 L52 26 L60 30 L58 40 Z M44 62 L38 72 L34 70 L40 60 Z",
  },

  /* ---------------- Dinosaurs ---------------- */
  {
    id: "t-rex",
    name: "Tyrannosaurus rex",
    sizeM: 12,
    dimension: "length",
    category: "Dinosaurs",
    color: "#365314",
    path: "M4 36 C4 31 8 29 13 29 L24 28 C26 28 28 30 29 32 C31 36 33 40 36 40 C40 34 44 26 51 21 C57 18 63 21 69 26 C75 31 83 36 91 41 L97 45 L94 51 L87 52 C79 54 71 56 63 57 L61 57 L61 88 L51 88 L51 64 L45 64 L45 88 L35 88 L35 62 C30 60 27 56 26 50 L25 47 L12 45 C7 44 4 41 4 36 Z M6 51 L25 53 L23 61 L10 59 C7 57 5 54 6 51 Z M14 29 L17 25 L20 29 Z M32 58 L38 64 L36 68 L30 62 Z M35 86 L27 92 L27 95 L45 95 L45 86 Z M51 86 L43 92 L43 95 L63 95 L63 86 Z",
  },
  {
    id: "brachiosaurus",
    name: "Brachiosaurus",
    sizeM: 25,
    dimension: "length",
    category: "Dinosaurs",
    color: "#4D7C0F",
    path: "M22 50 C24 42 26 30 30 18 L34 8 L38 6 L42 10 L40 16 L44 20 L40 26 L38 36 L38 50 L64 50 C72 50 78 54 80 60 L80 88 L72 88 L72 64 L64 64 L64 88 L56 88 L56 64 L40 64 L40 88 L32 88 L32 64 L24 64 L24 88 L16 88 L16 64 C12 64 10 60 10 56 C10 54 14 52 18 52 Z M36 8 L38 4 L40 8 Z M78 54 L92 46 L96 50 L94 56 L80 62 Z",
  },
  {
    id: "triceratops",
    name: "Triceratops",
    sizeM: 9,
    dimension: "length",
    category: "Dinosaurs",
    color: "#57534E",
    path: "M10 46 C10 40 14 36 20 36 L24 36 C28 30 36 28 46 28 C56 28 64 32 68 38 L76 38 C82 38 86 42 86 48 L86 54 L82 54 L82 86 L74 86 L74 64 L66 64 L66 86 L58 86 L58 64 L38 64 L38 86 L30 86 L30 64 L22 64 L22 86 L14 86 L14 58 C11 56 10 52 10 46 Z M22 34 C18 22 24 10 36 8 C46 6 54 12 54 22 C54 30 48 36 40 38 C34 39 26 38 22 34 Z M50 12 L54 7 L56 13 Z M55 18 L59 15 L59 21 Z M53 26 L57 24 L56 29 Z M12 34 L9 20 L16 30 Z M17 32 L16 18 L21 29 Z M9 42 L5 30 L12 40 Z M10 46 L4 48 L7 54 L11 52 Z M86 42 L95 38 L97 44 L87 51 Z",
  },
  {
    id: "velociraptor",
    name: "Velociraptor",
    sizeM: 2,
    dimension: "length",
    category: "Dinosaurs",
    color: "#7C2D12",
    path: "M8 26 C8 22 12 19 16 19 L20 19 C22 24 24 30 26 36 L30 42 C38 40 48 40 56 42 L60 44 L60 88 L52 88 L52 62 L44 62 L44 88 L36 88 L36 60 C30 58 24 54 20 48 L14 46 C10 45 8 42 8 38 Z M8 28 L3 30 L6 35 L9 33 Z M56 42 L80 34 L96 34 L96 40 L80 42 L58 48 Z M30 46 L36 52 L34 56 L28 52 Z M34 86 L28 92 L28 95 L44 95 L44 86 Z M50 86 L44 92 L44 95 L60 95 L60 86 Z",
  },
  {
    id: "stegosaurus",
    name: "Stegosaurus",
    sizeM: 9,
    dimension: "length",
    category: "Dinosaurs",
    color: "#65A30D",
    path: "M10 46 C10 40 14 36 20 36 L24 36 C28 30 36 28 46 28 C56 28 64 32 68 38 L76 38 C82 38 86 42 86 48 L86 54 L82 54 L82 86 L74 86 L74 64 L66 64 L66 86 L58 86 L58 64 L38 64 L38 86 L30 86 L30 64 L22 64 L22 86 L14 86 L14 58 C11 56 10 52 10 46 Z M30 28 L34 16 L40 26 Z M42 27 L47 12 L53 26 Z M56 28 L61 16 L66 28 Z M86 44 L96 40 L94 48 L86 50 Z M88 50 L97 50 L95 57 L87 55 Z M8 44 C6 48 8 54 12 56 L15 52 L14 44 Z",
  },
  {
    id: "diplodocus",
    name: "Diplodocus",
    sizeM: 27,
    dimension: "length",
    category: "Dinosaurs",
    color: "#84CC16",
    path: "M24 52 C26 44 28 32 32 20 L36 10 L40 8 L44 12 L42 18 L46 22 L42 28 L40 38 L40 52 L66 52 C74 52 80 56 82 62 L82 88 L74 88 L74 64 L66 64 L66 88 L58 88 L58 64 L42 64 L42 88 L34 88 L34 64 L26 64 L26 88 L18 88 L18 64 C14 64 12 60 12 56 C12 54 16 52 20 52 Z M80 56 L94 50 L96 54 L92 60 L82 62 Z M36 10 L34 4 L40 6 L42 10 Z",
  },
  {
    id: "spinosaurus",
    name: "Spinosaurus",
    sizeM: 15,
    dimension: "length",
    category: "Dinosaurs",
    color: "#B45309",
    path: "M6 40 C6 35 10 33 15 33 L26 32 C28 32 30 34 31 36 C33 40 35 44 38 44 C42 38 46 30 53 25 C59 22 65 25 71 30 C77 35 85 40 93 45 L97 49 L94 55 L87 56 C79 58 71 60 63 61 L61 61 L61 88 L51 88 L51 64 L45 64 L45 88 L35 88 L35 62 C30 60 27 56 26 50 L25 47 L12 45 C7 44 6 43 6 40 Z M40 30 L44 12 L50 12 L52 26 L58 10 L64 12 L62 28 L66 16 L70 20 L66 34 C58 30 48 30 40 30 Z M4 38 L1 42 L5 46 L8 42 Z M35 86 L27 92 L27 95 L45 95 L45 86 Z M51 86 L43 92 L43 95 L63 95 L63 86 Z",
  },
  {
    id: "ankylosaurus",
    name: "Ankylosaurus",
    sizeM: 8,
    dimension: "length",
    category: "Dinosaurs",
    color: "#78716C",
    path: "M8 50 C8 44 12 40 18 39 C22 34 30 32 40 32 C52 32 62 34 70 38 C76 40 82 44 84 49 L84 56 L80 56 L80 86 L72 86 L72 64 L64 64 L64 86 L56 86 L56 64 L36 64 L36 86 L28 86 L28 64 L20 64 L20 86 L12 86 L12 60 C9 58 8 54 8 50 Z M24 36 L26 29 L29 35 Z M34 33 L36 26 L39 33 Z M46 32 L48 25 L51 32 Z M58 34 L60 27 L63 34 Z M68 37 L70 30 L73 37 Z M84 48 L92 46 L96 52 L92 58 L84 56 Z M6 48 C4 52 6 58 10 60 L13 56 L12 48 Z",
  },
  {
    id: "parasaurolophus",
    name: "Parasaurolophus",
    sizeM: 10,
    dimension: "length",
    category: "Dinosaurs",
    color: "#0D9488",
    path: "M8 36 C8 32 12 30 16 30 L24 30 C26 32 28 36 30 40 C34 34 38 26 45 21 C51 18 57 21 63 26 C69 31 77 36 85 41 L93 45 L90 51 L83 52 C75 54 67 56 59 57 L57 57 L57 88 L47 88 L47 64 L41 64 L41 88 L31 88 L31 62 C26 60 23 56 22 50 L21 47 L12 45 C8 44 8 40 8 36 Z M44 22 C40 12 34 6 26 4 L24 8 C30 10 36 16 40 24 Z M88 44 L96 42 L96 48 L88 50 Z M31 86 L23 92 L23 95 L41 95 L41 86 Z M47 86 L39 92 L39 95 L59 95 L59 86 Z",
  },
  {
    id: "argentinosaurus",
    name: "Argentinosaurus",
    sizeM: 35,
    dimension: "length",
    category: "Dinosaurs",
    color: "#4D7C0F",
    path: "M20 52 C22 44 24 32 28 20 L32 10 L36 8 L40 12 L38 18 L42 22 L38 28 L36 38 L36 52 L62 52 C70 52 76 56 78 62 L78 88 L70 88 L70 64 L62 64 L62 88 L54 88 L54 64 L38 64 L38 88 L30 88 L30 64 L22 64 L22 88 L14 88 L14 64 C10 64 8 60 8 56 C8 54 12 52 16 52 Z M76 56 L92 48 L96 52 L94 58 L78 62 Z M32 10 L30 4 L36 6 L38 10 Z",
  },
  {
    id: "pteranodon",
    name: "Pteranodon",
    sizeM: 6,
    dimension: "wingspan",
    category: "Dinosaurs",
    color: "#A16207",
    path: "M2 48 C14 42 28 42 40 45 L44 42 L48 34 L50 30 L52 34 L54 40 L56 38 C58 34 62 32 66 34 L64 40 L60 44 L62 45 C74 42 88 42 98 48 L92 52 L94 56 L86 58 L88 62 L78 64 L80 67 L70 65 L68 68 L58 63 L56 67 L58 76 L54 78 L52 72 L50 78 L48 72 L46 76 L44 67 L42 63 L32 68 L30 65 L20 67 L22 64 L12 62 L14 58 L6 56 L8 52 Z M48 32 L50 24 L52 32 Z M52 30 L62 24 L60 30 L54 34 Z",
  },
  {
    id: "compsognathus",
    name: "Compsognathus",
    sizeM: 1,
    dimension: "length",
    category: "Dinosaurs",
    color: "#92400E",
    path: "M10 30 C10 26 13 24 17 24 L21 24 C23 28 25 34 27 40 L31 46 C39 44 49 44 57 46 L61 48 L61 88 L53 88 L53 62 L45 62 L45 88 L37 88 L37 60 C31 58 25 54 21 48 L15 46 C11 45 10 42 10 38 Z M57 46 L80 38 L96 38 L96 44 L80 46 L59 52 Z M10 32 L5 34 L8 39 L11 37 Z M35 86 L29 92 L29 95 L45 95 L45 86 Z M51 86 L45 92 L45 95 L61 95 L61 86 Z M31 50 L37 56 L35 60 L29 54 Z",
  },

  /* ---------------- Nature ---------------- */
  {
    id: "coast-redwood",
    name: "Coast redwood",
    sizeM: 115,
    dimension: "height",
    category: "Nature",
    color: "#65A30D",
    path: "M50 2 L55 12 L52 12 L58 24 L54 24 L60 36 L56 36 L62 50 L58 50 L64 64 L60 64 L66 78 L58 78 L58 96 L42 96 L42 78 L34 78 L40 64 L36 64 L42 50 L38 50 L44 36 L40 36 L46 24 L42 24 L48 12 L45 12 Z",
  },
  {
    id: "mount-everest",
    name: "Mount Everest",
    sizeM: 8848,
    dimension: "height",
    category: "Nature",
    color: "#94A3B8",
    path: "M4 96 L42 18 L50 6 L58 18 L96 96 Z M4 96 L22 60 L34 76 L28 96 Z",
    detail: "M42 18 L50 6 L58 18 L54 24 L50 20 L46 24 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "k2",
    name: "K2",
    sizeM: 8611,
    dimension: "height",
    category: "Nature",
    color: "#64748B",
    path: "M6 96 L46 14 L50 6 L54 14 L94 96 Z",
    detail: "M46 14 L50 6 L54 14 L52 20 L50 16 L48 20 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "kilimanjaro",
    name: "Mount Kilimanjaro",
    sizeM: 5895,
    dimension: "height",
    category: "Nature",
    color: "#78716C",
    path: "M4 96 L30 34 L38 30 L62 30 L70 34 L96 96 Z",
    detail: "M30 34 L38 30 L62 30 L70 34 L66 42 L58 38 L50 42 L42 38 L34 42 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "mont-blanc",
    name: "Mont Blanc",
    sizeM: 4808,
    dimension: "height",
    category: "Nature",
    color: "#CBD5E1",
    path: "M4 96 C20 70 32 50 42 34 C46 26 54 26 58 34 C68 50 80 70 96 96 Z",
    detail: "M42 34 C46 26 54 26 58 34 L56 40 C52 36 48 36 44 40 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "mount-fuji",
    name: "Mount Fuji",
    sizeM: 3776,
    dimension: "height",
    category: "Nature",
    color: "#7C8DA6",
    path: "M4 96 L44 20 C47 14 53 14 56 20 L96 96 Z",
    detail: "M44 20 C47 14 53 14 56 20 L60 28 C56 26 53 28 50 26 C47 28 44 26 40 28 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "ben-nevis",
    name: "Ben Nevis",
    sizeM: 1345,
    dimension: "height",
    category: "Nature",
    color: "#57534E",
    path: "M4 96 L30 48 L38 40 C44 34 52 34 56 40 L64 52 L80 66 L96 96 Z",
    detail: "M38 40 C44 34 52 34 56 40 L54 46 C50 42 46 42 42 46 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "uluru",
    name: "Uluru",
    sizeM: 348,
    dimension: "height",
    category: "Nature",
    color: "#B45309",
    path: "M8 96 L14 62 C16 54 22 50 30 50 L70 50 C78 50 84 54 86 62 L92 96 Z",
  },
  {
    id: "angel-falls",
    name: "Angel Falls",
    sizeM: 979,
    dimension: "height",
    category: "Nature",
    color: "#38BDF8",
    path: "M16 96 L20 30 L32 18 L68 18 L80 30 L84 96 Z",
    detail: "M46 18 L54 18 L52 96 L48 96 Z",
    detailColor: "#E0F2FE",
  },
  {
    id: "victoria-falls",
    name: "Victoria Falls",
    sizeM: 108,
    dimension: "height",
    category: "Nature",
    color: "#0EA5E9",
    path: "M6 96 L10 44 L16 38 L84 38 L90 44 L94 96 Z",
    detail:
      "M20 38 L26 38 L26 96 L20 96 Z M34 38 L40 38 L40 96 L34 96 Z M48 38 L54 38 L54 96 L48 96 Z M62 38 L68 38 L68 96 L62 96 Z M74 38 L80 38 L80 96 L74 96 Z",
    detailColor: "#E0F2FE",
  },
  {
    id: "niagara-falls",
    name: "Niagara Falls",
    sizeM: 51,
    dimension: "height",
    category: "Nature",
    color: "#0284C7",
    path: "M6 96 L8 52 C20 44 36 42 50 42 C64 42 80 44 92 52 L94 96 Z",
    detail:
      "M16 48 L24 46 L24 96 L16 96 Z M30 44 L38 44 L38 96 L30 96 Z M46 43 L54 43 L54 96 L46 96 Z M62 44 L70 44 L70 96 L62 96 Z M76 46 L84 48 L84 96 L76 96 Z",
    detailColor: "#E0F2FE",
  },
  {
    id: "nile",
    name: "River Nile",
    sizeM: 6650000,
    dimension: "length",
    category: "Nature",
    color: "#2563EB",
    path: "M2 40 C20 30 30 52 50 44 C70 36 80 56 98 46 L98 60 C80 70 70 50 50 58 C30 66 20 44 2 54 Z",
  },
  {
    id: "amazon-river",
    name: "Amazon River",
    sizeM: 6400000,
    dimension: "length",
    category: "Nature",
    color: "#1D4ED8",
    path: "M2 52 C22 42 32 62 52 54 C72 46 82 64 98 54 L98 68 C82 78 72 60 52 68 C32 76 22 56 2 66 Z M30 44 C36 36 44 32 52 32 L52 38 C46 38 40 41 36 48 Z M66 60 C72 68 78 74 86 76 L84 82 C76 80 68 72 62 64 Z",
  },
  {
    id: "danube",
    name: "River Danube",
    sizeM: 2850000,
    dimension: "length",
    category: "Nature",
    color: "#3B82F6",
    path: "M2 46 C24 38 34 56 54 48 C74 40 84 58 98 50 L98 62 C84 70 74 52 54 60 C34 68 24 50 2 58 Z",
  },
  {
    id: "thames",
    name: "River Thames",
    sizeM: 346000,
    dimension: "length",
    category: "Nature",
    color: "#60A5FA",
    path: "M2 44 C18 36 28 56 44 50 C60 44 70 62 86 54 L98 50 L98 62 L86 66 C70 74 60 56 44 62 C28 68 18 48 2 56 Z",
  },
  {
    id: "english-channel",
    name: "English Channel",
    sizeM: 34000,
    dimension: "length",
    category: "Nature",
    color: "#38BDF8",
    path: "M2 38 C22 32 34 48 54 42 C74 36 86 50 98 44 L98 58 C86 64 74 50 54 56 C34 62 22 46 2 52 Z M40 40 L60 40 L56 48 L44 48 Z M48 40 L48 34 L50 34 L50 40 Z",
  },
  {
    id: "lake-baikal",
    name: "Lake Baikal",
    sizeM: 636000,
    dimension: "length",
    category: "Nature",
    color: "#0E7490",
    path: "M30 6 C44 10 58 22 68 38 C78 54 82 72 78 90 L70 94 C74 76 70 56 58 40 C46 24 34 14 22 12 Z",
  },
  {
    id: "great-barrier-reef",
    name: "Great Barrier Reef",
    sizeM: 2300000,
    dimension: "length",
    category: "Nature",
    color: "#2DD4BF",
    path: "M2 52 C14 44 22 58 34 52 C44 47 52 60 64 54 C74 49 84 60 98 54 L98 66 C84 72 74 61 64 66 C52 72 44 59 34 64 C22 70 14 56 2 64 Z M18 50 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M46 52 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M74 52 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z",
  },
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    sizeM: 446000,
    dimension: "length",
    category: "Nature",
    color: "#C2410C",
    path: "M2 96 L6 40 L20 36 L26 52 L34 48 L38 70 L46 66 L50 96 Z M98 96 L94 40 L80 36 L74 52 L66 48 L62 70 L54 66 L50 96 Z",
    detail: "M48 78 L52 78 L52 96 L48 96 Z",
    detailColor: "#38BDF8",
  },

  /* ---------------- Vehicles ---------------- */
  {
    id: "boeing-747",
    name: "Boeing 747",
    sizeM: 70.6,
    dimension: "length",
    category: "Vehicles",
    color: "#1E40AF",
    path: "M4 52 C4 48 8 46 14 46 L18 46 C20 42 26 40 32 40 L44 40 C46 40 48 42 50 44 L78 44 C86 44 92 48 92 52 C92 56 88 58 82 58 L80 58 L80 62 L74 62 L74 58 L58 58 L56 66 L50 66 L50 58 L30 58 L28 64 L22 64 L22 58 L10 58 C6 58 4 56 4 52 Z M80 44 L88 24 L92 26 L88 44 Z M34 58 L50 80 L44 82 L30 60 Z M38 64 L44 64 L44 68 L38 68 Z M44 72 L50 72 L50 76 L44 76 Z M84 52 L94 48 L94 52 L84 56 Z",
  },
  {
    id: "airbus-a380",
    name: "Airbus A380",
    sizeM: 73,
    dimension: "length",
    category: "Vehicles",
    color: "#38BDF8",
    path: "M4 54 C4 50 8 48 14 48 L18 48 C20 42 26 38 34 38 L44 38 C46 38 48 40 50 42 L78 42 C86 42 92 46 92 50 C92 54 88 56 82 56 L80 56 L80 60 L74 60 L74 56 L58 56 L56 64 L50 64 L50 56 L30 56 L28 62 L22 62 L22 56 L10 56 C6 56 4 55 4 54 Z M34 38 C36 32 42 30 50 30 C58 30 64 32 66 38 L66 40 L34 40 Z M78 42 L86 18 L92 20 L90 42 Z M34 56 L52 80 L46 82 L28 58 Z M84 50 L94 46 L94 50 L84 54 Z",
  },
  {
    id: "cruise-ship",
    name: "Cruise ship",
    sizeM: 362,
    dimension: "length",
    category: "Vehicles",
    color: "#0C4A6E",
    path: "M6 60 L10 72 C14 78 22 80 32 80 L68 80 C78 80 86 78 90 72 L94 60 L92 60 L92 54 L88 54 L88 48 L84 48 L84 42 L80 42 L80 36 L24 36 L24 42 L20 42 L20 48 L16 48 L16 54 L12 54 L12 60 Z M38 36 L40 26 L46 26 L46 36 Z M56 36 L58 26 L64 26 L64 36 Z M22 36 L22 30 L28 30 L28 36 Z M50 36 L51 28 L52 36 Z",
  },
  {
    id: "aircraft-carrier",
    name: "Aircraft carrier",
    sizeM: 333,
    dimension: "length",
    category: "Vehicles",
    color: "#334155",
    path: "M4 54 L8 68 C12 74 20 76 30 76 L70 76 C80 76 88 74 92 68 L96 54 L94 54 L94 50 L6 50 L6 54 Z M62 50 L62 36 L74 36 L74 42 L78 42 L78 50 Z M66 36 L67 28 L68 36 Z M72 36 L73 30 L74 36 Z M16 50 L22 44 L26 44 L24 50 Z M30 50 L36 44 L40 44 L38 50 Z M44 50 L50 44 L54 44 L52 50 Z",
  },
  {
    id: "school-bus",
    name: "School bus",
    sizeM: 10.7,
    dimension: "length",
    category: "Vehicles",
    color: "#EAB308",
    path: "M8 42 L12 30 L84 30 C90 30 94 34 94 40 L94 66 L88 66 L88 62 L84 62 L84 70 L76 70 L76 62 L28 62 L28 70 L20 70 L20 62 L12 62 L12 66 L8 66 Z M16 66 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z M72 66 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z",
  },
  {
    id: "articulated-lorry",
    name: "Articulated lorry",
    sizeM: 16.5,
    dimension: "length",
    category: "Vehicles",
    color: "#FB923C",
    path: "M26 30 L94 30 L94 62 L26 62 Z M6 44 C6 40 10 38 14 38 L26 38 L26 62 L20 62 L20 58 L16 58 L16 66 L8 66 L8 58 L6 58 Z M14 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M70 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M82 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z",
  },
  {
    id: "car",
    name: "Family car",
    sizeM: 4.7,
    dimension: "length",
    category: "Vehicles",
    color: "#B91C1C",
    path: "M6 62 C6 58 10 56 14 56 L20 56 C22 50 28 44 36 42 C40 40 46 38 52 38 C58 38 64 40 68 44 L76 48 C82 50 86 54 86 60 L86 64 L80 64 L80 60 L76 60 L76 68 L68 68 L68 60 L32 60 L32 68 L24 68 L24 60 L14 60 L14 64 L6 64 Z M22 64 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M66 64 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z",
  },
  {
    id: "bicycle",
    name: "Bicycle",
    sizeM: 1.8,
    dimension: "length",
    category: "Vehicles",
    color: "#94A3B8",
    /* wheels are rings: outer circle one way, inner circle the
       opposite way, so the nonzero fill leaves a hole */
    path: "M6 66 a18 18 0 1 1 36 0 a18 18 0 1 1 -36 0 Z M10 66 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z M62 66 a18 18 0 1 1 36 0 a18 18 0 1 1 -36 0 Z M66 66 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z M34 44 L62 44 L62 47 L34 47 Z M38 62 L60 46 L62 48 L40 64 Z M36 46 L40 62 L38 64 L33 48 Z M32 42 L44 42 L43 45 L33 45 Z M62 44 L66 36 L69 37 L65 46 Z M62 46 L74 64 L71 66 L59 48 Z M40 61 L26 65 L26 68 L40 64 Z M36 46 L26 64 L24 62 L34 44 Z M37 63 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z",
  },
  {
    id: "motorcycle",
    name: "Motorcycle",
    sizeM: 2.2,
    dimension: "length",
    category: "Vehicles",
    color: "#0F766E",
    path: "M6 68 a16 16 0 1 1 32 0 a16 16 0 1 1 -32 0 Z M10 68 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z M62 68 a16 16 0 1 1 32 0 a16 16 0 1 1 -32 0 Z M66 68 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z M20 66 L28 52 L34 50 L40 52 L48 54 L56 52 L64 56 L72 62 L78 66 L78 70 L22 70 Z M62 54 L68 42 L72 44 L66 58 Z M70 58 L78 66 L74 68 L66 60 Z M34 50 L44 48 L44 52 L34 54 Z M44 50 C48 46 54 46 56 50 Z",
  },
  {
    id: "train",
    name: "Train carriage",
    sizeM: 25,
    dimension: "length",
    category: "Vehicles",
    color: "#1D4ED8",
    path: "M8 46 C8 41 12 38 17 38 L88 38 C94 38 96 42 96 46 L96 64 L92 64 L92 60 L88 60 L88 68 L80 68 L80 60 L24 60 L24 68 L16 68 L16 60 L10 60 L10 64 L6 64 Z M14 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M24 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M68 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M78 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M30 38 L32 34 L44 34 L44 38 Z M58 38 L60 34 L72 34 L72 38 Z",
  },
  {
    id: "hot-air-balloon",
    name: "Hot air balloon",
    sizeM: 18,
    dimension: "height",
    category: "Vehicles",
    color: "#DC2626",
    path: "M50 4 C68 4 78 20 78 36 C78 50 66 62 57 66 L55 72 L45 72 L43 66 C34 62 22 50 22 36 C22 20 32 4 50 4 Z M42 78 L58 78 L58 92 L42 92 Z M45 70 L47 70 L47 79 L45 79 Z M53 70 L55 70 L55 79 L53 79 Z M47 72 L53 72 L53 78 L47 78 Z",
  },
  {
    id: "helicopter",
    name: "Helicopter",
    sizeM: 12.1,
    dimension: "length",
    category: "Vehicles",
    color: "#475569",
    path: "M10 50 C10 44 16 40 24 40 L32 40 C34 36 40 34 48 34 C56 34 62 38 64 44 L86 44 L92 40 L94 46 L88 48 L86 52 L64 52 C62 58 56 60 48 60 C40 60 34 58 32 54 L24 54 C16 54 10 54 10 50 Z M14 32 L86 32 L86 35 L14 35 Z M48 34 L50 26 L52 34 Z M88 38 L92 30 L94 38 Z M24 60 L26 66 L64 66 L66 60 L62 60 L60 64 L28 64 L26 60 Z",
  },
  {
    id: "rocket",
    name: "Saturn V rocket",
    sizeM: 111,
    dimension: "height",
    category: "Vehicles",
    color: "#B45309",
    path: "M46 6 L54 6 L54 12 L56 12 L58 18 L58 84 L64 88 L64 96 L58 96 L58 90 L56 90 L56 96 L44 96 L44 90 L42 90 L42 96 L36 96 L36 88 L42 84 L42 18 L44 12 L46 12 Z M48 6 L50 2 L52 6 Z M42 84 L38 92 L42 92 Z M58 84 L62 92 L58 92 Z",
  },
  {
    id: "concorde",
    name: "Concorde",
    sizeM: 61.7,
    dimension: "length",
    category: "Vehicles",
    color: "#E2E8F0",
    path: "M2 52 C2 49 6 47 12 46 L20 46 C24 42 30 40 38 40 L50 40 C56 40 62 42 68 44 L84 44 C90 44 94 48 94 52 C94 56 90 58 84 58 L80 58 L80 62 L74 62 L74 58 L56 58 L54 66 L48 66 L48 58 L28 58 L26 64 L20 64 L20 58 L10 58 C6 58 2 56 2 52 Z M40 58 L60 84 L52 86 L34 60 Z M80 44 L88 28 L92 30 L88 44 Z M2 52 L1 58 L6 58 L8 54 Z",
  },
  {
    id: "f-16",
    name: "F-16 fighter jet",
    sizeM: 15.1,
    dimension: "length",
    category: "Vehicles",
    color: "#64748B",
    path: "M4 52 C4 49 7 47 12 47 L20 47 C22 43 28 41 34 41 L44 41 C46 41 48 43 50 44 L76 44 C84 44 90 47 92 51 C92 55 88 57 82 57 L78 57 L78 61 L72 61 L72 57 L56 57 L54 64 L48 64 L48 57 L28 57 L26 62 L20 62 L20 57 L10 57 C6 57 4 55 4 52 Z M34 41 C36 36 42 34 48 35 C50 37 50 39 50 41 Z M74 44 L82 26 L86 28 L82 44 Z M38 57 L52 78 L46 80 L32 59 Z",
  },
  {
    id: "container-ship",
    name: "Container ship",
    sizeM: 400,
    dimension: "length",
    category: "Vehicles",
    color: "#B91C1C",
    path: "M6 62 L10 74 C14 80 22 82 32 82 L68 82 C78 82 86 80 90 74 L94 62 L90 62 L90 56 L84 56 L84 50 L78 50 L78 44 L72 44 L72 38 L66 38 L66 44 L60 44 L60 50 L54 50 L54 56 L30 56 L30 50 L24 50 L24 44 L18 44 L18 50 L12 50 L12 56 L10 56 Z M78 38 L82 28 L88 28 L88 38 Z M84 28 L86 20 L90 20 L90 28 Z",
  },
  {
    id: "submarine",
    name: "Submarine",
    sizeM: 170,
    dimension: "length",
    category: "Vehicles",
    color: "#334155",
    path: "M4 52 C4 46 10 42 20 41 L70 41 C80 41 88 44 92 48 L96 50 L92 54 C88 58 80 61 70 61 L20 61 C10 60 4 57 4 52 Z M40 41 L42 30 L58 30 L58 41 Z M46 30 L47 24 L49 30 Z M90 48 L96 40 L97 48 Z M90 54 L96 62 L97 54 Z",
  },
  {
    id: "hindenburg",
    name: "Hindenburg airship",
    sizeM: 245,
    dimension: "length",
    category: "Vehicles",
    color: "#D6D3D1",
    path: "M6 50 C6 40 24 32 50 32 C76 32 94 40 94 50 C94 60 76 68 50 68 C24 68 6 60 6 50 Z M38 68 L62 68 L60 76 L40 76 Z M88 34 L96 24 L97 34 Z M88 66 L96 76 L97 66 Z",
  },
  {
    id: "space-shuttle",
    name: "Space Shuttle",
    sizeM: 37.2,
    dimension: "length",
    category: "Vehicles",
    color: "#F8FAFC",
    path: "M6 54 C6 50 10 47 16 47 L24 47 C26 43 32 41 38 41 L48 41 C52 41 56 43 60 45 L78 45 C86 45 92 49 92 53 C92 57 88 59 82 59 L78 59 L78 63 L72 63 L72 59 L58 59 L56 66 L50 66 L50 59 L30 59 L28 64 L22 64 L22 59 L12 59 C8 59 6 57 6 54 Z M76 45 L84 28 L88 30 L84 45 Z M40 59 L56 80 L50 82 L34 61 Z M36 41 C38 37 44 36 48 38 L48 41 Z",
  },
  {
    id: "bullet-train",
    name: "Bullet train",
    sizeM: 400,
    dimension: "length",
    category: "Vehicles",
    color: "#0284C7",
    path: "M4 56 C4 50 8 46 16 45 L30 44 C32 44 34 46 36 48 L88 48 C94 48 96 52 96 56 L96 64 L92 64 L92 60 L88 60 L88 68 L80 68 L80 60 L24 60 L24 68 L16 68 L16 60 L10 60 L10 64 L6 64 Z M8 50 L16 48 L16 54 L8 54 Z M14 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M24 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M68 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M78 65 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z",
  },
  {
    id: "tank",
    name: "Tank",
    sizeM: 9.8,
    dimension: "length",
    category: "Vehicles",
    color: "#4D7C0F",
    path: "M8 58 L12 48 L88 48 L92 58 L92 66 L88 66 L88 62 L84 62 L84 70 L76 70 L76 62 L28 62 L28 70 L20 70 L20 62 L12 62 L12 66 L8 66 Z M36 48 L40 38 L64 38 L68 48 Z M64 42 L94 40 L94 44 L64 46 Z M16 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M28 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M40 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M52 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M64 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M76 66 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z",
  },
  {
    id: "fire-truck",
    name: "Fire truck",
    sizeM: 10,
    dimension: "length",
    category: "Vehicles",
    color: "#DC2626",
    path: "M6 46 C6 42 10 40 14 40 L26 40 L26 62 L20 62 L20 58 L16 58 L16 66 L8 66 L8 58 L6 58 Z M26 32 L94 32 L94 62 L26 62 Z M30 32 L32 24 L92 24 L92 32 Z M34 24 L36 24 L36 32 L34 32 Z M44 24 L46 24 L46 32 L44 32 Z M54 24 L56 24 L56 32 L54 32 Z M64 24 L66 24 L66 32 L64 32 Z M74 24 L76 24 L76 32 L74 32 Z M84 24 L86 24 L86 32 L84 32 Z M14 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M70 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M82 62 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M10 40 L14 34 L18 34 L18 40 Z",
  },
  {
    id: "steam-locomotive",
    name: "Steam locomotive",
    sizeM: 21,
    dimension: "length",
    category: "Vehicles",
    color: "#1F2937",
    path: "M8 52 C8 47 12 44 18 44 L56 44 L56 40 L62 40 L62 44 L66 44 L66 62 L60 62 L60 58 L56 58 L56 66 L48 66 L48 58 L20 58 L20 66 L12 66 L12 58 L8 58 Z M14 44 L15 34 L20 34 L20 44 Z M13 34 L21 34 L22 30 L12 30 Z M30 44 C30 38 34 36 38 36 C42 36 46 38 46 44 Z M52 44 L52 32 L64 32 L64 44 Z M68 44 L94 44 L94 62 L68 62 Z M70 62 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M84 62 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M24 58 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z M42 58 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z",
  },

  /* ---------------- Buildings & landmarks ---------------- */
  {
    id: "eiffel-tower",
    name: "Eiffel Tower",
    sizeM: 330,
    dimension: "height",
    category: "Buildings",
    color: "#6D28D9",
    path: "M22 96 C26 74 34 50 44 32 L50 32 C46 52 42 74 40 96 Z M78 96 C74 74 66 50 56 32 L50 32 C54 52 58 74 60 96 Z M34 60 L66 60 L66 65 L34 65 Z M42 38 L58 38 L58 42 L42 42 Z M44 38 L56 38 L53 10 L50 2 L47 10 Z",
  },
  {
    id: "golden-gate-bridge",
    name: "Golden Gate Bridge",
    sizeM: 227,
    dimension: "height",
    category: "Buildings",
    color: "#F97316",
    path: "M20 96 L20 4 L24 4 L24 96 Z M76 96 L76 4 L80 4 L80 96 Z M18 12 L26 12 L26 16 L18 16 Z M74 12 L82 12 L82 16 L74 16 Z M18 40 L26 40 L26 44 L18 44 Z M74 40 L82 40 L82 44 L74 44 Z M4 78 L96 78 L96 84 L4 84 Z M22 6 C32 40 44 56 50 60 C56 56 68 40 78 6 L78 10 C68 44 56 60 50 64 C44 60 32 44 22 10 Z",
  },
  {
    id: "burj-khalifa",
    name: "Burj Khalifa",
    sizeM: 828,
    dimension: "height",
    category: "Buildings",
    color: "#3B82F6",
    path: "M47 2 L53 2 L54 20 L58 20 L58 44 L62 44 L62 68 L66 68 L66 96 L34 96 L34 68 L38 68 L38 44 L42 44 L42 20 L46 20 Z M30 96 L32 78 L36 78 L36 96 Z M64 78 L68 78 L70 96 L64 96 Z",
  },
  {
    id: "empire-state-building",
    name: "Empire State Building",
    sizeM: 381,
    dimension: "height",
    category: "Buildings",
    color: "#94A3B8",
    path: "M38 96 L38 68 L42 68 L42 44 L45 44 L45 24 L48 24 L48 12 L49 4 L51 4 L52 12 L52 24 L55 24 L55 44 L58 44 L58 68 L62 68 L62 96 Z M32 96 L38 96 L38 88 L32 88 Z M62 88 L68 88 L68 96 L62 96 Z",
  },
  {
    id: "statue-of-liberty",
    name: "Statue of Liberty",
    sizeM: 93,
    dimension: "height",
    category: "Buildings",
    color: "#0F766E",
    path: "M40 92 L42 62 L40 50 L42 40 L46 34 L46 24 L44 20 L46 14 L48 10 L50 6 L52 10 L54 14 L56 20 L54 24 L54 34 L58 40 L60 50 L58 62 L60 92 Z M44 10 L40 4 L47 8 Z M48 8 L48 2 L51 7 Z M52 8 L56 2 L55 9 Z M54 10 L60 4 L56 12 Z M56 36 L68 24 L76 14 L80 17 L72 28 L62 40 Z M76 14 L82 6 L86 9 L80 18 Z M82 6 L84 2 L86 6 L85 9 L83 9 Z M44 40 L36 48 L34 54 L38 56 L44 48 Z M34 50 L30 54 L33 60 L38 56 Z M36 92 L64 92 L64 96 L36 96 Z",
  },
  {
    id: "washington-monument",
    name: "Washington Monument",
    sizeM: 169,
    dimension: "height",
    category: "Buildings",
    color: "#E7E5E4",
    path: "M44 96 L46 12 L50 2 L54 12 L56 96 Z M42 96 L58 96 L58 92 L42 92 Z",
  },
  {
    id: "big-ben",
    name: "Big Ben",
    sizeM: 96,
    dimension: "height",
    category: "Buildings",
    color: "#78350F",
    path: "M42 96 L42 36 L40 32 L40 20 L44 18 L44 12 L47 6 L49 2 L51 2 L53 6 L56 12 L56 18 L60 20 L60 32 L58 36 L58 96 Z M38 96 L38 88 L62 88 L62 96 Z M40 20 L38 12 L42 16 Z M60 20 L62 12 L58 16 Z",
  },
  {
    id: "great-pyramid",
    name: "Great Pyramid of Giza",
    sizeM: 139,
    dimension: "height",
    category: "Buildings",
    color: "#A16207",
    path: "M50 6 L96 96 L4 96 Z M70 96 L86 62 L98 84 L98 96 Z",
  },
  {
    id: "sydney-opera-house",
    name: "Sydney Opera House",
    sizeM: 65,
    dimension: "height",
    category: "Buildings",
    color: "#CBD5E1",
    path: "M8 96 L12 68 C16 48 26 34 38 30 C36 46 36 62 38 74 L40 96 Z M40 96 C40 68 46 46 58 38 C56 56 58 76 62 96 Z M60 96 C60 72 68 54 80 48 C78 64 80 82 84 96 Z M84 96 C84 80 88 70 94 66 C93 76 94 86 96 96 Z M4 96 L96 96 L96 90 L4 90 Z",
  },
  {
    id: "leaning-tower-pisa",
    name: "Leaning Tower of Pisa",
    sizeM: 57,
    dimension: "height",
    category: "Buildings",
    color: "#D6D3D1",
    path: "M36 96 L38 84 L40 72 L42 60 L44 48 L46 36 L47 24 L48 12 L68 10 L67 24 L66 36 L65 48 L64 60 L63 72 L62 84 L61 96 Z M47 12 L69 10 L70 18 L48 20 Z M49 10 L69 8 L68 4 L50 6 Z M34 96 L63 96 L63 92 L34 92 Z",
  },
  {
    id: "lighthouse",
    name: "Lighthouse",
    sizeM: 20,
    dimension: "height",
    category: "Buildings",
    color: "#DC2626",
    path: "M40 96 L45 32 L43 26 L43 16 L46 12 L54 12 L57 16 L57 26 L55 32 L60 96 Z M45 12 L47 6 L50 4 L53 6 L55 12 Z M40 28 L60 28 L60 32 L40 32 Z M38 96 L62 96 L62 92 L38 92 Z",
  },
  {
    id: "wind-turbine",
    name: "Wind turbine",
    sizeM: 150,
    dimension: "height",
    category: "Buildings",
    color: "#E2E8F0",
    path: "M47 96 L48 44 L52 44 L53 96 Z M46 40 L56 40 L58 46 L46 46 Z M46 40 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M48 38 L45 10 L48 6 L51 10 L52 38 Z M47 42 L18 58 L21 62 L50 45 Z M53 42 L82 58 L79 62 L50 45 Z",
  },
  {
    id: "house",
    name: "Two-storey house",
    sizeM: 8,
    dimension: "height",
    category: "Buildings",
    color: "#92400E",
    path: "M10 96 L10 52 L50 20 L90 52 L90 96 Z M68 34 L74 34 L74 24 L80 24 L80 40 L68 40 Z M72 24 L82 24 L82 21 L72 21 Z",
  },
  {
    id: "cn-tower",
    name: "CN Tower",
    sizeM: 553,
    dimension: "height",
    category: "Buildings",
    color: "#E2E8F0",
    path: "M47 96 L48 44 L52 44 L53 96 Z M42 44 L58 44 L58 34 L54 30 L46 30 L42 34 Z M49 30 L51 30 L51 6 L49 6 Z M48 6 L52 6 L51 2 L49 2 Z",
  },
  {
    id: "tokyo-skytree",
    name: "Tokyo Skytree",
    sizeM: 634,
    dimension: "height",
    category: "Buildings",
    color: "#F8FAFC",
    path: "M34 96 L44 50 L46 20 L48 6 L50 2 L52 6 L54 20 L56 50 L66 96 Z M42 56 L58 56 L58 62 L42 62 Z M45 30 L55 30 L55 36 L45 36 Z M30 96 L70 96 L70 92 L30 92 Z",
  },
  {
    id: "one-world-trade-center",
    name: "One World Trade Center",
    sizeM: 541,
    dimension: "height",
    category: "Buildings",
    color: "#93C5FD",
    path: "M38 96 L42 24 L46 16 L54 16 L58 24 L62 96 Z M48 16 L52 16 L52 4 L50 2 L48 4 Z M36 96 L64 96 L64 90 L36 90 Z",
  },
  {
    id: "the-shard",
    name: "The Shard",
    sizeM: 310,
    dimension: "height",
    category: "Buildings",
    color: "#64748B",
    path: "M30 96 L48 6 L50 2 L52 6 L70 96 Z M28 96 L72 96 L72 92 L28 92 Z",
  },
  {
    id: "colosseum",
    name: "Colosseum",
    sizeM: 48,
    dimension: "height",
    category: "Buildings",
    color: "#B45309",
    /* arches wound opposite the outer wall, so they read as holes */
    path: "M8 96 L10 52 C14 44 24 40 50 40 C76 40 86 44 90 52 L92 96 Z M20 60 L20 76 L26 76 L26 60 Z M32 58 L32 76 L38 76 L38 58 Z M44 57 L44 76 L50 76 L50 57 Z M56 57 L56 76 L62 76 L62 57 Z M68 58 L68 76 L74 76 L74 58 Z M80 60 L80 76 L86 76 L86 60 Z",
  },
  {
    id: "taj-mahal",
    name: "Taj Mahal",
    sizeM: 73,
    dimension: "height",
    category: "Buildings",
    color: "#E7E5E4",
    path: "M38 96 L38 62 C38 52 42 46 50 46 C58 46 62 52 62 62 L62 96 Z M42 46 C42 36 46 30 50 28 C54 30 58 36 58 46 Z M48 28 L52 28 L52 18 L50 14 L48 18 Z M22 96 L24 44 L26 40 L28 44 L28 96 Z M72 96 L72 44 L74 40 L76 44 L76 96 Z M22 40 L28 40 L28 36 L22 36 Z M72 40 L78 40 L78 36 L72 36 Z M16 96 L84 96 L84 90 L16 90 Z",
  },
  {
    id: "arc-de-triomphe",
    name: "Arc de Triomphe",
    sizeM: 50,
    dimension: "height",
    category: "Buildings",
    color: "#D6D3D1",
    /* arch opening wound opposite the outer block, so it reads as a hole */
    path: "M24 28 L76 28 L76 96 L24 96 Z M44 96 L44 52 C44 44 56 44 56 52 L56 96 Z M20 28 L80 28 L80 20 L20 20 Z M20 96 L80 96 L80 90 L20 90 Z",
  },
  {
    id: "christ-the-redeemer",
    name: "Christ the Redeemer",
    sizeM: 38,
    dimension: "height",
    category: "Buildings",
    color: "#A8A29E",
    path: "M46 10 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M44 20 L56 20 L56 30 L58 30 L58 60 L56 60 L56 84 L44 84 L44 60 L42 60 L42 30 L44 30 Z M42 28 L10 20 L8 26 L42 34 Z M58 28 L90 20 L92 26 L58 34 Z M40 84 L60 84 L62 96 L38 96 Z",
  },
  {
    id: "sagrada-familia",
    name: "Sagrada Familia",
    sizeM: 172.5,
    dimension: "height",
    category: "Buildings",
    color: "#D97706",
    path: "M20 96 L22 60 L26 56 L28 40 L32 40 L34 56 L38 60 L40 96 Z M42 96 L44 44 L46 30 L48 18 L50 10 L52 18 L54 30 L56 44 L58 96 Z M62 96 L64 56 L66 40 L68 40 L70 56 L74 60 L76 96 Z M49 10 L51 10 L51 2 L49 2 Z M46 6 L54 6 L54 8 L46 8 Z M18 96 L82 96 L82 92 L18 92 Z",
  },
  {
    id: "space-needle",
    name: "Space Needle",
    sizeM: 184,
    dimension: "height",
    category: "Buildings",
    color: "#F97316",
    path: "M32 52 C32 46 40 42 50 42 C60 42 68 46 68 52 C68 56 60 58 50 58 C40 58 32 56 32 52 Z M49 42 L51 42 L51 8 L50 4 L49 8 Z M44 58 L40 96 L44 96 L48 58 Z M56 58 L60 96 L56 96 L52 58 Z M36 96 L64 96 L64 92 L36 92 Z",
  },
  {
    id: "london-eye",
    name: "London Eye",
    sizeM: 135,
    dimension: "diameter",
    category: "Buildings",
    color: "#E2E8F0",
    /* wheel is a ring: outer circle one way, inner circle the
       opposite way, so the nonzero fill leaves a hole */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M10 50 a40 40 0 1 0 80 0 a40 40 0 1 0 -80 0 Z M50 8 L52 8 L52 92 L50 92 Z M8 48 L8 52 L92 52 L92 48 Z M20 20 L22 18 L82 80 L80 82 Z M80 20 L82 18 L22 80 L20 82 Z M46 50 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M44 90 L40 96 L36 96 L42 88 Z M56 90 L60 96 L64 96 L58 88 Z M50 4 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z M6 50 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z M88 50 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z M50 92 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z",
  },
  {
    id: "sydney-harbour-bridge",
    name: "Sydney Harbour Bridge",
    sizeM: 134,
    dimension: "height",
    category: "Buildings",
    color: "#78716C",
    path: "M4 84 L96 84 L96 90 L4 90 Z M10 84 C16 44 34 28 50 26 C66 28 84 44 90 84 L86 84 C80 50 64 36 50 34 C36 36 20 50 14 84 Z M24 84 L24 62 L26 62 L26 84 Z M36 84 L36 48 L38 48 L38 84 Z M48 84 L48 42 L50 42 L50 84 Z M62 84 L62 48 L64 48 L64 84 Z M74 84 L74 62 L76 62 L76 84 Z M8 84 L8 64 L14 64 L14 84 Z M86 84 L86 64 L92 64 L92 84 Z",
  },
  {
    id: "ulm-minster",
    name: "Ulm Minster",
    sizeM: 161.5,
    dimension: "height",
    category: "Buildings",
    color: "#A8A29E",
    path: "M30 96 L30 60 L34 56 L36 40 L40 36 L42 20 L46 8 L50 2 L54 8 L58 20 L60 36 L64 40 L66 56 L70 60 L70 96 Z M70 96 L70 72 L86 72 L86 96 Z M30 96 L30 72 L14 72 L14 96 Z",
  },
  {
    id: "great-sphinx",
    name: "Great Sphinx",
    sizeM: 73,
    dimension: "length",
    category: "Buildings",
    color: "#CA8A04",
    path: "M10 84 L12 60 C14 52 20 48 28 48 L34 48 C36 40 40 34 46 32 L52 32 C56 32 58 36 58 40 L58 48 L78 48 C86 48 90 54 90 62 L90 84 Z M44 32 L44 22 L48 18 L54 18 L56 22 L56 32 Z M42 20 L58 20 L60 32 L58 34 L42 34 L40 32 Z M90 60 L96 56 L96 64 L90 66 Z",
  },
  {
    id: "great-wall",
    name: "Great Wall of China",
    sizeM: 21196000,
    dimension: "length",
    category: "Buildings",
    color: "#92400E",
    path: "M2 66 L98 66 L98 84 L2 84 Z M4 66 L4 58 L10 58 L10 66 Z M14 66 L14 58 L20 58 L20 66 Z M24 66 L24 58 L30 58 L30 66 Z M34 66 L34 58 L40 58 L40 66 Z M60 66 L60 58 L66 58 L66 66 Z M70 66 L70 58 L76 58 L76 66 Z M80 66 L80 58 L86 58 L86 66 Z M90 66 L90 58 L96 58 L96 66 Z M42 66 L42 44 L58 44 L58 66 Z M40 44 L60 44 L58 36 L42 36 Z M40 36 L50 28 L60 36 Z",
  },
  {
    id: "hadrians-wall",
    name: "Hadrian's Wall",
    sizeM: 117000,
    dimension: "length",
    category: "Buildings",
    color: "#78716C",
    /* gate wound opposite the wall, so it reads as a hole */
    path: "M2 68 L98 68 L98 86 L2 86 Z M4 68 L4 60 L10 60 L10 68 Z M14 68 L14 60 L20 60 L20 68 Z M24 68 L24 60 L30 60 L30 68 Z M34 68 L34 60 L40 60 L40 68 Z M60 68 L60 60 L66 60 L66 68 Z M70 68 L70 60 L76 60 L76 68 Z M80 68 L80 60 L86 60 L86 68 Z M90 68 L90 60 L96 60 L96 68 Z M46 68 L46 56 L54 56 L54 68 Z M48 86 L48 74 L52 74 L52 86 Z",
  },

  /* ---------------- Everyday ---------------- */
  {
    id: "football-field",
    name: "Football pitch",
    sizeM: 105,
    dimension: "length",
    category: "Everyday",
    color: "#16A34A",
    path: "M4 30 L96 30 L96 70 L4 70 Z M2 46 L4 46 L4 54 L2 54 Z M96 46 L98 46 L98 54 L96 54 Z M49 30 L49 70 L51 70 L51 30 Z M39 50 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z M41 50 a9 9 0 1 1 18 0 a9 9 0 1 1 -18 0 Z",
  },
  {
    id: "swimming-pool",
    name: "Olympic swimming pool",
    sizeM: 50,
    dimension: "length",
    category: "Everyday",
    color: "#0284C7",
    path: "M4 38 L96 38 L96 62 L4 62 Z M86 34 L97 34 L97 37 L86 37 Z M90 37 L92 37 L92 40 L90 40 Z M12 38 L14 33 L18 33 L18 38 Z M24 38 L26 33 L30 33 L30 38 Z M36 38 L38 33 L42 33 L42 38 Z M48 38 L50 33 L54 33 L54 38 Z M60 38 L62 33 L66 33 L66 38 Z M72 38 L74 33 L78 33 L78 38 Z M84 38 L86 33 L90 33 L90 38 Z M6 41 L6 42 L94 42 L94 41 Z M6 44 L6 45 L94 45 L94 44 Z M6 47 L6 48 L94 48 L94 47 Z M6 50 L6 51 L94 51 L94 50 Z M6 53 L6 54 L94 54 L94 53 Z M6 56 L6 57 L94 57 L94 56 Z M6 59 L6 60 L94 60 L94 59 Z",
  },
  {
    id: "door",
    name: "Door",
    sizeM: 2.03,
    dimension: "height",
    category: "Everyday",
    color: "#78350F",
    path: "M30 4 L70 4 L70 96 L30 96 Z M70 52 L76 52 L76 58 L70 58 Z M38 14 L38 44 L62 44 L62 14 Z M38 56 L38 86 L62 86 L62 56 Z",
  },
  {
    id: "pencil",
    name: "Pencil",
    sizeM: 0.175,
    dimension: "length",
    category: "Everyday",
    color: "#EAB308",
    path: "M6 50 L10 50 L78 50 L96 57 L78 64 L10 64 L6 64 Z M2 52 C2 50 4 49 6 49 L10 49 L10 65 L6 65 C4 65 2 64 2 62 Z M10 50 L10 64 L12 64 L12 50 Z",
  },
  {
    id: "coin",
    name: "Coin",
    sizeM: 0.024,
    dimension: "diameter",
    category: "Everyday",
    color: "#CA8A04",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
  },
  {
    id: "soccer-ball",
    name: "Soccer ball",
    sizeM: 0.22,
    dimension: "diameter",
    category: "Everyday",
    color: "#F8FAFC",
    /* pentagon wound opposite the outer circle, so it reads as a hole */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M50 38 L39 46 L43 59 L57 59 L61 46 Z",
  },
  {
    id: "basketball",
    name: "Basketball",
    sizeM: 0.24,
    dimension: "diameter",
    category: "Everyday",
    color: "#EA580C",
    /* seams wound opposite the outer circle, so they read as lines */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M49 6 L49 94 L51 94 L51 6 Z M6 49 L6 51 L94 51 L94 49 Z",
  },
  {
    id: "tennis-ball",
    name: "Tennis ball",
    sizeM: 0.067,
    dimension: "diameter",
    category: "Everyday",
    color: "#A3E635",
    /* curved seams wound opposite the outer circle, so they read as lines */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M28 12 C18 28 18 72 28 88 L32 88 C36 72 36 28 32 12 Z M68 12 C64 28 64 72 68 88 L72 88 C82 72 82 28 72 12 Z",
  },
  {
    id: "golf-ball",
    name: "Golf ball",
    sizeM: 0.043,
    dimension: "diameter",
    category: "Everyday",
    color: "#E2E8F0",
    /* dimples are opposite-winding circles, so they read as holes */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M30 38 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M58 30 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M64 56 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M38 62 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M48 48 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z",
  },
  {
    id: "human",
    name: "Adult human",
    sizeM: 1.75,
    dimension: "height",
    category: "Everyday",
    color: "#0F766E",
    path: "M42 12 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z M46 22 L54 22 L54 27 L46 27 Z M42 26 L58 26 C60 26 61 28 61 32 L61 62 L58 62 L58 96 L52 96 L52 70 L48 70 L48 96 L42 96 L42 62 L39 62 L39 32 C39 28 40 26 42 26 Z M31 31 C31 29 32 28 33 28 C35 27 37 27 39 29 L39 60 C39 63 38 65 37 65 L34 65 C32 65 31 63 31 60 Z M61 29 C63 27 65 27 67 28 C68 28 69 29 69 31 L69 60 C69 63 68 65 66 65 L63 65 C62 65 61 63 61 60 Z",
  },
  {
    id: "running-track",
    name: "Running track",
    sizeM: 400,
    dimension: "length",
    category: "Everyday",
    color: "#DC2626",
    /* oval ring: outer oval one way, inner oval the opposite way,
       so the nonzero fill leaves a hole */
    path: "M14 20 C40 6 60 6 86 20 C96 28 96 72 86 80 C60 94 40 94 14 80 C4 72 4 28 14 20 Z M20 30 C12 36 12 64 20 70 C40 80 60 80 80 70 C88 64 88 36 80 30 C60 20 40 20 20 30 Z",
  },
  {
    id: "tennis-court",
    name: "Tennis court",
    sizeM: 23.77,
    dimension: "length",
    category: "Everyday",
    color: "#16A34A",
    /* lines wound opposite the court, so they read as lines */
    path: "M4 30 L96 30 L96 70 L4 70 Z M49 30 L49 70 L51 70 L51 30 Z M30 30 L30 70 L32 70 L32 30 Z M68 30 L68 70 L70 70 L70 30 Z",
  },
  {
    id: "basketball-court",
    name: "Basketball court",
    sizeM: 28,
    dimension: "length",
    category: "Everyday",
    color: "#EA580C",
    /* centre circle + lines wound opposite the court */
    path: "M4 30 L96 30 L96 70 L4 70 Z M49 30 L49 70 L51 70 L51 30 Z M39 50 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z M41 50 a9 9 0 1 1 18 0 a9 9 0 1 1 -18 0 Z M4 46 L4 54 L10 54 L10 46 Z M96 46 L96 54 L90 54 L90 46 Z",
  },
  {
    id: "cricket-pitch",
    name: "Cricket pitch",
    sizeM: 20.12,
    dimension: "length",
    category: "Everyday",
    color: "#A16207",
    /* creases wound opposite the pitch, so they read as lines */
    path: "M6 42 L94 42 L94 58 L6 58 Z M10 42 L10 34 L12 34 L12 42 Z M14 42 L14 34 L16 34 L16 42 Z M18 42 L18 34 L20 34 L20 42 Z M80 42 L80 34 L82 34 L82 42 Z M84 42 L84 34 L86 34 L86 42 Z M88 42 L88 34 L90 34 L90 42 Z M24 42 L24 58 L26 58 L26 42 Z M74 42 L74 58 L76 58 L76 42 Z",
  },
  {
    id: "table-tennis-table",
    name: "Table tennis table",
    sizeM: 2.74,
    dimension: "length",
    category: "Everyday",
    color: "#2563EB",
    path: "M4 52 L96 52 L96 58 L4 58 Z M14 58 L14 88 L18 88 L18 58 Z M82 58 L82 88 L86 88 L86 58 Z M49 52 L49 38 L51 38 L51 52 Z M44 38 L56 38 L56 41 L44 41 Z M70 44 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 Z",
  },
  {
    id: "grand-piano",
    name: "Grand piano",
    sizeM: 2.7,
    dimension: "length",
    category: "Everyday",
    color: "#1F2937",
    path: "M6 48 L72 48 C84 48 94 54 94 62 L94 66 L10 66 L6 66 Z M72 48 L88 24 L92 26 L78 48 Z M12 66 L12 92 L16 92 L16 66 Z M48 66 L48 92 L52 92 L52 66 Z M84 66 L84 92 L88 92 L88 66 Z",
  },
  {
    id: "guitar",
    name: "Guitar",
    sizeM: 1,
    dimension: "length",
    category: "Everyday",
    color: "#92400E",
    /* sound hole wound opposite the body, so it reads as a hole */
    path: "M30 58 C22 58 16 66 16 76 C16 88 26 96 38 96 C50 96 58 88 58 76 C58 66 52 58 44 58 C42 52 40 48 38 46 L34 46 C32 48 30 52 30 58 Z M34 46 L38 46 L38 12 L34 12 Z M32 12 L40 12 L40 4 L32 4 Z M37 76 a6 6 0 1 1 12 0 a6 6 0 1 1 -12 0 Z",
  },
  {
    id: "vinyl-record",
    name: "Vinyl record",
    sizeM: 0.3,
    dimension: "diameter",
    category: "Everyday",
    color: "#18181B",
    /* grooves wound opposite the disc, so they read as lines */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M14 50 a36 36 0 1 0 72 0 a36 36 0 1 0 -72 0 Z M16 50 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0 Z M24 50 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0 Z M26 50 a24 24 0 1 1 48 0 a24 24 0 1 1 -48 0 Z",
    detail: "M40 50 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z",
    detailColor: "#DC2626",
  },
  {
    id: "credit-card",
    name: "Credit card",
    sizeM: 0.086,
    dimension: "length",
    category: "Everyday",
    color: "#3B82F6",
    /* stripe + chip wound opposite the card, so they read as cut-outs */
    path: "M8 32 L92 32 C94 32 96 34 96 36 L96 64 C96 66 94 68 92 68 L8 68 C6 68 4 66 4 64 L4 36 C4 34 6 32 8 32 Z M4 40 L4 48 L96 48 L96 40 Z M12 54 L12 62 L22 62 L22 54 Z",
  },
  {
    id: "ruler",
    name: "Ruler",
    sizeM: 0.3,
    dimension: "length",
    category: "Everyday",
    color: "#EAB308",
    /* ticks wound opposite the ruler, so they read as lines */
    path: "M4 44 L96 44 L96 56 L4 56 Z M12 44 L12 50 L14 50 L14 44 Z M22 44 L22 50 L24 50 L24 44 Z M32 44 L32 50 L34 50 L34 44 Z M42 44 L42 50 L44 50 L44 44 Z M52 44 L52 50 L54 50 L54 44 Z M62 44 L62 50 L64 50 L64 44 Z M72 44 L72 50 L74 50 L74 44 Z M82 44 L82 50 L84 50 L84 44 Z M92 44 L92 50 L94 50 L94 44 Z M8 48 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 Z",
  },
  {
    id: "fridge",
    name: "Fridge",
    sizeM: 1.8,
    dimension: "height",
    category: "Everyday",
    color: "#CBD5E1",
    /* split + handles wound opposite the body, so they read as lines */
    path: "M32 4 L68 4 L68 96 L32 96 Z M32 36 L32 38 L68 38 L68 36 Z M62 12 L62 28 L65 28 L65 12 Z M62 44 L62 60 L65 60 L65 44 Z",
  },
  {
    id: "bowling-ball",
    name: "Bowling ball",
    sizeM: 0.216,
    dimension: "diameter",
    category: "Everyday",
    color: "#7C3AED",
    /* finger holes wound opposite the ball, so they read as holes */
    path: "M6 50 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0 Z M44 38 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M56 38 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z M50 50 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z",
  },

  /* ---------------- Space ---------------- */
  {
    id: "iss",
    name: "International Space Station",
    sizeM: 109,
    dimension: "length",
    category: "Space",
    color: "#CBD5E1",
    path: "M4 48 L96 48 L96 52 L4 52 Z M44 40 L56 40 L56 60 L44 60 Z M10 36 L30 36 L30 64 L10 64 Z M70 36 L90 36 L90 64 L70 64 Z M48 40 L52 40 L52 30 L48 30 Z M48 70 L52 70 L52 60 L48 60 Z",
  },
  {
    id: "moon",
    name: "The Moon",
    sizeM: 3474000,
    dimension: "diameter",
    category: "Space",
    color: "#9CA3AF",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M27 38 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M54 26 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M60 52 a6 6 0 1 1 12 0 a6 6 0 1 1 -12 0 Z M36 60 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M47 47 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 Z",
  },
  {
    id: "venus",
    name: "Venus",
    sizeM: 12104000,
    dimension: "diameter",
    category: "Space",
    color: "#D97706",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
    /* soft cloud swirls, drawn on top of the disc */
    detail:
      "M14 38 C30 30 70 30 86 38 L86 44 C70 36 30 36 14 44 Z M20 60 C36 54 64 54 80 60 L80 65 C64 59 36 59 20 65 Z",
    detailColor: "#FCD34D",
  },
  {
    id: "earth",
    name: "Earth",
    sizeM: 12742000,
    dimension: "diameter",
    category: "Space",
    color: "#2563EB",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
    /* simplified continents, drawn on top of the blue disc */
    detail:
      "M20 32 C26 25 33 27 33 35 C33 41 29 45 27 51 C25 57 29 63 27 69 C25 75 19 73 19 65 C17 57 15 49 17 41 C17 36 18 34 20 32 Z M44 24 C52 18 62 20 66 28 C70 36 66 44 60 48 C56 52 58 60 52 64 C46 66 42 58 44 50 C42 42 40 32 44 24 Z M68 62 C74 60 79 64 77 70 C75 75 68 75 66 70 C64 66 64 64 68 62 Z",
    detailColor: "#16A34A",
  },
  {
    id: "mars",
    name: "Mars",
    sizeM: 6779000,
    dimension: "diameter",
    category: "Space",
    color: "#C2410C",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M33 37 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 Z M58 56 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z",
    /* pale polar cap */
    detail: "M36 13 C42 9 58 9 64 13 L60 20 C55 17 45 17 40 20 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "neptune",
    name: "Neptune",
    sizeM: 49244000,
    dimension: "diameter",
    category: "Space",
    color: "#1D4ED8",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M8 46 L92 46 L92 49 L8 49 Z",
  },
  {
    id: "saturn",
    name: "Saturn",
    sizeM: 116460000,
    dimension: "diameter",
    category: "Space",
    color: "#D6A419",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M2 58 L98 42 L98 48 L2 64 Z",
  },
  {
    id: "jupiter",
    name: "Jupiter",
    sizeM: 139820000,
    dimension: "diameter",
    category: "Space",
    color: "#B45309",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M7 40 L93 40 L93 43 L7 43 Z M7 57 L93 57 L93 60 L7 60 Z",
  },
  {
    id: "sun",
    name: "The Sun",
    sizeM: 1392700000,
    dimension: "diameter",
    category: "Space",
    color: "#F59E0B",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M50 0 L54 10 L46 10 Z M50 100 L54 90 L46 90 Z M0 50 L10 46 L10 54 Z M100 50 L90 46 L90 54 Z M15 15 L22 20 L18 25 Z M85 15 L78 20 L82 25 Z M15 85 L22 80 L18 75 Z M85 85 L78 80 L82 75 Z",
  },
  {
    id: "sirius",
    name: "Sirius",
    sizeM: 2380000000,
    dimension: "diameter",
    category: "Space",
    color: "#BFDBFE",
    /* the Sun's only in-band partner (1.71x) — without it the Sun
       could never be dealt, as Jupiter is ~10x smaller */
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M50 0 L53 20 L47 20 Z M50 100 L53 80 L47 80 Z M0 50 L20 47 L20 53 Z M100 50 L80 47 L80 53 Z",
  },
  {
    id: "mercury",
    name: "Mercury",
    sizeM: 4879000,
    dimension: "diameter",
    category: "Space",
    color: "#A8A29E",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M28 36 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M56 28 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M62 54 a6 6 0 1 1 12 0 a6 6 0 1 1 -12 0 Z M36 62 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z",
  },
  {
    id: "uranus",
    name: "Uranus",
    sizeM: 50724000,
    dimension: "diameter",
    category: "Space",
    color: "#67E8F9",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M12 28 L88 72 L86 76 L10 32 Z",
  },
  {
    id: "pluto",
    name: "Pluto",
    sizeM: 2377000,
    dimension: "diameter",
    category: "Space",
    color: "#C4A882",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
    /* Tombaugh Regio, the pale heart, drawn on top of the disc */
    detail:
      "M50 62 C44 54 34 52 34 44 C34 38 40 36 44 40 C47 37 50 38 50 42 C50 38 53 37 56 40 C60 36 66 38 66 44 C66 52 56 54 50 62 Z",
    detailColor: "#F8FAFC",
  },
  {
    id: "ganymede",
    name: "Ganymede",
    sizeM: 5268000,
    dimension: "diameter",
    category: "Space",
    color: "#A8A29E",
    /* grooved terrain wound opposite the disc, so it reads as lines */
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M14 40 C30 34 70 34 86 40 L86 44 C70 38 30 38 14 44 Z M14 58 C30 52 70 52 86 58 L86 62 C70 56 30 56 14 62 Z",
  },
  {
    id: "titan",
    name: "Titan",
    sizeM: 5150000,
    dimension: "diameter",
    category: "Space",
    color: "#F59E0B",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
    /* haze band, drawn on top of the disc */
    detail: "M10 42 C30 36 70 36 90 42 L90 48 C70 42 30 42 10 48 Z",
    detailColor: "#FDE68A",
  },
  {
    id: "io",
    name: "Io",
    sizeM: 3643000,
    dimension: "diameter",
    category: "Space",
    color: "#FDE68A",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M30 36 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M58 30 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M62 58 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M36 62 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z",
    /* a volcanic spot, drawn on top of the disc */
    detail: "M48 46 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z",
    detailColor: "#EA580C",
  },
  {
    id: "europa",
    name: "Europa",
    sizeM: 3122000,
    dimension: "diameter",
    category: "Space",
    color: "#E7E5E4",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z",
    /* reddish ice cracks, drawn on top of the disc */
    detail:
      "M20 30 L40 44 L62 40 L82 52 L80 56 L62 44 L40 48 L20 34 Z M24 66 L44 58 L66 66 L84 60 L84 64 L66 70 L44 62 L24 70 Z",
    detailColor: "#B45309",
  },
  {
    id: "callisto",
    name: "Callisto",
    sizeM: 4821000,
    dimension: "diameter",
    category: "Space",
    color: "#78716C",
    path: "M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z M26 34 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M54 26 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M64 48 a6 6 0 1 1 12 0 a6 6 0 1 1 -12 0 Z M38 58 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0 Z M58 68 a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z M30 66 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 Z M46 44 a3 3 0 1 1 6 0 a3 3 0 1 1 -6 0 Z",
  },

  /* ---------------- Countries (area) ----------------
     Simplified ORIGINAL outline polygons — coarse, hand-drawn
     shapes in the 100x100 box, recognisable at a glance, not traced
     from any map data. Areas are the commonly published total-area
     figures in km² (land + inland water). The drawn side is the side
     of an equal-area square: sqrt(area). */
  areaItem(
    "russia",
    "Russia",
    17098246,
    "#7C8DA6",
    "M2 34 L10 24 L24 18 L40 20 L56 15 L72 18 L88 24 L98 32 L95 46 L86 52 L78 60 L64 62 L52 68 L38 64 L26 68 L14 60 L5 48 Z"
  ),
  areaItem(
    "canada",
    "Canada",
    9984670,
    "#C44536",
    "M4 30 L12 20 L28 15 L46 19 L62 14 L80 20 L96 28 L93 42 L84 46 L78 54 L66 52 L58 60 L46 56 L34 61 L20 55 L8 46 Z"
  ),
  areaItem(
    "united-states",
    "United States",
    9833520,
    "#3B82F6",
    "M8 32 L16 23 L32 21 L50 19 L68 22 L84 27 L94 35 L91 47 L82 54 L68 57 L56 63 L42 61 L28 62 L16 54 L7 44 Z M4 8 L14 4 L22 8 L20 16 L10 18 L3 14 Z M10 88 L13 88 L13 91 L10 91 Z M18 90 L21 90 L21 93 L18 93 Z"
  ),
  areaItem(
    "china",
    "China",
    9596961,
    "#D97706",
    "M10 32 L22 19 L40 14 L58 18 L74 15 L88 26 L96 41 L90 55 L78 67 L62 73 L47 79 L33 71 L21 62 L11 49 Z"
  ),
  areaItem(
    "brazil",
    "Brazil",
    8514877,
    "#16A34A",
    "M32 8 L56 6 L76 14 L90 28 L94 48 L84 68 L68 86 L48 94 L34 78 L22 60 L18 40 L22 20 Z"
  ),
  areaItem(
    "australia",
    "Australia",
    7692024,
    "#EAB308",
    "M12 36 L24 21 L44 14 L66 16 L86 26 L94 44 L88 64 L72 78 L50 84 L30 76 L14 60 L8 46 Z"
  ),
  areaItem(
    "india",
    "India",
    3287263,
    "#F97316",
    "M30 6 L56 4 L72 10 L80 22 L76 38 L70 52 L62 68 L54 86 L48 94 L44 74 L38 60 L26 50 L20 36 L22 20 Z"
  ),
  areaItem(
    "argentina",
    "Argentina",
    2780400,
    "#38BDF8",
    "M38 6 L58 8 L66 20 L62 38 L56 56 L50 74 L44 92 L40 78 L36 60 L32 42 L32 24 Z"
  ),
  areaItem(
    "kazakhstan",
    "Kazakhstan",
    2724900,
    "#2DD4BF",
    "M6 36 L18 23 L40 18 L62 20 L84 26 L94 41 L88 57 L70 65 L48 67 L26 63 L10 53 Z"
  ),
  areaItem(
    "algeria",
    "Algeria",
    2381741,
    "#84CC16",
    "M14 14 L40 8 L66 12 L88 22 L92 44 L84 66 L62 80 L36 78 L18 62 L10 38 Z"
  ),
  areaItem(
    "saudi-arabia",
    "Saudi Arabia",
    2149690,
    "#15803D",
    "M18 10 L46 6 L72 10 L90 22 L88 48 L76 66 L52 80 L30 72 L18 52 L14 28 Z"
  ),
  areaItem(
    "mexico",
    "Mexico",
    1964375,
    "#059669",
    "M6 27 L22 16 L44 12 L66 16 L86 24 L94 36 L84 46 L70 52 L56 58 L44 68 L36 80 L30 70 L26 56 L16 48 L8 38 Z"
  ),
  areaItem(
    "indonesia",
    "Indonesia",
    1904569,
    "#B91C1C",
    "M6 22 L14 14 L22 18 L18 30 L12 38 L6 34 Z M16 52 L34 48 L52 50 L50 56 L32 58 L16 58 Z M48 34 L60 30 L70 36 L68 50 L56 54 L46 48 Z M72 30 L78 26 L82 32 L78 40 L74 38 Z M76 52 L92 48 L97 56 L90 66 L78 64 Z"
  ),
  areaItem(
    "egypt",
    "Egypt",
    1010408,
    "#CA8A04",
    "M10 14 L88 12 L92 40 L86 66 L70 86 L30 86 L12 64 L8 38 Z"
  ),
  areaItem(
    "pakistan",
    "Pakistan",
    881913,
    "#166534",
    "M30 6 L52 4 L68 12 L78 26 L72 44 L60 58 L48 74 L40 88 L34 70 L24 56 L18 40 L20 22 Z"
  ),
  areaItem(
    "turkey",
    "Turkey",
    783562,
    "#E11D48",
    "M6 40 L20 29 L44 24 L68 26 L90 32 L94 49 L82 61 L58 67 L32 65 L12 57 Z"
  ),
  areaItem(
    "chile",
    "Chile",
    756102,
    "#7C3AED",
    "M42 4 L56 4 L58 28 L55 58 L49 90 L43 95 L44 60 L40 28 Z"
  ),
  areaItem(
    "france",
    "France",
    643801,
    "#2563EB",
    "M35 8 L60 6 L78 20 L84 44 L70 66 L52 82 L34 74 L20 54 L18 30 Z"
  ),
  areaItem(
    "madagascar",
    "Madagascar",
    587041,
    "#D946EF",
    "M44 4 L56 6 L60 26 L56 52 L50 78 L44 94 L40 70 L38 44 L38 20 Z"
  ),
  areaItem(
    "spain",
    "Spain",
    505990,
    "#FB923C",
    "M12 29 L28 16 L52 12 L76 16 L90 28 L88 48 L74 62 L52 70 L30 64 L14 48 Z"
  ),
  areaItem(
    "sweden",
    "Sweden",
    450295,
    "#0EA5E9",
    "M38 4 L56 6 L62 24 L58 48 L52 72 L44 92 L38 70 L34 44 L34 20 Z"
  ),
  areaItem(
    "japan",
    "Japan",
    377975,
    "#F43F5E",
    "M64 8 L76 6 L82 14 L76 22 L66 20 Z M28 44 L40 30 L56 26 L72 30 L80 42 L74 50 L60 46 L46 52 L34 52 Z M52 56 L62 54 L66 60 L56 62 Z M34 58 L44 56 L48 66 L40 74 L32 68 Z"
  ),
  areaItem(
    "germany",
    "Germany",
    357588,
    "#64748B",
    "M30 8 L52 6 L68 14 L76 30 L72 50 L62 68 L48 80 L34 72 L24 54 L22 34 Z"
  ),
  areaItem(
    "italy",
    "Italy",
    302073,
    "#10B981",
    "M28 6 L44 4 L52 12 L48 26 L44 40 L50 54 L62 64 L74 72 L70 80 L56 74 L46 62 L40 48 L34 34 L30 20 Z M60 84 L74 80 L72 90 L62 92 Z"
  ),
  areaItem(
    "new-zealand",
    "New Zealand",
    268838,
    "#0D9488",
    "M58 8 L68 6 L74 16 L68 30 L60 38 L54 30 L54 18 Z M28 44 L40 42 L48 52 L44 70 L34 86 L28 80 L26 62 Z"
  ),
  areaItem(
    "united-kingdom",
    "United Kingdom",
    243610,
    "#8B5CF6",
    "M38 6 L50 4 L58 14 L56 30 L60 44 L54 60 L46 78 L40 88 L36 70 L32 52 L30 34 L32 18 Z M22 42 L28 40 L30 48 L24 50 Z"
  ),
  areaItem(
    "eritrea",
    "Eritrea",
    117600,
    "#EA580C",
    "M30 10 L55 8 L72 20 L80 38 L74 52 L58 60 L44 72 L38 86 L34 64 L28 44 L26 24 Z"
  ),
  areaItem(
    "iceland",
    "Iceland",
    102775,
    "#06B6D4",
    "M14 42 L28 27 L52 22 L76 28 L90 42 L84 60 L62 70 L38 68 L18 58 Z"
  ),
  areaItem(
    "sri-lanka",
    "Sri Lanka",
    65610,
    "#A16207",
    "M48 8 C58 18 62 36 58 54 C54 70 51 82 48 92 C45 80 41 66 39 50 C37 34 40 16 48 8 Z"
  ),
  areaItem(
    "israel",
    "Israel",
    22072,
    "#60A5FA",
    "M44 6 L54 6 L56 30 L52 60 L48 88 L44 92 L44 60 L42 30 Z"
  ),
  areaItem(
    "dr-congo",
    "DR Congo",
    2344858,
    "#3B82F6",
    "M14 22 L40 14 L68 18 L86 30 L82 52 L70 70 L48 80 L28 72 L12 56 L10 36 Z"
  ),
  areaItem(
    "sudan",
    "Sudan",
    1861484,
    "#DC2626",
    "M22 8 L58 6 L80 16 L84 40 L74 62 L56 82 L38 88 L26 66 L18 42 L18 22 Z"
  ),
  areaItem(
    "libya",
    "Libya",
    1759540,
    "#059669",
    "M12 16 L44 10 L76 14 L90 30 L88 56 L72 78 L40 82 L20 66 L10 42 Z"
  ),
  areaItem(
    "iran",
    "Iran",
    1648195,
    "#16A34A",
    "M18 26 L36 12 L60 10 L80 18 L90 36 L82 56 L66 72 L44 78 L26 66 L14 46 Z"
  ),
  areaItem(
    "mongolia",
    "Mongolia",
    1564116,
    "#2563EB",
    "M8 38 L22 24 L46 20 L70 22 L90 32 L92 50 L80 64 L56 70 L30 66 L12 56 Z"
  ),
  areaItem(
    "peru",
    "Peru",
    1285216,
    "#E11D48",
    "M30 8 L58 6 L74 18 L80 38 L70 58 L56 78 L44 92 L36 70 L26 52 L22 30 Z"
  ),
  areaItem(
    "chad",
    "Chad",
    1284000,
    "#F59E0B",
    "M24 8 L56 6 L76 16 L82 40 L74 64 L54 84 L36 80 L24 58 L20 32 Z"
  ),
  areaItem(
    "angola",
    "Angola",
    1246700,
    "#B91C1C",
    "M28 10 L58 8 L74 20 L78 44 L68 66 L52 86 L40 78 L30 58 L26 32 Z"
  ),
  areaItem(
    "south-africa",
    "South Africa",
    1221037,
    "#15803D",
    "M16 30 L34 16 L58 14 L80 22 L88 40 L78 58 L62 72 L40 78 L24 64 L12 48 Z"
  ),
  areaItem(
    "colombia",
    "Colombia",
    1141748,
    "#EAB308",
    "M28 10 L56 8 L76 18 L84 36 L72 54 L58 72 L44 84 L34 62 L24 44 L22 26 Z"
  ),
  areaItem(
    "ethiopia",
    "Ethiopia",
    1104300,
    "#65A30D",
    "M30 10 L58 8 L78 20 L86 42 L72 62 L52 78 L34 70 L22 50 L22 28 Z"
  ),
  areaItem(
    "bolivia",
    "Bolivia",
    1098581,
    "#DC2626",
    "M26 12 L54 8 L74 20 L80 42 L68 64 L48 80 L30 70 L20 48 L20 28 Z"
  ),
  areaItem(
    "nigeria",
    "Nigeria",
    923768,
    "#16A34A",
    "M16 24 L36 12 L62 12 L84 22 L88 44 L76 62 L52 72 L30 66 L14 48 Z"
  ),
  areaItem(
    "ukraine",
    "Ukraine",
    603550,
    "#FACC15",
    "M8 38 L22 24 L46 20 L70 22 L90 32 L92 50 L78 64 L52 68 L26 64 L10 54 Z"
  ),
  areaItem(
    "kenya",
    "Kenya",
    580367,
    "#0D9488",
    "M28 12 L56 8 L74 20 L80 42 L68 62 L50 78 L34 68 L24 46 L24 26 Z"
  ),
  areaItem(
    "norway",
    "Norway",
    385207,
    "#EF4444",
    "M40 4 L54 6 L58 26 L54 52 L48 78 L42 94 L38 68 L34 40 L34 18 Z M28 20 L34 18 L34 26 L28 28 Z"
  ),
  areaItem(
    "finland",
    "Finland",
    338455,
    "#38BDF8",
    "M44 4 L58 6 L64 24 L60 46 L54 68 L46 86 L40 64 L36 42 L38 20 Z"
  ),
  areaItem(
    "vietnam",
    "Vietnam",
    331212,
    "#F43F5E",
    "M44 4 L56 6 L58 24 L52 44 L56 62 L62 80 L58 94 L50 78 L46 60 L42 40 L40 20 Z"
  ),
  areaItem(
    "poland",
    "Poland",
    312696,
    "#F87171",
    "M12 36 L26 22 L50 18 L74 22 L90 34 L88 54 L70 66 L44 68 L20 60 L8 48 Z"
  ),
  areaItem(
    "philippines",
    "Philippines",
    300000,
    "#3B82F6",
    "M52 8 L60 6 L64 16 L58 24 L52 18 Z M28 34 L40 28 L50 34 L46 46 L34 46 Z M56 36 L68 34 L72 44 L62 50 L54 44 Z M40 54 L52 52 L56 62 L46 70 L38 62 Z M58 62 L68 60 L70 70 L60 74 Z"
  ),
  areaItem(
    "nepal",
    "Nepal",
    147516,
    "#E11D48",
    "M10 44 L28 30 L52 26 L76 30 L90 44 L84 58 L58 64 L30 62 L12 56 Z"
  ),
  areaItem(
    "greece",
    "Greece",
    131957,
    "#60A5FA",
    "M30 10 L52 8 L66 20 L62 40 L52 56 L44 72 L38 60 L32 42 L28 24 Z M70 66 L78 64 L80 72 L72 74 Z M58 78 L66 76 L68 84 L60 86 Z"
  ),
  areaItem(
    "cuba",
    "Cuba",
    109884,
    "#E11D48",
    "M4 44 L20 36 L44 34 L70 36 L94 44 L96 52 L92 58 L66 56 L40 58 L16 56 L4 52 Z"
  ),
  areaItem(
    "portugal",
    "Portugal",
    92212,
    "#16A34A",
    "M38 6 L52 6 L58 22 L56 46 L50 70 L44 88 L38 70 L34 46 L34 22 Z"
  ),
  areaItem(
    "ireland",
    "Ireland",
    70273,
    "#22C55E",
    "M34 8 L52 6 L64 18 L66 38 L58 60 L48 80 L38 74 L30 54 L28 32 Z"
  ),
  areaItem(
    "singapore",
    "Singapore",
    734,
    "#EF4444",
    "M14 44 L34 30 L66 30 L86 44 L66 60 L34 60 Z M78 64 L84 62 L86 68 L80 70 Z"
  ),
  areaItem(
    "malta",
    "Malta",
    316,
    "#F87171",
    "M20 44 L38 32 L62 32 L80 44 L76 58 L58 66 L38 66 L22 58 Z M70 24 L78 22 L80 30 L72 32 Z"
  ),
  areaItem(
    "maldives",
    "Maldives",
    300,
    "#0EA5E9",
    "M48 6 L54 4 L56 12 L50 14 Z M44 20 L52 18 L54 26 L46 28 Z M50 34 L58 32 L60 40 L52 42 Z M46 48 L54 46 L56 54 L48 56 Z M50 62 L58 60 L60 68 L52 70 Z M46 76 L54 74 L56 82 L48 84 Z M50 88 L56 86 L58 94 L52 96 Z"
  ),
  areaItem(
    "monaco",
    "Monaco",
    2.02,
    "#E11D48",
    "M30 40 L50 30 L70 38 L74 52 L60 64 L40 64 L26 54 Z"
  ),
  areaItem(
    "vatican-city",
    "Vatican City",
    0.49,
    "#FACC15",
    "M34 40 L66 40 L66 64 L34 64 Z M44 40 C44 30 56 30 56 40 Z"
  ),
];

/* ---------------- formatting ---------------- */

/** 0.005 -> "5 mm", 0.46 -> "46 cm", 25 -> "25 m", 12742000 -> "12,742 km" */
export function formatSize(sizeM: number): string {
  if (sizeM < 0.01) return `${Math.round(sizeM * 1000)} mm`;
  if (sizeM < 1) return `${Math.round(sizeM * 100)} cm`;
  if (sizeM < 1000) {
    const n = Math.round(sizeM * 100) / 100;
    return `${n} m`;
  }
  return `${Math.round(sizeM / 1000).toLocaleString("en-US")} km`;
}

/** 22072 -> "22,072 km²", 17098246 -> "17,098,246 km²" */
export function formatArea(areaKm2: number): string {
  return `${Math.round(areaKm2).toLocaleString("en-US")} km²`;
}

function dimensionWord(d: SizeDimension): string {
  switch (d) {
    case "length":
      return "long";
    case "height":
      return "tall";
    case "diameter":
      return "across";
    case "wingspan":
      return "wingspan";
    case "area":
      return "in area";
  }
}

/** "25 m long", "330 m tall", "12,742 km across", "2.3 m wingspan",
    "22,072 km² in area" */
export function sizeLabel(item: SizeItem): string {
  if (item.dimension === "area" && item.areaKm2 !== undefined) {
    return `${formatArea(item.areaKm2)} in area`;
  }
  return `${formatSize(item.sizeM)} ${dimensionWord(item.dimension)}`;
}

/**
 * The ratio of the compared quantities: for area items the ratio of
 * the AREAS (not the drawn sides), otherwise the ratio of the sizes.
 * Used for the reveal's "X is N× the size of Y" line, where the area
 * ratio is the honest number. (Scoring still uses the outline's
 * scale — see the research notes — so this is display-only.)
 */
export function sizeRatio(a: SizeItem, b: SizeItem): number {
  if (
    a.dimension === "area" &&
    b.dimension === "area" &&
    a.areaKm2 !== undefined &&
    b.areaKm2 !== undefined
  ) {
    return a.areaKm2 / b.areaKm2;
  }
  return a.sizeM / b.sizeM;
}

/* ---------------- scoring ---------------- */

/** Round weights by position: later rounds count more. Perfect run = 1000. */
export const ROUND_WEIGHTS = [1, 1, 2, 3, 3];

/* Score anchors by factor off: [factor, points]. Between anchors the
   score is interpolated linearly in log(factor), so being 2x too big
   and 1/2x too small score the same. */
const SCORE_ANCHORS: [number, number][] = [
  [1.05, 100],
  [1.15, 90],
  [1.5, 63],
  [2, 37],
  [3, 10],
  [4, 0],
];

/** factor >= 1 (1 = exact). Returns 0–100. */
export function scoreFromFactor(factor: number): number {
  if (factor <= SCORE_ANCHORS[0][0]) return 100;
  const last = SCORE_ANCHORS[SCORE_ANCHORS.length - 1];
  if (factor >= last[0]) return 0;
  for (let i = 0; i < SCORE_ANCHORS.length - 1; i++) {
    const [f0, s0] = SCORE_ANCHORS[i];
    const [f1, s1] = SCORE_ANCHORS[i + 1];
    if (factor >= f0 && factor <= f1) {
      const t =
        (Math.log(factor) - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
      return Math.round(s0 + (s1 - s0) * t);
    }
  }
  return 0;
}

export function verdictFor(score: number): string {
  if (score >= 100) return "Spot on!";
  if (score >= 90) return "Nearly perfect";
  if (score >= 70) return "Very close";
  if (score >= 40) return "In the ballpark";
  if (score >= 10) return "Way off";
  return "Miles away";
}

/* ---------------- dealing ---------------- */

export interface SizeRound {
  target: SizeItem;
  ref: SizeItem;
}

/** size-ratio bands by round: early rounds pair closer things,
    later rounds pair things further apart — most often 3x to 6.5x
    apart, where zoom matters. */
const ROUND_BANDS: [number, number][] = [
  [1.2, 3],
  [1.2, 3],
  [3, 6.5],
  [3, 6.5],
  [3, 6.5],
];

function inBand(ratio: number, [lo, hi]: [number, number]): boolean {
  return ratio >= lo && ratio <= hi;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Deal 5 rounds. Nothing is dealt twice in a run, and items dealt
 * recently (last runs) are skipped while others remain: targets and
 * refs are tried least-recently-dealt first, and a target whose only
 * in-band partners were dealt in the last two runs is only used when
 * nothing cooler can pair. Each pair's ratio sits in the round's
 * band; the target/ref roles are assigned at random so the player
 * sometimes resizes the bigger thing.
 */
export function dealRun(recentIds: string[]): SizeRound[] {
  const used = new Set<string>();
  const rounds: SizeRound[] = [];
  /* Recency rank (`recentIds` is most-recent-first): items never dealt
     recently come first; among recently dealt items the least recently
     dealt comes first. Ranking — not a binary recent/not flag — keeps
     the 150-item memory meaningful with a catalogue smaller than 150:
     once every item is "recent" it degrades to least-recently-dealt
     first instead of going flat. */
  const recency = new Map<string, number>();
  recentIds.forEach((id, i) => {
    if (!recency.has(id)) recency.set(id, -i);
  });
  const byRecency = (a: SizeItem, b: SizeItem) =>
    (recency.get(a.id) ?? -Infinity) - (recency.get(b.id) ?? -Infinity);
  /* items dealt in the last two runs are "hot" */
  const hot = new Set(recentIds.slice(0, 20));

  for (let r = 0; r < 5; r++) {
    const band = ROUND_BANDS[r];
    const pool = shuffle(
      SIZE_ITEMS.filter((it) => !used.has(it.id))
    ).sort(byRecency);

    // every target that can pair, with its least-recently-dealt ref
    let candidates: {
      target: SizeItem;
      ref: SizeItem;
      hotRef: boolean;
    }[] = [];
    for (const target of pool) {
      const refs = shuffle(
        SIZE_ITEMS.filter(
          (it) =>
            it.id !== target.id &&
            !used.has(it.id) &&
            /* area items pair with area items only — never with a
               length/height/diameter item */
            (it.dimension === "area") === (target.dimension === "area") &&
            inBand(
              Math.max(target.sizeM, it.sizeM) / Math.min(target.sizeM, it.sizeM),
              band
            )
        )
      ).sort(byRecency);
      if (!refs.length) continue;
      // refs[0] is the coolest valid ref, so if it is hot, all of them are
      candidates.push({ target, ref: refs[0], hotRef: hot.has(refs[0].id) });
    }
    // one round per run is an area round when countries can pair:
    // round 3 (index 2) takes an area pair if any is available
    if (r === 2) {
      const areaCandidates = candidates.filter(
        (c) => c.target.dimension === "area"
      );
      if (areaCandidates.length) candidates = areaCandidates;
    }
    // stable sort: candidates with a cool ref first, least-recent
    // target first within each group
    candidates.sort((a, b) => Number(a.hotRef) - Number(b.hotRef));

    const pick = candidates[0];
    if (pick) {
      used.add(pick.target.id);
      used.add(pick.ref.id);
      // randomise which of the pair the player resizes
      if (Math.random() < 0.5) rounds.push({ target: pick.target, ref: pick.ref });
      else rounds.push({ target: pick.ref, ref: pick.target });
      continue;
    }

    // fallback (should not happen with this catalogue): any two unused
    // items of the same kind — area with area, linear with linear
    const rest = shuffle(SIZE_ITEMS.filter((it) => !used.has(it.id)));
    const areaRest = rest.filter((it) => it.dimension === "area");
    const linearRest = rest.filter((it) => it.dimension !== "area");
    const pair = areaRest.length >= 2 ? areaRest : linearRest;
    if (pair.length >= 2) {
      used.add(pair[0].id);
      used.add(pair[1].id);
      rounds.push({ target: pair[0], ref: pair[1] });
    }
  }
  return rounds;
}

/**
 * The catalogue item closest in size to `item` (excluding `exclude`),
 * for the reveal's familiar-terms comparison. Only returned when it
 * is within 1.5x, so the comparison stays honest.
 */
export function nearestFamiliar(
  item: SizeItem,
  exclude: string[]
): SizeItem | null {
  let best: SizeItem | null = null;
  let bestGap = Infinity;
  for (const it of SIZE_ITEMS) {
    if (it.id === item.id || exclude.includes(it.id)) continue;
    /* only compare like with like — a country is familiar next to
       another country, never next to a length item */
    if ((it.dimension === "area") !== (item.dimension === "area")) continue;
    const gap = Math.abs(Math.log(it.sizeM / item.sizeM));
    if (gap < bestGap) {
      bestGap = gap;
      best = it;
    }
  }
  return best && bestGap <= Math.log(1.5) ? best : null;
}
