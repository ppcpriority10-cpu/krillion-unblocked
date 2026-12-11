/**
 * Otto — daily seek-and-find data + seeded scene generator.
 *
 * Every visitor on the same calendar day gets the identical crowd:
 * the scene, the target ("Otto") and the hiding place are all derived
 * from the date alone via a seeded PRNG. The figures are drawn in code
 * as inline SVG (see OttoGame.tsx) — no image assets.
 *
 * Decoy design: most decoys deliberately share PART of the target's
 * look (same species but a different scarf; same scarf on a different
 * animal; same hat but a different top; same top but a different hat),
 * so no single feature identifies Otto — the player must match the
 * whole combination. No decoy ever matches the full combination.
 */

import { mulberry32, seedFromString } from "@/lib/daily";

/* ---------- world + rules ---------- */

export const WORLD_W = 3200;
export const WORLD_H = 2000;
export const FIGURE_COUNT = 500;
/** The horizon line: everything above it is sky, everything below it
    is ground. Must match the renderer's horizon (WORLD_H * 0.3 in
    OttoGame.tsx) — figures and props live on the ground only, never
    in the sky band. */
export const HORIZON_Y = WORLD_H * 0.3; // 600
/** Lowest y a figure's centre (or a prop's centre) may sit: far
    enough below the horizon that even the largest figure's head
    (tallest rabbit ears reach ~53 units above the centre, × up to
    ~1.24 combined scale at the top row in v46) never pokes into
    the sky. */
export const GROUND_MIN_Y = HORIZON_Y + 72; // 672
export const PAINT_MS = 2100; // "painting in" delay before the clock starts
export const WRONG_TAP_PENALTY_MS = 10_000;
export const HINT_PENALTY_MS = 60_000;
export const MAX_HINTS = 3;

/* ---------- species ---------- */

export type SpeciesId = "fox" | "bear" | "rabbit" | "cat" | "owl" | "penguin";

export interface SpeciesDef {
  id: SpeciesId;
  label: string;
}

export const SPECIES: SpeciesDef[] = [
  { id: "fox", label: "fox" },
  { id: "bear", label: "bear" },
  { id: "rabbit", label: "rabbit" },
  { id: "cat", label: "cat" },
  { id: "owl", label: "owl" },
  { id: "penguin", label: "penguin" },
];

export const speciesLabel = (id: SpeciesId): string =>
  SPECIES.find((s) => s.id === id)?.label ?? id;

/* ---------- colours (shared palette for scarves, hats and tops) ---------- */

export interface ColourDef {
  name: string;
  hex: string;
  dark: string; // darker shade, used for stripes / shading
}

export const COLOURS: ColourDef[] = [
  { name: "red", hex: "#BE4638", dark: "#8E332A" },
  { name: "blue", hex: "#2F6FA8", dark: "#235A88" },
  { name: "green", hex: "#3F8A54", dark: "#2C6B40" },
  { name: "yellow", hex: "#D9A83F", dark: "#A87E2E" },
  { name: "purple", hex: "#7E5AA6", dark: "#5D4280" },
  { name: "orange", hex: "#D1703A", dark: "#A8542A" },
  { name: "pink", hex: "#D6748F", dark: "#AE5270" },
  { name: "teal", hex: "#2E948D", dark: "#216E69" },
];

export const colourByName = (name: string): ColourDef =>
  COLOURS.find((c) => c.name === name) ?? COLOURS[0];

/* ---------- scarves, hats, tops, carried items ---------- */

export type ScarfPattern = "striped" | "plain" | "dotted";
export const SCARF_PATTERNS: ScarfPattern[] = ["striped", "plain", "dotted"];

export type HatType = "cap" | "beanie" | "tophat" | "sunhat";
export const HAT_TYPES: { id: HatType; label: string }[] = [
  { id: "cap", label: "cap" },
  { id: "beanie", label: "beanie" },
  { id: "tophat", label: "top hat" },
  { id: "sunhat", label: "sun hat" },
];

export const hatLabel = (id: HatType): string =>
  HAT_TYPES.find((h) => h.id === id)?.label ?? id;

export type ItemId = "book" | "umbrella" | "balloon" | "fish";
export const ITEMS: { id: ItemId; label: string }[] = [
  { id: "book", label: "a book" },
  { id: "umbrella", label: "an umbrella" },
  { id: "balloon", label: "a balloon" },
  { id: "fish", label: "a fish" },
];

export const itemLabel = (id: ItemId): string =>
  ITEMS.find((i) => i.id === id)?.label ?? id;

/* ---------- scene themes (rotate by day) ---------- */

export type DecorKind =
  | "tree"
  | "bush"
  | "flower"
  | "lamp"
  | "bench"
  | "stall"
  | "boat"
  | "crate"
  | "pine"
  | "fence"
  /* famous places: Lisbon / Cliffs of Moher / Edinburgh / Prague /
     Budapest landmarks (exactly once per scene, via the landmark
     block below — never in the random pool) + small pool props */
  | "lisbontram"
  | "lisboncastle"
  | "lisbonbridge"
  | "lisbontile"
  | "mohertower"
  | "moherstack"
  | "moherwall"
  | "edinburghcastle"
  | "edinburghspire"
  | "edinburghbagpiper"
  | "praguebridge"
  | "pragueclock"
  | "praguecastle"
  | "budapestparliament"
  | "budapestbridge"
  | "budapestbastion"
  | "fountain"
  /* famous places — Dubrovnik, Banaue Rice Terraces, Petronas
     Towers, Marina Bay Sands, Mount Everest (landmarks, exactly
     once per scene via the landmark block — never in the pool) */
  | "oldtownwall"
  | "dubbell"
  | "dubcannon"
  | "ricehut"
  | "ricegranary"
  | "ricepalm"
  | "twintowers"
  | "petpalm"
  | "petfountain"
  | "boatbuilding"
  | "supertree"
  | "sgflyer"
  | "everestflags"
  | "everesthut"
  | "everesttent"
  | "house"
  | "barrel"
  /* famous places — Blue Lagoon, Iceland (landmarks, exactly once
     per scene via the landmark block — never in the pool) */
  | "lagoonpool"
  | "lagoonrock"
  /* famous places — Geirangerfjord, Norway */
  | "fjordfarm"
  | "geirangerfall"
  /* famous places — Lapland (logcabin + snowman are landmarks;
     reindeer is a small background prop, in the pool) */
  | "logcabin"
  | "laplandsnowman"
  | "reindeer"
  /* famous places — Nyhavn, Copenhagen */
  | "nyhavnhouse"
  | "nyhavnship"
  /* famous places — Hallstatt, Austria (church + house are
     landmarks; swan is a small background prop, in the pool) */
  | "lakesidechurch"
  | "hallstatthouse"
  | "swan"
  | "umbrella"
  /* famous places — Sagrada Familia, Barcelona (landmarks, exactly
     once per scene via the landmark block — never in the pool) */
  | "sagradatower"
  | "mosaicbench"
  /* famous places — Banff National Park */
  | "banffcanoe"
  | "banfflodge"
  /* famous places — Grand Palace, Bangkok */
  | "goldenpalace"
  | "thaispire"
  /* famous places — Ha Long Bay */
  | "junkboat"
  | "halongkarst"
  /* famous places — Gyeongbokgung Palace, Seoul */
  | "koreanpalace"
  | "koreanpavilion"
  /* famous places — Milford Sound */
  | "fjordfall"
  | "milfordpeak"
  | "pond"
  | "sign"
  /* famous places (v47): landmarks for Tiger's Nest, Sigiriya,
     Bagan, Maasai Mara and Iguazu Falls — landmark-only kinds,
     placed exactly once per scene via the landmark block below,
     never in the random decor pool */
  | "cliffmonastery"
  | "prayerflags"
  | "bhutanchorten"
  | "rockfortress"
  | "liongate"
  | "junglepond"
  | "bagantemple"
  | "baganpagoda"
  | "acacia"
  | "safarigiraffe"
  | "safarizebra"
  | "iguazufalls"
  | "fallsplatform"
  | "playground"
  | "flowerbed"
  | "clocktower"
  | "lighthouse"
  | "fishingnet"
  | "pier"
  | "seagull"
  | "bunting"
  | "cart"
  /* famous-place landmarks (exactly once per scene, via the
     landmark block below — never in the random pool) + Rio palms */
  | "incaruin"
  | "christstatue"
  | "steppyramid"
  | "burjkhalifa"
  | "alpschalet"
  | "riopalm"
  /* famous places (v47 — Red Square / Rome / Giza / Petra /
     Cappadocia / Cape Town). Landmark kinds live in the landmark
     block below, never in the random pool. */
  | "colosseum"
  | "ruincolumn"
  | "triumphalarch"
  | "pyramid"
  | "sphinx"
  | "palmtree"
  | "treasury"
  | "petratomb"
  | "fairychimney"
  | "cavehouse"
  | "rockchurch"
  | "tablecablecar"
  | "capetowncastle"
  /* v46 fairground landmarks (exactly once per scene, via the
     landmark block below — never in the random pool) */
  | "carousel"
  | "duckpond"
  | "picnic"
  | "bandstand"
  | "kite"
  | "statue"
  | "flowerstall"
  | "toystall"
  | "foodstall"
  | "ship"
  | "fishstall"
  | "lobsterpots"
  | "beachhuts"
  | "divingboard"
  | "ferriswheel"
  | "puppetbooth"
  | "fortunetent"
  | "sweetstall"
  /* famous-place landmarks + decor (original code-drawn art):
     tajmahal / watchtower / kyotopagoda / kyototorii / templegate /
     angkortower are landmarks (exactly once per scene, via the
     landmark block below — never in the random pool); balipalm and
     jungleruin ride the seeded random pool */
  | "tajmahal"
  | "watchtower"
  | "kyotopagoda"
  | "kyototorii"
  | "templegate"
  | "balipalm"
  | "angkortower"
  | "jungleruin"
  /* v46 small life details (seeded, in the random pool) */
  | "butterfly"
  | "bee"
  | "fallingleaf"
  | "balloon"
  | "puddle"
  | "picnicblanket"
  | "washingline"
  /* famous-place landmarks (exactly once per scene, via the
     landmark block below — never in the random pool) */
  | "eiffeltower"
  | "bigben"
  | "fairycastle"
  | "dutchwindmill"
  | "canalhouse"
  | "bluedome"
  /* famous-place decor (seeded, in the random pool) */
  | "redbus"
  | "phonebox"
  | "bicycle";

export interface OttoTheme {
  id: string;
  label: string;
  skyTop: string;
  skyBottom: string;
  ground: string;
  path: string;
  decorKinds: DecorKind[];
  /* --- visual-only dressing (no effect on the scene logic) --- */
  /** distant silhouette band at the horizon (tree line / skyline / sea / rooftops) */
  far: string;
  farDark: string;
  /** soft mid-ground tint just below the horizon */
  mid: string;
  /** darker shade of the ground, for texture speckles and tufts */
  groundDark: string;
  /** small accent colour for distant details (roofs, sails, flags) */
  accent: string;
  /** rolling-hill colours for the distant landscape */
  hill: string;
  hillDark: string;
  /** lighter ground tint, for soft sunlit meadow patches */
  groundLight: string;
  /** water colours (sea band, pond, fountain) */
  water: string;
  waterDark: string;
  /** cottage / building colours for houses and skyline walls */
  wall: string;
  roof: string;
  /** foliage colours, so trees and bushes match the theme */
  leaf: string;
  leafDark: string;
}

export const THEMES: OttoTheme[] = [
  {
    id: "park",
    label: "Central Park, New York",
    skyTop: "#5E9BD0",
    skyBottom: "#F2EAC6",
    ground: "#74A85E",
    path: "#DCC287",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "house", "pond", "sign", "flowerbed", "fountain", "butterfly", "bee", "fallingleaf", "balloon", "picnicblanket", "bunting"],
    far: "#4A8A50",
    farDark: "#386E40",
    mid: "#95BC7E",
    groundDark: "#5A8F58",
    accent: "#D96C3F",
    hill: "#6FAE63",
    hillDark: "#599A51",
    groundLight: "#A9C97F",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#F0E2C0",
    roof: "#A8553F",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "eiffel",
    label: "the Eiffel Tower, Paris",
    skyTop: "#7FB0D9",
    skyBottom: "#F7EFD2",
    ground: "#7FAE6B",
    path: "#E0C793",
    decorKinds: ["tree", "lamp", "bench", "flower", "flowerbed", "fountain", "bush", "butterfly", "bee", "balloon", "picnicblanket", "sign", "house"],
    far: "#8FA8B8",
    farDark: "#6E8A9C",
    mid: "#A8C49A",
    groundDark: "#64945A",
    accent: "#B0603F",
    hill: "#8FAE7E",
    hillDark: "#749A66",
    groundLight: "#A9C97F",
    water: "#6FA8C9",
    waterDark: "#4A86A8",
    wall: "#F2E6CC",
    roof: "#9C6B52",
    leaf: "#4A9458",
    leafDark: "#35704A",
  },
  {
    id: "bigben",
    label: "Big Ben, London",
    skyTop: "#7FA3C4",
    skyBottom: "#EFE8D2",
    ground: "#7E9E72",
    path: "#CDBB96",
    decorKinds: ["lamp", "bench", "bush", "flower", "flowerbed", "redbus", "phonebox", "butterfly", "fallingleaf", "balloon", "sign", "house", "tree"],
    far: "#7E93AC",
    farDark: "#5F748C",
    mid: "#9DB39A",
    groundDark: "#64855C",
    accent: "#C94F3D",
    hill: "#8AA088",
    hillDark: "#6E8570",
    groundLight: "#A9C49A",
    water: "#5E8CA3",
    waterDark: "#3E6B84",
    wall: "#E8DCC2",
    roof: "#6B5A4A",
    leaf: "#4A7A52",
    leafDark: "#35603E",
  },
  {
    id: "neuschwanstein",
    label: "Neuschwanstein Castle",
    skyTop: "#5F96D6",
    skyBottom: "#E8F0E0",
    ground: "#6FA866",
    path: "#D9C88F",
    decorKinds: ["pine", "tree", "bush", "flower", "flowerbed", "bench", "fence", "house", "pond", "butterfly", "bee", "fallingleaf", "picnicblanket"],
    far: "#5E8AA8",
    farDark: "#476E8A",
    mid: "#9CC49A",
    groundDark: "#578A52",
    accent: "#C94F3D",
    hill: "#7FAE74",
    hillDark: "#648F5C",
    groundLight: "#A9C97F",
    water: "#4E9AC4",
    waterDark: "#35759E",
    wall: "#F5EDD8",
    roof: "#3E6FA8",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "amsterdam",
    label: "Amsterdam Canals",
    skyTop: "#7FB0D9",
    skyBottom: "#F2EAD0",
    ground: "#8AA876",
    path: "#C9B28A",
    decorKinds: ["bicycle", "lamp", "bench", "flower", "flowerbed", "bush", "tree", "house", "boat", "sign", "butterfly", "bee", "puddle", "bunting"],
    far: "#8A9BA8",
    farDark: "#6E7E8C",
    mid: "#A8BC9A",
    groundDark: "#6E8F5C",
    accent: "#D96C3F",
    hill: "#8FAE7E",
    hillDark: "#749A66",
    groundLight: "#B5CD9A",
    water: "#4E8AA8",
    waterDark: "#35657E",
    wall: "#F0E2C0",
    roof: "#A8553F",
    leaf: "#4A9458",
    leafDark: "#35704A",
  },
  {
    id: "santorini",
    label: "Santorini",
    skyTop: "#4E96D6",
    skyBottom: "#FBEFC4",
    ground: "#D9CDB4",
    path: "#EFE8D8",
    decorKinds: ["lamp", "bench", "flower", "flowerbed", "bush", "umbrella", "house", "sign", "butterfly", "bee", "balloon", "puddle"],
    far: "#7FB0D9",
    farDark: "#5E93C4",
    mid: "#E3DAC2",
    groundDark: "#B8A888",
    accent: "#2E6FB4",
    hill: "#A8C4D9",
    hillDark: "#8AA8C4",
    groundLight: "#EDE6D4",
    water: "#3E8AC4",
    waterDark: "#2C6B9E",
    wall: "#FFFFFF",
    roof: "#2E6FB4",
    leaf: "#5E8A6B",
    leafDark: "#456B52",
  },
  {
    id: "square",
    label: "Red Square, Moscow",
    skyTop: "#7E9CC4",
    skyBottom: "#F6E3CE",
    ground: "#A87E6E",
    path: "#C9A68F",
    decorKinds: ["lamp", "bench", "bush", "flower", "fountain", "umbrella", "sign", "house", "stall", "flowerbed", "butterfly", "fallingleaf", "balloon", "washingline"],
    far: "#8A5A52",
    farDark: "#6E443E",
    mid: "#B98A78",
    groundDark: "#8A6656",
    accent: "#C0392B",
    hill: "#9A6A5E",
    hillDark: "#7E5348",
    groundLight: "#C4A08C",
    water: "#7FA8BE",
    waterDark: "#5A869C",
    wall: "#D9B8A6",
    roof: "#A83A2E",
    leaf: "#557A52",
    leafDark: "#3E5E3C",
  },
  {
    id: "colosseum",
    label: "the Colosseum, Rome",
    skyTop: "#7FB2D9",
    skyBottom: "#FBEFD2",
    ground: "#C9B28A",
    path: "#D9C79A",
    decorKinds: ["ruincolumn", "pine", "bush", "flower", "lamp", "bench", "fountain", "sign", "house", "stall", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon"],
    far: "#A8875F",
    farDark: "#8A6D4C",
    mid: "#D3BC92",
    groundDark: "#A68F6A",
    accent: "#A84A3A",
    hill: "#B39B6E",
    hillDark: "#9A8460",
    groundLight: "#DCC9A0",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#E8D9B8",
    roof: "#A8553F",
    leaf: "#5B8A4E",
    leafDark: "#43683A",
  },
  {
    id: "pyramids",
    label: "the Pyramids of Giza",
    skyTop: "#8FC0E8",
    skyBottom: "#FDEEC8",
    ground: "#D9B878",
    path: "#C4A05E",
    decorKinds: ["palmtree", "bush", "flower", "lamp", "bench", "stall", "sign", "house", "crate", "butterfly", "bee", "balloon", "fallingleaf"],
    far: "#C4A05E",
    farDark: "#A8844A",
    mid: "#E0C488",
    groundDark: "#B3945C",
    accent: "#2F6FA8",
    hill: "#D3B06E",
    hillDark: "#B89454",
    groundLight: "#E8D29A",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#E8D5A8",
    roof: "#A8844A",
    leaf: "#4E8A4E",
    leafDark: "#38663A",
  },
  {
    id: "petra",
    label: "Petra",
    skyTop: "#A8C4DE",
    skyBottom: "#F9E6CE",
    ground: "#C98A6A",
    path: "#B87A5C",
    decorKinds: ["bush", "flower", "lamp", "bench", "stall", "sign", "house", "crate", "barrel", "butterfly", "bee", "balloon", "fallingleaf"],
    far: "#B06A4E",
    farDark: "#8F5240",
    mid: "#D29A78",
    groundDark: "#A86E52",
    accent: "#7A3A2E",
    hill: "#C07A5A",
    hillDark: "#A86348",
    groundLight: "#DEAA86",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#E0A888",
    roof: "#8F5240",
    leaf: "#6E8F4E",
    leafDark: "#526B38",
  },
  {
    id: "cappadocia",
    label: "Cappadocia",
    skyTop: "#7FB2D9",
    skyBottom: "#FDEBD0",
    ground: "#C9A06E",
    path: "#D9BC8C",
    decorKinds: ["cavehouse", "pine", "bush", "flower", "lamp", "bench", "stall", "sign", "house", "balloon", "butterfly", "bee", "fallingleaf"],
    far: "#B08A5E",
    farDark: "#8F6E4A",
    mid: "#D3B07E",
    groundDark: "#A8845A",
    accent: "#C94F3D",
    hill: "#BE9A68",
    hillDark: "#A2825A",
    groundLight: "#DCC39A",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#E8D3A8",
    roof: "#A8845A",
    leaf: "#6E8F4E",
    leafDark: "#526B38",
  },
  {
    id: "tablemountain",
    label: "Table Mountain, Cape Town",
    skyTop: "#5F9CC4",
    skyBottom: "#EFE9C8",
    ground: "#8FA88A",
    path: "#C9B48A",
    decorKinds: ["pine", "bush", "flower", "lamp", "bench", "house", "stall", "sign", "fountain", "butterfly", "bee", "balloon", "fallingleaf"],
    far: "#6E8FA3",
    farDark: "#55748A",
    mid: "#A3B4A0",
    groundDark: "#74896E",
    accent: "#C94F3D",
    hill: "#7FA08F",
    hillDark: "#648374",
    groundLight: "#A8BFA4",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#EDE0C2",
    roof: "#A04E3C",
    leaf: "#4E7A5A",
    leafDark: "#38604A",
  },
  {
    id: "harbour",
    label: "Sydney Harbour",
    skyTop: "#4E9BD8",
    skyBottom: "#F2EAC8",
    ground: "#C4B28A",
    path: "#B89A6B",
    decorKinds: ["boat", "crate", "lamp", "bush", "barrel", "house", "pond", "sign", "fishingnet", "puddle", "butterfly"],
    far: "#2E7FB4",
    farDark: "#1F5E8C",
    mid: "#A8C4D4",
    groundDark: "#A08A66",
    accent: "#C94F3D",
    hill: "#5FA0C4",
    hillDark: "#3E7FA8",
    groundLight: "#DCCFA6",
    water: "#2E8FC9",
    waterDark: "#1F6A9C",
    wall: "#F2E6C8",
    roof: "#A04E3C",
    leaf: "#4E8A5A",
    leafDark: "#3A6B44",
  },
  {
    id: "tajmahal",
    label: "the Taj Mahal, Agra",
    skyTop: "#7FB2D9",
    skyBottom: "#F9EFD2",
    ground: "#7FA86B",
    path: "#E8D9B0",
    decorKinds: ["tree", "bush", "flower", "lamp", "bench", "fountain", "pond", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon"],
    far: "#5E8A5E",
    farDark: "#476B47",
    mid: "#A9C48C",
    groundDark: "#648A55",
    accent: "#C9A227",
    hill: "#7FA86B",
    hillDark: "#648A55",
    groundLight: "#A9C97F",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#F5F0E1",
    roof: "#D9D2C0",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "greatwall",
    label: "the Great Wall of China",
    skyTop: "#6FA8D6",
    skyBottom: "#F3EDC8",
    ground: "#7D9A62",
    path: "#C4A878",
    decorKinds: ["pine", "tree", "bush", "flower", "fence", "sign", "lamp", "bench", "butterfly", "bee", "fallingleaf"],
    far: "#5E7A52",
    farDark: "#47603F",
    mid: "#9DB484",
    groundDark: "#64804E",
    accent: "#A8553F",
    hill: "#6F9463",
    hillDark: "#587A4E",
    groundLight: "#A9C97F",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#C4B49A",
    roof: "#8A6B4A",
    leaf: "#3F7A4B",
    leafDark: "#2C5E38",
  },
  {
    id: "kyoto",
    label: "Kyoto",
    skyTop: "#7FA8D6",
    skyBottom: "#FBEFD2",
    ground: "#7BA86B",
    path: "#D9C9A8",
    decorKinds: ["tree", "bush", "flower", "lamp", "bench", "pond", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon"],
    far: "#D9A0B0",
    farDark: "#B07A90",
    mid: "#A9C48C",
    groundDark: "#648A55",
    accent: "#C94F3D",
    hill: "#8A9A7A",
    hillDark: "#6B7A5E",
    groundLight: "#A9C97F",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#F0E2C0",
    roof: "#7A4A3A",
    leaf: "#E89AB0",
    leafDark: "#C97A94",
  },
  {
    id: "bali",
    label: "Bali",
    skyTop: "#5F9CC4",
    skyBottom: "#F3EAC8",
    ground: "#7FA86B",
    path: "#CDA878",
    decorKinds: ["balipalm", "tree", "bush", "flower", "lamp", "bench", "pond", "sign", "butterfly", "bee", "fallingleaf", "balloon"],
    far: "#4E86A3",
    farDark: "#3A6B87",
    mid: "#96B484",
    groundDark: "#648A55",
    accent: "#C94F3D",
    hill: "#6F97AB",
    hillDark: "#4E86A3",
    groundLight: "#A9C97F",
    water: "#3E9BC9",
    waterDark: "#2E7AA3",
    wall: "#E8D9B8",
    roof: "#8A5A3A",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "angkor",
    label: "Angkor Wat",
    skyTop: "#7FA8C4",
    skyBottom: "#F3EAC8",
    ground: "#6B8A52",
    path: "#B89A6B",
    decorKinds: ["jungleruin", "tree", "pine", "bush", "flower", "pond", "sign", "butterfly", "bee", "fallingleaf"],
    far: "#4E6B3E",
    farDark: "#3A5230",
    mid: "#8AA86B",
    groundDark: "#55703F",
    accent: "#C9A227",
    hill: "#6B8A52",
    hillDark: "#55703F",
    groundLight: "#93B06B",
    water: "#5E8A6B",
    waterDark: "#476B52",
    wall: "#C4B49A",
    roof: "#8A6B4A",
    leaf: "#3F7A4B",
    leafDark: "#2C5E38",
  },
  {
    id: "market",
    label: "Marrakech, Morocco",
    skyTop: "#7FA8D0",
    skyBottom: "#FBE7B8",
    ground: "#C08A5A",
    path: "#D9B078",
    decorKinds: ["stall", "crate", "flower", "lamp", "barrel", "umbrella", "house", "sign", "bunting", "butterfly", "bee", "balloon"],
    far: "#B0703C",
    farDark: "#8F5630",
    mid: "#D2A878",
    groundDark: "#9C6B42",
    accent: "#1F5FA8",
    hill: "#C99A5F",
    hillDark: "#B0703C",
    groundLight: "#D9B078",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#E8C88F",
    roof: "#A8553F",
    leaf: "#5E8A4B",
    leafDark: "#456B38",
  },
  {
    id: "machu",
    label: "Machu Picchu",
    skyTop: "#6FA8D6",
    skyBottom: "#EFE9C8",
    ground: "#7FA05C",
    path: "#B8A078",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon", "bunting", "puddle"],
    far: "#5E8A6A",
    farDark: "#4A7055",
    mid: "#93B078",
    groundDark: "#648548",
    accent: "#8A6B3F",
    hill: "#7FA88A",
    hillDark: "#5E8A6A",
    groundLight: "#A3C07F",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#C9BFA8",
    roof: "#8A6B3F",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "rio",
    label: "Rio de Janeiro",
    skyTop: "#4E9BD8",
    skyBottom: "#FDEFC4",
    ground: "#E8D9A8",
    path: "#D9C48F",
    decorKinds: ["riopalm", "tree", "bush", "flower", "bench", "umbrella", "sign", "crate", "barrel", "butterfly", "bee", "balloon", "bunting", "puddle"],
    far: "#3E86A8",
    farDark: "#2C6B87",
    mid: "#C9B895",
    groundDark: "#C9B078",
    accent: "#2E9B5B",
    hill: "#5FA88A",
    hillDark: "#4E86A3",
    groundLight: "#F2E6B8",
    water: "#3E86A8",
    waterDark: "#2C6B87",
    wall: "#F2E3BE",
    roof: "#C94F3D",
    leaf: "#2E8A54",
    leafDark: "#1F6B40",
  },
  {
    id: "chichen",
    label: "Chichen Itza",
    skyTop: "#6FA8D6",
    skyBottom: "#F3EDC8",
    ground: "#7FA05C",
    path: "#B8A078",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon", "bunting", "puddle"],
    far: "#3F7A4A",
    farDark: "#2C5E38",
    mid: "#93B078",
    groundDark: "#648548",
    accent: "#C07F2E",
    hill: "#5E9460",
    hillDark: "#4A7055",
    groundLight: "#A3C07F",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#D9C49A",
    roof: "#8A6B3F",
    leaf: "#2E7A44",
    leafDark: "#1F5E33",
  },
  {
    id: "burj",
    label: "the Burj Khalifa, Dubai",
    skyTop: "#5F9CC4",
    skyBottom: "#F6EAD0",
    ground: "#D9C49A",
    path: "#C9B078",
    decorKinds: ["lamp", "bench", "bush", "flower", "sign", "crate", "umbrella", "butterfly", "bee", "balloon", "bunting", "puddle", "fence"],
    far: "#8A9AA8",
    farDark: "#6B7E8C",
    mid: "#E3D5B0",
    groundDark: "#B8A078",
    accent: "#2E7FC2",
    hill: "#C9B895",
    hillDark: "#A89878",
    groundLight: "#EBDDB8",
    water: "#3E86A8",
    waterDark: "#2C6B87",
    wall: "#EDE0C2",
    roof: "#7E8890",
    leaf: "#55806A",
    leafDark: "#3F6350",
  },
  {
    id: "alps",
    label: "the Swiss Alps",
    skyTop: "#5F9CC4",
    skyBottom: "#E8F2F7",
    ground: "#E8EDF0",
    path: "#D9DEE2",
    decorKinds: ["pine", "tree", "bush", "flower", "bench", "fence", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "balloon", "bunting", "puddle"],
    far: "#7E93AC",
    farDark: "#5F748C",
    mid: "#DCE6EC",
    groundDark: "#B8C4CC",
    accent: "#A84A3A",
    hill: "#A8B8C4",
    hillDark: "#8A9AA8",
    groundLight: "#F5F8FA",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#8B5A2B",
    roof: "#F2F5F7",
    leaf: "#2E6B4A",
    leafDark: "#1F4E36",
  },
  {
    id: "sagrada",
    label: "the Sagrada Familia, Barcelona",
    skyTop: "#7FB0D9",
    skyBottom: "#F7EBC8",
    ground: "#B9A98C",
    path: "#D9C49A",
    decorKinds: ["tree", "lamp", "bench", "flower", "fountain", "house", "sign", "flowerbed", "butterfly", "balloon", "bunting", "puddle"],
    far: "#8A9BA8",
    farDark: "#6B7F8C",
    mid: "#C4B79A",
    groundDark: "#96856B",
    accent: "#D96C3F",
    hill: "#93A8B5",
    hillDark: "#7C93A3",
    groundLight: "#D3C5A6",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#EFE0BC",
    roof: "#B85C3F",
    leaf: "#4E8A5A",
    leafDark: "#38663F",
  },
  {
    id: "banff",
    label: "Banff National Park",
    skyTop: "#5F9CC4",
    skyBottom: "#E8F2E4",
    ground: "#7FA86B",
    path: "#D9C9A0",
    decorKinds: ["pine", "tree", "bush", "flower", "pond", "bench", "fence", "house", "sign", "butterfly", "bee", "fallingleaf", "picnicblanket"],
    far: "#5E8A6E",
    farDark: "#476B56",
    mid: "#9CC19A",
    groundDark: "#5E8A57",
    accent: "#C94F3D",
    hill: "#6FA07A",
    hillDark: "#578A64",
    groundLight: "#A9CF8F",
    water: "#3EC6C0",
    waterDark: "#1F9A94",
    wall: "#E8DCC0",
    roof: "#7A4E24",
    leaf: "#2F7A4A",
    leafDark: "#20573A",
  },
  {
    id: "grandpalace",
    label: "the Grand Palace, Bangkok",
    skyTop: "#6FA8D6",
    skyBottom: "#FBEFC4",
    ground: "#C4A878",
    path: "#E0C99A",
    decorKinds: ["tree", "bush", "flower", "lamp", "fountain", "house", "sign", "flowerbed", "butterfly", "bee", "balloon", "bunting"],
    far: "#C9964A",
    farDark: "#A87A38",
    mid: "#D3BC8C",
    groundDark: "#9C8258",
    accent: "#D4A017",
    hill: "#C9A85F",
    hillDark: "#B28A45",
    groundLight: "#DCC79A",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#F2E3BE",
    roof: "#C9962E",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "halong",
    label: "Ha Long Bay",
    skyTop: "#6FA8C9",
    skyBottom: "#EFE9C8",
    ground: "#9AA88E",
    path: "#C9B895",
    decorKinds: ["boat", "crate", "lamp", "bush", "barrel", "house", "pond", "sign", "fishingnet", "puddle", "butterfly"],
    far: "#5E8A7A",
    farDark: "#476B5E",
    mid: "#A8B8A0",
    groundDark: "#7A8870",
    accent: "#C94F3D",
    hill: "#6F9A8A",
    hillDark: "#578A76",
    groundLight: "#BCC8B2",
    water: "#2FA89A",
    waterDark: "#1E7A6E",
    wall: "#EDE0C2",
    roof: "#A04E3C",
    leaf: "#3F7A5E",
    leafDark: "#2C5A44",
  },
  {
    id: "gyeongbokgung",
    label: "Gyeongbokgung Palace, Seoul",
    skyTop: "#7FA8D6",
    skyBottom: "#FBEFE0",
    ground: "#A8B08A",
    path: "#D9C9A8",
    decorKinds: ["tree", "pine", "bush", "flower", "lamp", "bench", "pond", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "bunting"],
    far: "#8A9AB0",
    farDark: "#6B7F96",
    mid: "#BCC4A4",
    groundDark: "#87906A",
    accent: "#C94F3D",
    hill: "#93A8BC",
    hillDark: "#7E93AC",
    groundLight: "#C4CBA8",
    water: "#7FB0C6",
    waterDark: "#5A8CA3",
    wall: "#F2E3BE",
    roof: "#2F5D8A",
    leaf: "#E87AA0",
    leafDark: "#C95A7E",
  },
  {
    id: "milford",
    label: "Milford Sound",
    skyTop: "#6F9CC4",
    skyBottom: "#E8EFE0",
    ground: "#6B8A5E",
    path: "#A8B08A",
    decorKinds: ["pine", "tree", "bush", "flower", "pond", "bench", "fence", "house", "sign", "butterfly", "bee", "fallingleaf", "puddle"],
    far: "#4E7A6A",
    farDark: "#3A5E52",
    mid: "#8AA87E",
    groundDark: "#55704A",
    accent: "#D9A85F",
    hill: "#5F8A6E",
    hillDark: "#4A7058",
    groundLight: "#93B584",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#E8DCC0",
    roof: "#6B5A3A",
    leaf: "#2F6B3F",
    leafDark: "#1F4E2E",
  },
  {
    id: "tigersnest",
    label: "Tiger's Nest Monastery, Bhutan",
    skyTop: "#5E8FC4",
    skyBottom: "#F2EBD2",
    ground: "#7FA06B",
    path: "#C9B48A",
    decorKinds: ["pine", "tree", "bush", "flower", "bench", "fence", "sign", "butterfly", "bee", "fallingleaf", "balloon", "puddle"],
    far: "#4A7A52",
    farDark: "#38603F",
    mid: "#9AB583",
    groundDark: "#668754",
    accent: "#C94F3D",
    hill: "#6E9A6A",
    hillDark: "#567F55",
    groundLight: "#A8C48F",
    water: "#6FA8C9",
    waterDark: "#4E86A3",
    wall: "#F2EDE0",
    roof: "#A84A3A",
    leaf: "#3F7A4A",
    leafDark: "#2C5E36",
  },
  {
    id: "sigiriya",
    label: "Sigiriya Rock",
    skyTop: "#5F9CC4",
    skyBottom: "#F6EBC8",
    ground: "#6FA05A",
    path: "#D9C08A",
    decorKinds: ["tree", "bush", "flower", "pond", "bench", "fence", "sign", "butterfly", "bee", "fallingleaf", "balloon", "puddle"],
    far: "#3E7A4A",
    farDark: "#2E5E38",
    mid: "#93B878",
    groundDark: "#578549",
    accent: "#C97B2E",
    hill: "#5F9450",
    hillDark: "#4A7A40",
    groundLight: "#9CC184",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#E8DCC0",
    roof: "#96543F",
    leaf: "#2F7A44",
    leafDark: "#20592F",
  },
  {
    id: "bagan",
    label: "the Bagan Temples",
    skyTop: "#D9A05F",
    skyBottom: "#FBEFC4",
    ground: "#C4A05E",
    path: "#D9BE8A",
    decorKinds: ["tree", "bush", "flower", "bench", "fence", "sign", "butterfly", "bee", "fallingleaf", "balloon", "puddle"],
    far: "#B08A4A",
    farDark: "#8F6E38",
    mid: "#CDB283",
    groundDark: "#A8844C",
    accent: "#A84A3A",
    hill: "#C49A52",
    hillDark: "#B08A4A",
    groundLight: "#D9C48A",
    water: "#7FB0C6",
    waterDark: "#5A8CA3",
    wall: "#E8D5AE",
    roof: "#8A4A34",
    leaf: "#6E8F4E",
    leafDark: "#55703A",
  },
  {
    id: "mara",
    label: "the Maasai Mara",
    skyTop: "#7FA8C9",
    skyBottom: "#F8EBC8",
    ground: "#C2A55E",
    path: "#D9BE8A",
    decorKinds: ["tree", "bush", "flower", "fence", "sign", "butterfly", "bee", "fallingleaf", "balloon", "puddle"],
    far: "#A8894A",
    farDark: "#8A6E38",
    mid: "#CDBB7A",
    groundDark: "#A8894A",
    accent: "#C96A3A",
    hill: "#B89A52",
    hillDark: "#9A7F42",
    groundLight: "#D9C67E",
    water: "#7FB0C6",
    waterDark: "#5A8CA3",
    wall: "#E8D5AE",
    roof: "#8A4A34",
    leaf: "#7A8F4E",
    leafDark: "#5E703A",
  },
  {
    id: "iguazu",
    label: "Iguazu Falls",
    skyTop: "#5F9CC4",
    skyBottom: "#E8F2DC",
    ground: "#4E8A54",
    path: "#9A7A52",
    decorKinds: ["tree", "bush", "flower", "pond", "bench", "fence", "sign", "butterfly", "bee", "fallingleaf", "balloon", "puddle"],
    far: "#2E6B3A",
    farDark: "#20522C",
    mid: "#7AA864",
    groundDark: "#3A7044",
    accent: "#E8B93C",
    hill: "#4A8A4E",
    hillDark: "#38703E",
    groundLight: "#7FB069",
    water: "#4E9AC9",
    waterDark: "#35708F",
    wall: "#E8DCC0",
    roof: "#7A5C3E",
    leaf: "#2F7A44",
    leafDark: "#1F5E30",
  },
  {
    id: "bluelagoon",
    label: "the Blue Lagoon, Iceland",
    skyTop: "#7FB0D6",
    skyBottom: "#EAF3F0",
    ground: "#7E8580",
    path: "#B9B0A0",
    decorKinds: ["bush", "flower", "lamp", "bench", "sign", "barrel", "crate", "butterfly", "puddle", "picnicblanket"],
    far: "#5A6360",
    farDark: "#454D4A",
    mid: "#9AA29D",
    groundDark: "#5F6661",
    accent: "#C96A3B",
    hill: "#6B7470",
    hillDark: "#565F5B",
    groundLight: "#A8AFA9",
    water: "#7FC4D6",
    waterDark: "#5AA3B8",
    wall: "#E8E4D8",
    roof: "#5A6360",
    leaf: "#5E8A5A",
    leafDark: "#476B44",
  },
  {
    id: "geiranger",
    label: "Geirangerfjord",
    skyTop: "#6FA8D6",
    skyBottom: "#F2EBC8",
    ground: "#7BA05B",
    path: "#C9B489",
    decorKinds: ["pine", "tree", "bush", "flower", "bench", "fence", "boat", "sign", "house", "butterfly", "bee", "fallingleaf", "puddle"],
    far: "#4E7A52",
    farDark: "#3A5E3E",
    mid: "#93B873",
    groundDark: "#5E8148",
    accent: "#D96C3F",
    hill: "#6B9A5E",
    hillDark: "#527A48",
    groundLight: "#A3C47E",
    water: "#4E8FA8",
    waterDark: "#35687E",
    wall: "#F0E2C0",
    roof: "#A8553F",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "lapland",
    label: "Lapland",
    skyTop: "#8FB4D6",
    skyBottom: "#F6F1E2",
    ground: "#EDF2F5",
    path: "#D8E2E8",
    decorKinds: ["pine", "tree", "bush", "lamp", "bench", "fence", "house", "sign", "reindeer", "butterfly", "fallingleaf", "balloon"],
    far: "#7E9AAF",
    farDark: "#5F7A8F",
    mid: "#DDE8EE",
    groundDark: "#C9D6DE",
    accent: "#C94F3D",
    hill: "#DCE8EF",
    hillDark: "#BFD2DD",
    groundLight: "#FFFFFF",
    water: "#7FA8C6",
    waterDark: "#5A86A3",
    wall: "#E8DCC8",
    roof: "#A84A3A",
    leaf: "#4E7A68",
    leafDark: "#3A5E50",
  },
  {
    id: "nyhavn",
    label: "Nyhavn, Copenhagen",
    skyTop: "#6FA8D6",
    skyBottom: "#F3EAC8",
    ground: "#A89A80",
    path: "#C9BFA5",
    decorKinds: ["boat", "lamp", "bench", "flower", "crate", "barrel", "sign", "umbrella", "house", "butterfly", "balloon", "puddle"],
    far: "#7E93AC",
    farDark: "#5F748C",
    mid: "#B5A888",
    groundDark: "#8A7C64",
    accent: "#D64541",
    hill: "#93A6BC",
    hillDark: "#7E93AC",
    groundLight: "#C4B89A",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#F2D98C",
    roof: "#A04E3C",
    leaf: "#55806A",
    leafDark: "#3F6350",
  },
  {
    id: "hallstatt",
    label: "Hallstatt",
    skyTop: "#6FA8D6",
    skyBottom: "#F2EBC8",
    ground: "#8FA878",
    path: "#CDBB92",
    decorKinds: ["boat", "pine", "tree", "bush", "flower", "lamp", "bench", "sign", "house", "swan", "butterfly", "bee", "puddle"],
    far: "#5E7A6E",
    farDark: "#465E54",
    mid: "#A2BC88",
    groundDark: "#6E8A5C",
    accent: "#A84A3A",
    hill: "#7A9A80",
    hillDark: "#5E7A6E",
    groundLight: "#B3C99A",
    water: "#5E9AB0",
    waterDark: "#3E7488",
    wall: "#F0E2C0",
    roof: "#8A4A3A",
    leaf: "#4E8A5A",
    leafDark: "#376B42",
  },
  {
    id: "dubrovnik",
    label: "Dubrovnik",
    skyTop: "#5E9CC9",
    skyBottom: "#F6EBC8",
    ground: "#B7A88E",
    path: "#D9C9A8",
    decorKinds: ["tree", "bush", "flower", "lamp", "bench", "house", "sign", "fountain", "stall", "umbrella", "butterfly", "bunting", "puddle"],
    far: "#4E86A3",
    farDark: "#3A6B87",
    mid: "#C4B393",
    groundDark: "#96836A",
    accent: "#C25B4A",
    hill: "#7FA8B8",
    hillDark: "#5F8CA0",
    groundLight: "#CDBFA2",
    water: "#3E86A8",
    waterDark: "#2C5F87",
    wall: "#E8D9B8",
    roof: "#C25B4A",
    leaf: "#557A52",
    leafDark: "#3E5E3C",
  },
  {
    id: "banaue",
    label: "the Banaue Rice Terraces",
    skyTop: "#6FA8D6",
    skyBottom: "#F3EDC8",
    ground: "#6FA85C",
    path: "#C9A86B",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "pond", "sign", "flowerbed", "butterfly", "bee", "fallingleaf", "puddle"],
    far: "#4F9455",
    farDark: "#3C7A47",
    mid: "#9CC184",
    groundDark: "#55874A",
    accent: "#E8B93C",
    hill: "#6FAE63",
    hillDark: "#599A51",
    groundLight: "#A9C97F",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#E8D9B8",
    roof: "#8B5A2B",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "petronas",
    label: "the Petronas Towers, Kuala Lumpur",
    skyTop: "#5F9CC4",
    skyBottom: "#F0E9C0",
    ground: "#8FA86B",
    path: "#D9C9A8",
    decorKinds: ["tree", "bush", "flower", "lamp", "bench", "house", "pond", "sign", "flowerbed", "fountain", "butterfly", "bee", "balloon", "bunting"],
    far: "#5A7FA0",
    farDark: "#44607E",
    mid: "#A8B890",
    groundDark: "#6E8A52",
    accent: "#2F6FA8",
    hill: "#7FA0A8",
    hillDark: "#5A7FA0",
    groundLight: "#B5C69A",
    water: "#5FA8C9",
    waterDark: "#3E86A8",
    wall: "#EDE0C2",
    roof: "#2F6FA8",
    leaf: "#3F8A54",
    leafDark: "#2C6B40",
  },
  {
    id: "marinabay",
    label: "Marina Bay Sands, Singapore",
    skyTop: "#5F9CC4",
    skyBottom: "#EFE9C8",
    ground: "#9AA8A6",
    path: "#C9B895",
    decorKinds: ["tree", "bush", "flower", "lamp", "bench", "house", "pond", "sign", "flowerbed", "fountain", "boat", "butterfly", "bee", "balloon", "bunting"],
    far: "#4E86A3",
    farDark: "#3A6B87",
    mid: "#A8B4B0",
    groundDark: "#7A8A88",
    accent: "#C94F3D",
    hill: "#6F97AB",
    hillDark: "#4E86A3",
    groundLight: "#BCC6C2",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#EDE0C2",
    roof: "#A04E3C",
    leaf: "#55806A",
    leafDark: "#3F6350",
  },
  {
    id: "everest",
    label: "Mount Everest",
    skyTop: "#4A7FB8",
    skyBottom: "#E8EDF2",
    ground: "#8E8578",
    path: "#B0A894",
    decorKinds: ["pine", "bush", "flower", "lamp", "bench", "fence", "house", "sign", "crate", "barrel", "butterfly", "fallingleaf", "puddle"],
    far: "#6B7E96",
    farDark: "#54687E",
    mid: "#A8A49A",
    groundDark: "#6E675C",
    accent: "#D64541",
    hill: "#7E93AC",
    hillDark: "#5F748C",
    groundLight: "#B0A894",
    water: "#7FB0C6",
    waterDark: "#5A8CA3",
    wall: "#D9CDB4",
    roof: "#A04E3C",
    leaf: "#557A52",
    leafDark: "#3E5E3C",
  },
  {
    id: "lisbon",
    label: "Lisbon",
    skyTop: "#7FB3D9",
    skyBottom: "#FBEFD2",
    ground: "#C9A878",
    path: "#E8D9B8",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "house", "sign", "flowerbed", "fountain", "butterfly", "bee", "balloon", "bunting", "lisbontile"],
    far: "#8FA8B8",
    farDark: "#6E8A9C",
    mid: "#D9C49A",
    groundDark: "#A8845C",
    accent: "#E8A83C",
    hill: "#93A8A0",
    hillDark: "#7A9189",
    groundLight: "#DCC49A",
    water: "#5F9CC4",
    waterDark: "#3E7CA3",
    wall: "#F2E3BE",
    roof: "#B85C3F",
    leaf: "#5E8F5A",
    leafDark: "#466E42",
  },
  {
    id: "moher",
    label: "the Cliffs of Moher",
    skyTop: "#6FA3C9",
    skyBottom: "#EDF2E0",
    ground: "#6FA85E",
    path: "#C9B48A",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "fence", "pond", "sign", "butterfly", "bee", "fallingleaf", "moherwall"],
    far: "#5E8FA8",
    farDark: "#4A7590",
    mid: "#8FBF7E",
    groundDark: "#548549",
    accent: "#E8E0C8",
    hill: "#5E9A6E",
    hillDark: "#4A7F59",
    groundLight: "#9CCB85",
    water: "#4E86A3",
    waterDark: "#35657E",
    wall: "#E8E0C8",
    roof: "#7A6A55",
    leaf: "#4A8A4B",
    leafDark: "#356638",
  },
  {
    id: "edinburgh",
    label: "Edinburgh Castle",
    skyTop: "#7E9BB8",
    skyBottom: "#EFE6D0",
    ground: "#9A9384",
    path: "#B8AE98",
    decorKinds: ["tree", "pine", "bush", "flower", "bench", "lamp", "house", "sign", "flowerbed", "fountain", "butterfly", "fallingleaf", "edinburghbagpiper"],
    far: "#6E8296",
    farDark: "#55687A",
    mid: "#A8A290",
    groundDark: "#7E7868",
    accent: "#7A3B2E",
    hill: "#6E8F6A",
    hillDark: "#557350",
    groundLight: "#B8B2A2",
    water: "#5F8FA8",
    waterDark: "#456B80",
    wall: "#D9D2C0",
    roof: "#5A5A5E",
    leaf: "#557A52",
    leafDark: "#3E5E3C",
  },
  {
    id: "prague",
    label: "Prague",
    skyTop: "#7FA8CC",
    skyBottom: "#F8E9C8",
    ground: "#B09A78",
    path: "#CDBB96",
    decorKinds: ["tree", "bush", "flower", "bench", "lamp", "house", "sign", "stall", "flowerbed", "fountain", "butterfly", "bee", "balloon", "bunting"],
    far: "#8A9AB0",
    farDark: "#6E7E94",
    mid: "#C2B08A",
    groundDark: "#8F7A5C",
    accent: "#B84A3A",
    hill: "#7A9A7E",
    hillDark: "#5F7F64",
    groundLight: "#CBBDA0",
    water: "#6E9AB0",
    waterDark: "#4F7A90",
    wall: "#F0DDB2",
    roof: "#A84A3A",
    leaf: "#5E8A52",
    leafDark: "#45663C",
  },
  {
    id: "budapest",
    label: "Budapest",
    skyTop: "#6FA0CC",
    skyBottom: "#F6EAC8",
    ground: "#A89A7E",
    path: "#C9B98F",
    decorKinds: ["tree", "bush", "flower", "bench", "lamp", "house", "sign", "fountain", "butterfly", "bee", "balloon", "boat"],
    far: "#7E94A8",
    farDark: "#5F7488",
    mid: "#B8AC90",
    groundDark: "#857A62",
    accent: "#3E7FB4",
    hill: "#6E8F6A",
    hillDark: "#557350",
    groundLight: "#C4B99E",
    water: "#4E86A8",
    waterDark: "#35657E",
    wall: "#EFE0B8",
    roof: "#5E7A68",
    leaf: "#5A8A54",
    leafDark: "#42663E",
  },
];

/* ---------- seasons ---------- */

export type Season = "spring" | "summer" | "autumn" | "winter";

/** The season for a dateKey ("YYYY-MM-DD"), from the month alone —
    deterministic, so the same day always has the same season. */
export function seasonFromDateKey(dateKey: string): Season {
  const m = parseInt(dateKey.split("-")[1] ?? "", 10);
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter"; // Dec–Feb (and any malformed key)
}

/* --- small HSL helpers, so seasonal shifts work on ANY theme's
       palette (including themes added later) without hard-coding
       per-theme colours --- */

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) { r = c; g = x; }
  else if (hh < 120) { r = x; g = c; }
  else if (hh < 180) { g = c; b = x; }
  else if (hh < 240) { g = x; b = c; }
  else if (hh < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const to = (v: number) =>
    Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** Shift a hex colour in HSL space (dh in degrees, ds/dl in points). */
function shift(
  hex: string,
  d: { dh?: number; ds?: number; dl?: number }
): string {
  const { h, s, l } = hexToHsl(hex);
  return hslToHex(h + (d.dh ?? 0), s + (d.ds ?? 0), l + (d.dl ?? 0));
}

/** Move a colour's hue toward a target hue by a fraction of the
    shortest way round the wheel (0 = unchanged, 1 = target hue). */
function hueToward(hex: string, target: number, frac: number): string {
  const { h, s, l } = hexToHsl(hex);
  const diff = ((target - h + 540) % 360) - 180;
  return hslToHex(h + diff * frac, s, l);
}

/** Blend a hex colour toward another (0 = original, 1 = other). */
function mix(hex: string, other: string, frac: number): string {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(other.slice(1), 16);
  const ch = (amt: number) => {
    const av = (a >> amt) & 255;
    const bv = (b >> amt) & 255;
    return Math.round(av + (bv - av) * frac).toString(16).padStart(2, "0");
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`.toUpperCase();
}

/** Desert / tropical famous places that never get snow — winter
    must NOT whiten their ground (snow on the pyramids would look
    wrong). Every other theme gets the normal frosted-winter ground,
    including "alps" (already snowy, so whitening is harmless). The
    guard keys on theme id, so it works whether or not these themes
    exist yet. */
const NO_SNOW_THEMES = new Set(["pyramids", "petra", "rio", "bali", "santorini"]);

/** Return a NEW theme with seasonally adjusted colours. The id,
    label and decorKinds never change (landmarks and ground tones
    are keyed by theme id), so the theme stays recognisable —
    only its palette shifts with the season.
    - summer: the baseline — returned unchanged, byte for byte.
    - spring: fresher, brighter greens + blossom-pink accents.
    - autumn: golden/amber ground + orange-gold leaves.
    - winter: paler, cooler sky + desaturated, frosted ground +
      pale bare leaves (ground whitening skipped for desert/tropical
      themes that never get snow). Pure function — uses no RNG, so it never shifts
      the scene layout. */
export function applySeason(theme: OttoTheme, season: Season): OttoTheme {
  if (season === "summer") return theme;
  if (season === "spring") {
    return {
      ...theme,
      skyTop: shift(theme.skyTop, { ds: 6, dl: 3 }),
      skyBottom: shift(theme.skyBottom, { ds: 4, dl: 2 }),
      ground: shift(theme.ground, { ds: 14, dl: 4 }),
      groundDark: shift(theme.groundDark, { ds: 12, dl: 3 }),
      groundLight: shift(theme.groundLight, { ds: 12, dl: 4 }),
      mid: shift(theme.mid, { ds: 10, dl: 3 }),
      far: shift(theme.far, { ds: 12, dl: 3 }),
      farDark: shift(theme.farDark, { ds: 10, dl: 2 }),
      hill: shift(theme.hill, { ds: 12, dl: 3 }),
      hillDark: shift(theme.hillDark, { ds: 10, dl: 2 }),
      leaf: shift(theme.leaf, { ds: 14, dl: 4 }),
      leafDark: shift(theme.leafDark, { ds: 12, dl: 3 }),
      water: shift(theme.water, { ds: 8, dl: 2 }),
      waterDark: shift(theme.waterDark, { ds: 6, dl: 2 }),
      accent: mix(theme.accent, "#F2A0B5", 0.35), // blossom-pink accents
    };
  }
  if (season === "autumn") {
    // Golden/amber ground + orange-gold leaves. Blending toward warm
    // amber/orange (rather than rotating hues) keeps the shift warm
    // for ANY starting palette — blue-grey grounds go warm khaki,
    // green grounds go golden meadow, never sideways into green.
    return {
      ...theme,
      skyTop: shift(theme.skyTop, { dh: -6, ds: 2, dl: -2 }),
      skyBottom: hueToward(theme.skyBottom, 48, 0.4), // warmer golden light
      ground: mix(shift(theme.ground, { ds: 8, dl: -2 }), "#C89A4A", 0.4),
      groundDark: mix(shift(theme.groundDark, { ds: 8, dl: -2 }), "#A87E35", 0.4),
      groundLight: mix(shift(theme.groundLight, { ds: 8 }), "#D9B45C", 0.4),
      mid: mix(shift(theme.mid, { ds: 8 }), "#CDB07A", 0.35),
      far: mix(shift(theme.far, { ds: 8, dl: -2 }), "#C08A3E", 0.45),
      farDark: mix(shift(theme.farDark, { ds: 6, dl: -2 }), "#9C6B2E", 0.45),
      hill: mix(shift(theme.hill, { ds: 8 }), "#C08A3E", 0.4),
      hillDark: mix(shift(theme.hillDark, { ds: 6 }), "#9C6B2E", 0.4),
      leaf: mix(shift(theme.leaf, { ds: 8, dl: -2 }), "#D96A1F", 0.6),
      leafDark: mix(shift(theme.leafDark, { ds: 6, dl: -2 }), "#B85A20", 0.6),
      water: shift(theme.water, { ds: -8, dl: -3 }),
      waterDark: shift(theme.waterDark, { ds: -6, dl: -2 }),
    };
  }
  // winter
  const noSnow = NO_SNOW_THEMES.has(theme.id);
  const winterGround = (hex: string): string =>
    noSnow ? hex : mix(shift(hex, { ds: -38 }), "#EFF3F5", 0.3);
  return {
    ...theme,
    skyTop: shift(theme.skyTop, { ds: -30, dl: 10 }),
    skyBottom: shift(theme.skyBottom, { ds: -35, dl: 6 }),
    ground: winterGround(theme.ground),
    groundDark: winterGround(theme.groundDark),
    groundLight: winterGround(theme.groundLight),
    mid: winterGround(theme.mid),
    far: shift(theme.far, { ds: -45, dl: 10 }),
    farDark: shift(theme.farDark, { ds: -40, dl: 8 }),
    hill: shift(theme.hill, { ds: -45, dl: 10 }),
    hillDark: shift(theme.hillDark, { ds: -40, dl: 8 }),
    leaf: hueToward(shift(theme.leaf, { ds: -55, dl: 8 }), 45, 0.5), // pale bare branches
    leafDark: hueToward(shift(theme.leafDark, { ds: -50, dl: 6 }), 42, 0.5),
    water: shift(theme.water, { ds: -20, dl: 7 }), // icy, pale
    waterDark: shift(theme.waterDark, { ds: -18, dl: 5 }),
    accent: shift(theme.accent, { ds: -15 }),
  };
}

/* ---------- figures & scenes ---------- */

export interface OttoFigure {
  id: number;
  species: SpeciesId;
  scarfColour: string;
  scarfPattern: ScarfPattern;
  hatColour: string;
  hatType: HatType;
  topColour: string;
  item: ItemId;
  /** world coords of the figure's centre */
  x: number;
  y: number;
  flip: boolean;
  isTarget: boolean;
  /** per-figure size variation, 0.96–1.38 (renderer defaults to 1 if absent) */
  scale?: number;
}

export interface DecorItem {
  kind: DecorKind;
  x: number;
  y: number;
  scale: number;
  flip: boolean;
}

/** A winding dirt path through the world, as a polyline. */
export interface OttoPath {
  points: { x: number; y: number }[];
}

export interface OttoScene {
  dateKey: string;
  theme: OttoTheme;
  /** The season for this date — derived from the month alone, so the
      same day always has the same season. The theme above is already
      the seasonally adjusted palette (see applySeason). */
  season: Season;
  figures: OttoFigure[];
  target: OttoFigure;
  clue: string;
  decor: DecorItem[];
  /** winding paths through the world (rendered as dirt paths) */
  paths?: OttoPath[];
}

export interface TargetCombo {
  species: SpeciesId;
  scarfColour: string;
  scarfPattern: ScarfPattern;
  hatColour: string;
  hatType: HatType;
  topColour: string;
  item: ItemId;
}

/** The day's clue, in plain words — the only description of Otto. */
export function clueText(t: TargetCombo): string {
  return (
    `Find the ${speciesLabel(t.species)} in the ${t.scarfColour} ${t.scarfPattern} scarf, ` +
    `${t.hatColour} ${hatLabel(t.hatType)} and ${t.topColour} top, carrying ${itemLabel(t.item)}.`
  );
}

function fullMatch(f: TargetCombo, t: TargetCombo): boolean {
  return (
    f.species === t.species &&
    f.scarfColour === t.scarfColour &&
    f.scarfPattern === t.scarfPattern &&
    f.hatColour === t.hatColour &&
    f.hatType === t.hatType &&
    f.topColour === t.topColour &&
    f.item === t.item
  );
}

/** Hint patch: a circle of the scene that stays in colour while the
    rest greys out. The patch contains the target but is never centred
    on it, and it shrinks with each hint. Deterministic per day + level
    so a reloaded game shows the same patch. */
export function hintPatch(
  dateKey: string,
  target: OttoFigure,
  level: number
): { cx: number; cy: number; r: number } {
  const radii = [680, 460, 300]; // scaled 2x for the 3200x2000 world (was [340, 230, 150] at 1600x1000)
  const r = radii[Math.min(level - 1, radii.length - 1)];
  const rng = mulberry32(seedFromString(`otto:${dateKey}:hint:${level}`));
  const angle = rng() * Math.PI * 2;
  const dist = r * (0.35 + rng() * 0.25); // target sits off-centre
  const minX = r * 0.4;
  const maxX = WORLD_W - r * 0.4;
  const minY = r * 0.4;
  const maxY = WORLD_H - r * 0.4;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  let cx = clamp(target.x + Math.cos(angle) * dist, minX, maxX);
  let cy = clamp(target.y + Math.sin(angle) * dist, minY, maxY);
  // Clamping near an edge can drag the patch centre onto the target.
  // If that happens, search eight directions for a centre that sits
  // at least minDist from Otto (the patch may hang off the scene edge
  // — the mask just clips it). Otto stays inside the patch but never
  // at its centre.
  const minDist = r * 0.3;
  let d = Math.hypot(cx - target.x, cy - target.y);
  if (d < minDist) {
    let best = { cx, cy, d };
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = clamp(target.x + Math.cos(a) * minDist, 0, WORLD_W);
      const py = clamp(target.y + Math.sin(a) * minDist, 0, WORLD_H);
      const pd = Math.hypot(px - target.x, py - target.y);
      if (pd > best.d) best = { cx: px, cy: py, d: pd };
      if (pd >= minDist) break;
    }
    cx = best.cx;
    cy = best.cy;
  }
  return { cx, cy, r };
}

export function generateScene(dateKey: string): OttoScene {
  const rng = mulberry32(seedFromString(`otto:${dateKey}`));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const pickOther = <T,>(arr: readonly T[], not: T): T => {
    let v = pick(arr);
    let guard = 0;
    while (v === not && guard++ < 20) v = pick(arr);
    return v === not ? arr.find((a) => a !== not) ?? arr[0] : v;
  };
  const colourName = () => pick(COLOURS).name;

  const season = seasonFromDateKey(dateKey);
  // the theme's palette shifts with the season (summer = baseline,
  // unchanged); applySeason uses no RNG, so the layout below is
  // identical to before — only the colours change
  const theme = applySeason(pick(THEMES), season);

  /* ---- the target: Otto ---- */
  const target: TargetCombo = {
    species: pick(SPECIES).id,
    scarfColour: colourName(),
    scarfPattern: pick(SCARF_PATTERNS),
    hatColour: colourName(),
    hatType: pick(HAT_TYPES).id,
    topColour: colourName(),
    item: pick(ITEMS).id,
  };
  // keep the three outfit pieces visually distinct on the target
  if (target.hatColour === target.topColour) {
    target.hatColour = pickOther(COLOURS.map((c) => c.name), target.topColour);
  }
  if (target.scarfColour === target.topColour) {
    target.scarfColour = pickOther(COLOURS.map((c) => c.name), target.topColour);
  }

  /* ---- decoys: partial-feature matches, never a full match ---- */
  type Role = "sameSpecies" | "sameScarf" | "sameHat" | "sameTop" | "random";
  const roles: Role[] = [
    ...Array<Role>(125).fill("sameSpecies"),
    ...Array<Role>(108).fill("sameScarf"),
    ...Array<Role>(92).fill("sameHat"),
    ...Array<Role>(75).fill("sameTop"),
    ...Array<Role>(99).fill("random"),
  ]; // 499 decoys + 1 target = 500 figures (same role mix as before, scaled up)

  const makeDecoy = (role: Role): TargetCombo => {
    const d: TargetCombo = {
      species: pick(SPECIES).id,
      scarfColour: colourName(),
      scarfPattern: pick(SCARF_PATTERNS),
      hatColour: colourName(),
      hatType: pick(HAT_TYPES).id,
      topColour: colourName(),
      item: pick(ITEMS).id,
    };
    if (role === "sameSpecies") {
      d.species = target.species;
      // different scarf: different colour or different pattern
      if (rng() < 0.5) d.scarfColour = pickOther(COLOURS.map((c) => c.name), target.scarfColour);
      else d.scarfPattern = pickOther(SCARF_PATTERNS, target.scarfPattern);
    } else if (role === "sameScarf") {
      d.scarfColour = target.scarfColour;
      d.scarfPattern = target.scarfPattern;
      d.species = pickOther(SPECIES.map((s) => s.id), target.species);
    } else if (role === "sameHat") {
      d.hatColour = target.hatColour;
      d.hatType = target.hatType;
      d.topColour = pickOther(COLOURS.map((c) => c.name), target.topColour);
    } else if (role === "sameTop") {
      d.topColour = target.topColour;
      if (rng() < 0.5) d.hatColour = pickOther(COLOURS.map((c) => c.name), target.hatColour);
      else d.hatType = pickOther(HAT_TYPES.map((h) => h.id), target.hatType);
    }
    // safety net: never let a decoy match Otto completely
    if (fullMatch(d, target)) {
      d.item = pickOther(ITEMS.map((i) => i.id), target.item);
    }
    return d;
  };

  /* ---- 2–4 winding paths through the world ----
     Each path wanders edge to edge (mostly horizontal, some vertical),
     as a polyline the renderer draws as a dirt path. Paths stay on
     the GROUND only — horizontal paths wander below the horizon, and
     vertical paths start at the horizon and run down to the bottom
     edge, so no path ever crosses the sky band. */
  const pathCount = 2 + Math.floor(rng() * 3);
  const paths: OttoPath[] = [];
  for (let p = 0; p < pathCount; p++) {
    const horizontal = p % 2 === 0 ? rng() < 0.7 : rng() < 0.3;
    const steps = 9 + Math.floor(rng() * 5);
    const points: { x: number; y: number }[] = [];
    if (horizontal) {
      let y = GROUND_MIN_Y + 40 + rng() * (WORLD_H - GROUND_MIN_Y - 120);
      for (let s = 0; s <= steps; s++) {
        points.push({ x: (s / steps) * WORLD_W, y });
        y += (rng() - 0.5) * 360;
        y = Math.max(GROUND_MIN_Y + 20, Math.min(WORLD_H - 70, y));
      }
    } else {
      let x = 120 + rng() * (WORLD_W - 240);
      for (let s = 0; s <= steps; s++) {
        points.push({ x, y: GROUND_MIN_Y + (s / steps) * (WORLD_H - GROUND_MIN_Y) });
        x += (rng() - 0.5) * 360;
        x = Math.max(70, Math.min(WORLD_W - 70, x));
      }
    }
    paths.push({ points });
  }

  /* ---- background dressing, clustered behind the crowd ----
     (placed before the figures: figure clusters gather near these
     props, so dense decor means a dense crowd everywhere, not just
     at the edges). Props gather in small natural groups — half the
     clusters hug the winding paths, half sit in loose clearings
     across the middle of the world — plus a few loners, so no large
     area is bare ground. Everything sits on the ground below the
     horizon; the sky holds only clouds, sun and birds. */
  const decor: DecorItem[] = [];
  // Rare feature props (pond, sign, house, fountain, boat, stall)
  // appear a few times per scene; everyday props fill the rest.
  const pickDecorKind = (): DecorKind => {
    const rare = theme.decorKinds.filter((k) =>
      ["pond", "sign", "house", "fountain", "boat", "stall"].includes(k)
    );
    const common = theme.decorKinds.filter((k) => !rare.includes(k));
    if (rare.length > 0 && rng() < 0.18) return pick(rare);
    return pick(common.length > 0 ? common : theme.decorKinds);
  };
  const scaleForKind = (kind: DecorKind): number => {
    if (kind === "pond") return 1.6 + rng() * 0.6; // wide water feature
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "eiffeltower") return 2.0 + rng() * 0.3;
    if (kind === "fairycastle") return 1.9 + rng() * 0.3;
    if (kind === "bigben" || kind === "dutchwindmill") return 1.8 + rng() * 0.3;
    if (kind === "bluedome") return 1.5 + rng() * 0.3;
    if (kind === "canalhouse") return 1.4 + rng() * 0.3;
    if (kind === "redbus") return 1.2 + rng() * 0.3;
    if (kind === "phonebox") return 1.0 + rng() * 0.3;
    if (kind === "bicycle") return 0.9 + rng() * 0.3;
    if (kind === "house" || kind === "boat") return 1.2 + rng() * 0.5;
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "tajmahal") return 2.0 + rng() * 0.3;
    if (kind === "angkortower") return 1.8 + rng() * 0.3;
    if (kind === "kyotopagoda") return 1.7 + rng() * 0.3;
    if (kind === "watchtower") return 1.6 + rng() * 0.3;
    if (kind === "templegate") return 1.5 + rng() * 0.3;
    if (kind === "kyototorii") return 1.3 + rng() * 0.3;
    if (kind === "balipalm") return 1.2 + rng() * 0.4;
    if (kind === "jungleruin") return 1.1 + rng() * 0.4;
    if (kind === "flower") return 0.6 + rng() * 0.5; // small ground cover
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "burjkhalifa") return 2.2 + rng() * 0.3;
    if (kind === "christstatue") return 2.0 + rng() * 0.3;
    if (kind === "steppyramid") return 1.9 + rng() * 0.3;
    if (kind === "incaruin") return 1.6 + rng() * 0.4;
    if (kind === "alpschalet") return 1.5 + rng() * 0.4;
    if (kind === "riopalm") return 1.0 + rng() * 0.5;
    if (kind === "playground" || kind === "clocktower" || kind === "lighthouse" || kind === "pier")
      return 1.3 + rng() * 0.4; // landmarks read big
    if (kind === "flowerbed" || kind === "fishingnet" || kind === "bunting")
      return 0.9 + rng() * 0.5;
    if (kind === "cart") return 1.0 + rng() * 0.4;
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "sagradatower" || kind === "goldenpalace" || kind === "koreanpalace")
      return 1.9 + rng() * 0.3; // cathedrals + palaces read huge
    if (kind === "milfordpeak" || kind === "halongkarst")
      return 1.8 + rng() * 0.4; // cliff landmarks read huge
    if (kind === "fjordfall" || kind === "banfflodge" || kind === "koreanpavilion")
      return 1.5 + rng() * 0.3;
    if (kind === "junkboat" || kind === "banffcanoe" || kind === "thaispire")
      return 1.2 + rng() * 0.3;
    if (kind === "mosaicbench") return 1.0 + rng() * 0.3;
    if (kind === "seagull") return 0.7 + rng() * 0.4; // small, high up
    /* famous places — Blue Lagoon / Geirangerfjord / Lapland /
       Nyhavn / Hallstatt (landmark-block scales win in practice —
       these cover any pool placement) */
    if (kind === "lagoonpool" || kind === "geirangerfall")
      return 1.6 + rng() * 0.4; // wide water features read big
    if (kind === "lakesidechurch" || kind === "nyhavnhouse")
      return 1.4 + rng() * 0.3; // tall buildings read big
    if (kind === "fjordfarm" || kind === "logcabin" || kind === "hallstatthouse" || kind === "nyhavnship")
      return 1.2 + rng() * 0.4;
    if (kind === "lagoonrock" || kind === "laplandsnowman")
      return 1.0 + rng() * 0.3;
    if (kind === "reindeer") return 0.9 + rng() * 0.3; // small background prop
    if (kind === "swan") return 0.8 + rng() * 0.3; // small, on the water
    /* v46 fairground landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "ferriswheel") return 2.0 + rng() * 0.3;
    if (kind === "ship") return 1.8 + rng() * 0.4;
    if (kind === "carousel" || kind === "duckpond" || kind === "beachhuts")
      return 1.6 + rng() * 0.4;
    if (kind === "bandstand" || kind === "fortunetent" || kind === "statue")
      return 1.4 + rng() * 0.3;
    if (kind === "puppetbooth" || kind === "divingboard" || kind === "picnic")
      return 1.2 + rng() * 0.3;
    if (
      kind === "flowerstall" || kind === "toystall" || kind === "foodstall" ||
      kind === "fishstall" || kind === "sweetstall" || kind === "lobsterpots"
    )
      return 1.0 + rng() * 0.3;
    if (kind === "washingline") return 1.0 + rng() * 0.3;
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "twintowers" || kind === "boatbuilding") return 2.0 + rng() * 0.3;
    if (kind === "oldtownwall" || kind === "sgflyer") return 1.7 + rng() * 0.3;
    if (
      kind === "supertree" || kind === "ricehut" ||
      kind === "dubbell" || kind === "everesthut"
    )
      return 1.4 + rng() * 0.3;
    if (
      kind === "ricepalm" || kind === "petpalm" ||
      kind === "everestflags" || kind === "petfountain"
    )
      return 1.3 + rng() * 0.3;
    if (kind === "ricegranary" || kind === "everesttent" || kind === "dubcannon")
      return 1.1 + rng() * 0.3;
    if (kind === "kite") return 0.8 + rng() * 0.4; // small, high up
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (
      kind === "lisboncastle" || kind === "lisbonbridge" ||
      kind === "edinburghcastle" || kind === "praguecastle" ||
      kind === "praguebridge" || kind === "budapestparliament" ||
      kind === "budapestbridge"
    )
      return 1.7 + rng() * 0.3;
    if (
      kind === "lisbontram" || kind === "mohertower" ||
      kind === "moherstack" || kind === "edinburghspire" ||
      kind === "pragueclock" || kind === "budapestbastion"
    )
      return 1.4 + rng() * 0.3;
    if (kind === "lisbontile" || kind === "moherwall")
      return 0.9 + rng() * 0.4;
    if (kind === "edinburghbagpiper") return 0.8 + rng() * 0.3; // small background prop
    if (kind === "puddle" || kind === "picnicblanket" || kind === "balloon")
      return 0.8 + rng() * 0.4;
    if (kind === "butterfly" || kind === "bee" || kind === "fallingleaf")
      return 0.5 + rng() * 0.3; // tiny life details
    /* famous-place landmarks read big (their landmark-block scale
       wins in practice — these cover any pool placement) */
    if (kind === "iguazufalls") return 2.0 + rng() * 0.3;
    if (kind === "cliffmonastery" || kind === "rockfortress")
      return 1.8 + rng() * 0.3;
    if (kind === "bagantemple" || kind === "junglepond" || kind === "acacia")
      return 1.5 + rng() * 0.4;
    if (kind === "baganpagoda" || kind === "bhutanchorten" || kind === "liongate" || kind === "fallsplatform")
      return 1.3 + rng() * 0.3;
    if (kind === "prayerflags") return 1.2 + rng() * 0.3;
    if (kind === "safarigiraffe" || kind === "safarizebra")
      return 1.0 + rng() * 0.3; // small background props, never figures
    /* famous places (v47): big landmarks read big (their landmark-block
       scale wins in practice — these cover any pool placement) */
    if (kind === "colosseum" || kind === "pyramid") return 1.9 + rng() * 0.3;
    if (kind === "treasury") return 1.8 + rng() * 0.3;
    if (kind === "tablecablecar") return 1.7 + rng() * 0.3;
    if (kind === "sphinx" || kind === "fairychimney") return 1.5 + rng() * 0.3;
    if (kind === "triumphalarch" || kind === "rockchurch" || kind === "capetowncastle")
      return 1.4 + rng() * 0.3;
    if (kind === "petratomb") return 1.3 + rng() * 0.3;
    if (kind === "palmtree" || kind === "cavehouse") return 1.2 + rng() * 0.4;
    if (kind === "ruincolumn") return 1.0 + rng() * 0.4;
    return 0.7 + rng() * 0.8;
  };
  const decorFarEnough = (x: number, y: number) =>
    decor.every((d) => Math.hypot(d.x - x, d.y - y) >= 34);
  const placeDecor = (x: number, y: number) => {
    const kind = pickDecorKind();
    // a few tries to keep props from piling exactly on top of each
    // other, then accept the spot anyway — clusters are meant to
    // overlap a little
    let px = x;
    let py = y;
    for (let attempt = 0; attempt < 12; attempt++) {
      px = Math.max(40, Math.min(WORLD_W - 40, x + (rng() - 0.5) * 60));
      py = Math.max(GROUND_MIN_Y, Math.min(WORLD_H - 40, y + (rng() - 0.5) * 60));
      if (decorFarEnough(px, py)) break;
    }
    decor.push({ kind, x: px, y: py, scale: scaleForKind(kind), flip: rng() < 0.5 });
  };
  const pointOnAnyPath = (): { x: number; y: number } => {
    const path = pick(paths);
    const pt = pick(path.points);
    return { x: pt.x, y: pt.y };
  };
  // 17–20 clusters of 2–5 props each, spread across the whole ground
  const clusterCount = 17 + Math.floor(rng() * 4);
  for (let c = 0; c < clusterCount; c++) {
    const nearPath = rng() < 0.5;
    const centre = nearPath
      ? pointOnAnyPath()
      : {
          x: 100 + rng() * (WORLD_W - 200),
          y: GROUND_MIN_Y + 40 + rng() * (WORLD_H - GROUND_MIN_Y - 140),
        };
    const size = 2 + Math.floor(rng() * 4); // 2–5 props per cluster
    for (let i = 0; i < size; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 45 + rng() * 110;
      placeDecor(centre.x + Math.cos(ang) * rad, centre.y + Math.sin(ang) * rad);
    }
  }
  // 8–12 loners scattered across the ground, for the gaps between clusters
  const loners = 8 + Math.floor(rng() * 5);
  for (let i = 0; i < loners; i++) {
    placeDecor(
      60 + rng() * (WORLD_W - 120),
      GROUND_MIN_Y + 30 + rng() * (WORLD_H - GROUND_MIN_Y - 70)
    );
  }

  /* ---- landmark props: one of each signature piece per theme ----
     These read as landmarks, so each appears exactly once — they are
     NOT in the random pool above, so they can never double up. One
     per zone so they spread across the ground instead of bunching
     up or hugging the edges. Seagulls and kites are the exception:
     they fly in the sky band above the horizon. A landmark may pin
     its own ground band (yMin/yMax) — the ferris wheel and beach
     huts sit high in the ground so they read as background, near
     the horizon and the sea. */
  const landmarks: Record<
    string,
    { kind: DecorKind; scale: number; yMin?: number; yMax?: number }[]
  > = {
    park: [
      { kind: "playground", scale: 1.3 },
      { kind: "carousel", scale: 1.7 },
      { kind: "duckpond", scale: 1.6 },
      { kind: "picnic", scale: 1.2 },
      { kind: "bandstand", scale: 1.5 },
      { kind: "kite", scale: 0.9 },
      { kind: "kite", scale: 0.8 },
    ],
    eiffel: [
      // the tower high in the ground — background, by the rooftops
      { kind: "eiffeltower", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "statue", scale: 1.4 },
    ],
    bigben: [
      // the clock tower high in the ground — background, by the Thames
      { kind: "bigben", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "fountain", scale: 1.3 },
    ],
    neuschwanstein: [
      // the castle high in the ground — background, on its hill
      { kind: "fairycastle", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 450 },
      { kind: "duckpond", scale: 1.6 },
    ],
    amsterdam: [
      // the windmill high in the ground — background, by the canals
      { kind: "dutchwindmill", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "canalhouse", scale: 1.5 },
    ],
    santorini: [
      // the blue dome high in the ground — background, on the cliff
      { kind: "bluedome", scale: 1.6, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "boat", scale: 1.3 },
    ],
    square: [
      { kind: "clocktower", scale: 1.5 },
      { kind: "statue", scale: 1.4 },
      { kind: "flowerstall", scale: 1.15 },
      { kind: "toystall", scale: 1.15 },
      { kind: "foodstall", scale: 1.15 },
    ],
    colosseum: [
      // the amphitheatre high in the ground — background, by the ruins
      { kind: "colosseum", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 520 },
      { kind: "triumphalarch", scale: 1.5 },
    ],
    pyramids: [
      // the great pyramid high in the ground — background, on the dunes
      { kind: "pyramid", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 480 },
      { kind: "sphinx", scale: 1.6 },
    ],
    petra: [
      // the treasury high in the ground — background, against the cliffs
      { kind: "treasury", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 480 },
      { kind: "petratomb", scale: 1.4 },
    ],
    cappadocia: [
      { kind: "fairychimney", scale: 1.7 },
      { kind: "rockchurch", scale: 1.5 },
    ],
    tablemountain: [
      // the cable car high in the ground — background, up the mountain
      { kind: "tablecablecar", scale: 1.8, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 480 },
      { kind: "capetowncastle", scale: 1.5 },
    ],
    harbour: [
      { kind: "lighthouse", scale: 1.4 },
      { kind: "pier", scale: 1.3 },
      { kind: "ship", scale: 1.9, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 640 },
      { kind: "fishstall", scale: 1.15 },
      { kind: "lobsterpots", scale: 1.1 },
      { kind: "beachhuts", scale: 1.6, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 490 },
      { kind: "divingboard", scale: 1.25, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 740 },
      { kind: "seagull", scale: 0.9 },
      { kind: "seagull", scale: 0.8 },
    ],
    tajmahal: [
      // the mausoleum high in the ground — background, at the end of the reflecting pool
      { kind: "tajmahal", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "statue", scale: 1.3 },
      { kind: "kite", scale: 0.9 },
    ],
    greatwall: [
      { kind: "watchtower", scale: 1.8, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "watchtower", scale: 1.4 },
      { kind: "kite", scale: 0.9 },
    ],
    kyoto: [
      { kind: "kyotopagoda", scale: 1.8, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "kyototorii", scale: 1.4 },
      { kind: "statue", scale: 1.3 },
    ],
    bali: [
      { kind: "templegate", scale: 1.6, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "statue", scale: 1.3 },
      { kind: "kite", scale: 0.9 },
    ],
    angkor: [
      { kind: "angkortower", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "angkortower", scale: 1.4 },
      { kind: "statue", scale: 1.3 },
    ],
    market: [
      { kind: "cart", scale: 1.15 },
      // Marrakech: a souk fountain instead of the fairground wheel
      { kind: "fountain", scale: 1.4 },
      { kind: "puppetbooth", scale: 1.3 },
      { kind: "fortunetent", scale: 1.45 },
      { kind: "sweetstall", scale: 1.15 },
    ],
    machu: [
      { kind: "incaruin", scale: 1.6 },
      { kind: "house", scale: 1.3 },
      { kind: "fountain", scale: 1.2 },
    ],
    rio: [
      // Christ the Redeemer high in the ground — background, on its peak
      { kind: "christstatue", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "boat", scale: 1.3 },
      { kind: "stall", scale: 1.15 },
    ],
    chichen: [
      // the step pyramid high in the ground — background, above the jungle
      { kind: "steppyramid", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "pond", scale: 1.6 },
      { kind: "house", scale: 1.2 },
    ],
    burj: [
      // the tower high in the ground — background, above the skyline
      { kind: "burjkhalifa", scale: 2.2, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "fountain", scale: 1.5 },
      { kind: "boat", scale: 1.3 },
    ],
    alps: [
      { kind: "alpschalet", scale: 1.6 },
      { kind: "pond", scale: 1.6 },
      { kind: "house", scale: 1.3 },
    ],
    sagrada: [
      // Gaudi spires high in the ground — background, by the skyline
      { kind: "sagradatower", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "mosaicbench", scale: 1.15 },
    ],
    banff: [
      { kind: "banffcanoe", scale: 1.3, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 700 },
      { kind: "banfflodge", scale: 1.6, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
    ],
    grandpalace: [
      // golden temple roofs high in the ground — background, by the gardens
      { kind: "goldenpalace", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "thaispire", scale: 1.4 },
    ],
    halong: [
      { kind: "junkboat", scale: 1.5, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 700 },
      { kind: "halongkarst", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "seagull", scale: 0.9 },
    ],
    gyeongbokgung: [
      // palace hall high in the ground — background, by the rooftops
      { kind: "koreanpalace", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "koreanpavilion", scale: 1.5 },
    ],
    milford: [
      { kind: "fjordfall", scale: 1.7, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "milfordpeak", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "seagull", scale: 0.85 },
    ],
    tigersnest: [
      // monastery high in the ground — background, on its cliff
      { kind: "cliffmonastery", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "prayerflags", scale: 1.3 },
      { kind: "bhutanchorten", scale: 1.35 },
    ],
    sigiriya: [
      // the rock fortress high in the ground — background, over the gardens
      { kind: "rockfortress", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "liongate", scale: 1.3 },
      { kind: "junglepond", scale: 1.5 },
    ],
    bagan: [
      { kind: "bagantemple", scale: 1.6 },
      { kind: "baganpagoda", scale: 1.5 },
    ],
    mara: [
      { kind: "acacia", scale: 1.6 },
      // safari animals are DECOR ONLY: small muted background props,
      // no outfits, never findable figures
      { kind: "safarigiraffe", scale: 1.15 },
      { kind: "safarizebra", scale: 1.1 },
    ],
    iguazu: [
      // the falls high in the ground — background, behind the rainforest
      { kind: "iguazufalls", scale: 2.1, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "fallsplatform", scale: 1.35 },
    ],
    dubrovnik: [
      { kind: "oldtownwall", scale: 1.7 },
      { kind: "dubbell", scale: 1.5 },
      { kind: "dubcannon", scale: 1.1 },
    ],
    banaue: [
      { kind: "ricehut", scale: 1.5 },
      { kind: "ricegranary", scale: 1.2 },
      { kind: "ricepalm", scale: 1.4 },
    ],
    petronas: [
      // twin towers high in the ground — background, over the gardens
      { kind: "twintowers", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "petpalm", scale: 1.3 },
      { kind: "petfountain", scale: 1.3 },
    ],
    marinabay: [
      // boat-topped towers high in the ground — background, over the bay
      { kind: "boatbuilding", scale: 2.0, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "supertree", scale: 1.6 },
      { kind: "sgflyer", scale: 1.8, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 480 },
    ],
    everest: [
      { kind: "everestflags", scale: 1.4 },
      { kind: "everesthut", scale: 1.4 },
      { kind: "everesttent", scale: 1.2 },
    ],
    bluelagoon: [
      // milky geothermal pool in the upper ground — background, by the lava field
      { kind: "lagoonpool", scale: 1.7, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 700 },
      { kind: "lagoonrock", scale: 1.3 },
    ],
    geiranger: [
      // cliffside farmhouse high in the ground — background, above the fjord
      { kind: "fjordfarm", scale: 1.4, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      // waterfall high in the ground — background, down the cliff face
      { kind: "geirangerfall", scale: 1.6, yMin: GROUND_MIN_Y + 20, yMax: GROUND_MIN_Y + 380 },
    ],
    lapland: [
      { kind: "logcabin", scale: 1.4 },
      { kind: "laplandsnowman", scale: 1.2 },
    ],
    nyhavn: [
      // colourful harbour house high in the ground — background, along the quay
      { kind: "nyhavnhouse", scale: 1.5, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "nyhavnship", scale: 1.6, yMin: GROUND_MIN_Y + 40, yMax: GROUND_MIN_Y + 600 },
    ],
    hallstatt: [
      // lakeside church high in the ground — background, by the lake
      { kind: "lakesidechurch", scale: 1.5, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 450 },
      { kind: "hallstatthouse", scale: 1.3 },
    ],
    lisbon: [
      { kind: "lisbontram", scale: 1.3 },
      // castle + bridge high in the ground — background, on the hills
      { kind: "lisboncastle", scale: 1.6, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "lisbonbridge", scale: 1.7, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 380 },
    ],
    moher: [
      // tower + sea stack high in the ground — background, on the cliffs
      { kind: "mohertower", scale: 1.5, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
      { kind: "moherstack", scale: 1.4, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 500 },
    ],
    edinburgh: [
      // castle high in the ground — background, on its rock
      { kind: "edinburghcastle", scale: 1.8, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "edinburghspire", scale: 1.5 },
    ],
    prague: [
      // bridge + castle high in the ground — background, over the river
      { kind: "praguebridge", scale: 1.7, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "pragueclock", scale: 1.5 },
      { kind: "praguecastle", scale: 1.7, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 380 },
    ],
    budapest: [
      // parliament + bridge high in the ground — background, on the Danube
      { kind: "budapestparliament", scale: 1.9, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 380 },
      { kind: "budapestbridge", scale: 1.7, yMin: GROUND_MIN_Y + 30, yMax: GROUND_MIN_Y + 420 },
      { kind: "budapestbastion", scale: 1.5 },
    ],
  };
  const themeLandmarks = landmarks[theme.id] ?? [];
  themeLandmarks.forEach((lm, i) => {
    const zoneW = WORLD_W / themeLandmarks.length;
    const x = zoneW * i + 160 + rng() * Math.max(80, zoneW - 320);
    const y =
      lm.kind === "seagull" || lm.kind === "kite"
        ? 90 + rng() * 380 // sky band, above the horizon
        : (lm.yMin ?? GROUND_MIN_Y + 60) +
          rng() * ((lm.yMax ?? WORLD_H - 120) - (lm.yMin ?? GROUND_MIN_Y + 60));
    decor.push({ kind: lm.kind, x, y, scale: lm.scale, flip: rng() < 0.5 });
  });

  /* ---- placement: organic, never a grid ----
     Figures gather along the winding paths, in small clusters near
     props, scattered across open ground, and a few just below the
     horizon by the buildings at the top of the ground. Rejection
     sampling keeps every figure at least MIN_GAP from its neighbours
     so nobody overlaps. Every figure's y is clamped to the GROUND
     (GROUND_MIN_Y or lower) — nobody is ever placed in the sky. */
  const MARGIN = 40;
  // v46: figures are ~20% larger, so centres sit further apart
  // (22 → 26) to keep the bigger characters from piling up
  const MIN_GAP = 26;
  const placed: { x: number; y: number }[] = [];
  const farEnough = (x: number, y: number, gap: number) =>
    placed.every((q) => Math.hypot(q.x - x, q.y - y) >= gap);
  const clampIn = (v: number, max: number) =>
    Math.max(MARGIN, Math.min(max - MARGIN, v));
  /** Ground-only y clamp: never above GROUND_MIN_Y (below the horizon). */
  const clampY = (v: number) =>
    Math.max(GROUND_MIN_Y, Math.min(WORLD_H - MARGIN, v));

  const pointOnPath = (): { x: number; y: number } => {
    const path = pick(paths);
    const seg = Math.floor(rng() * (path.points.length - 1));
    const a = path.points[seg];
    const b = path.points[seg + 1];
    const t = rng();
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    // jitter sideways off the path centre so the crowd lines the path
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = (rng() - 0.5) * 90;
    return {
      x: clampIn(px + (-dy / len) * off, WORLD_W),
      y: clampY(py + (dx / len) * off),
    };
  };

  const pointNearDecor = (): { x: number; y: number } => {
    const d = pick(decor);
    const ang = rng() * Math.PI * 2;
    const rad = 55 + rng() * 80;
    return {
      x: clampIn(d.x + Math.cos(ang) * rad, WORLD_W),
      y: clampY(d.y + Math.sin(ang) * rad),
    };
  };

  const pointNearBuildings = (): { x: number; y: number } => {
    // small groups just below the horizon, by the skyline / buildings
    // band at the top of the ground — on the ground, never in the sky
    const cx = 120 + rng() * (WORLD_W - 240);
    const cy = GROUND_MIN_Y + 30 + rng() * 150;
    const ang = rng() * Math.PI * 2;
    const rad = rng() * 70;
    return {
      x: clampIn(cx + Math.cos(ang) * rad, WORLD_W),
      y: clampY(cy + Math.sin(ang) * rad),
    };
  };

  const pointScattered = (): { x: number; y: number } => ({
    x: MARGIN + rng() * (WORLD_W - MARGIN * 2),
    y: GROUND_MIN_Y + rng() * (WORLD_H - GROUND_MIN_Y - MARGIN),
  });

  const placeOne = (): { x: number; y: number } => {
    const roll = rng();
    const pickPoint =
      roll < 0.35
        ? pointOnPath
        : roll < 0.6
          ? pointNearDecor
          : roll < 0.9
            ? pointScattered
            : pointNearBuildings;
    for (let attempt = 0; attempt < 200; attempt++) {
      const pt = pickPoint();
      if (farEnough(pt.x, pt.y, MIN_GAP)) {
        placed.push(pt);
        return pt;
      }
    }
    // Extremely unlikely at this density: try scattered points
    // again, still at the full MIN_GAP — the gap is never relaxed,
    // so the scene always keeps its minimum spacing
    for (let attempt = 0; attempt < 400; attempt++) {
      const pt = pointScattered();
      if (farEnough(pt.x, pt.y, MIN_GAP)) {
        placed.push(pt);
        return pt;
      }
    }
    // Last resort: scan a coarse grid for the first free slot
    for (let gy = GROUND_MIN_Y; gy <= WORLD_H - MARGIN; gy += 20) {
      for (let gx = MARGIN; gx <= WORLD_W - MARGIN; gx += 20) {
        if (farEnough(gx, gy, MIN_GAP)) {
          placed.push({ x: gx, y: gy });
          return { x: gx, y: gy };
        }
      }
    }
    // Unreachable at this density; keep a deterministic spot regardless
    const pt = pointScattered();
    placed.push(pt);
    return pt;
  };

  const combos: TargetCombo[] = [target, ...roles.map(makeDecoy)];
  const figures: OttoFigure[] = combos.map((c, i) => {
    const pt = placeOne();
    return {
      ...c,
      id: i,
      x: pt.x,
      y: pt.y,
      flip: rng() < 0.5,
      isTarget: i === 0,
      // v46: ~20% larger than v45 (0.8–1.15 → 0.96–1.38) so the
      // animals read as characters, not tokens, at whole-picture zoom
      scale: Math.round((0.96 + rng() * 0.42) * 100) / 100,
    };
  });
  const targetFigure = figures[0];

  return {
    dateKey,
    theme,
    season,
    figures,
    target: targetFigure,
    clue: clueText(target),
    decor,
    paths,
  };
}
