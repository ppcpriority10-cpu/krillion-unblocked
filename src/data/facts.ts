/**
 * Fact of the Day — a small file of short, original, general-knowledge
 * facts, written in our own words. One fact is shown on the home page,
 * picked deterministically by the day of the year, so every visitor sees
 * the same fact on the same day and it changes at midnight.
 */

export const FACTS: string[] = [
  "A group of flamingos is called a flamboyance — and a flock can number in the thousands.",
  "A day on Venus lasts longer than a year on Venus: it takes about 243 Earth days to spin once, but only 225 to circle the Sun.",
  "Wombat droppings are cube-shaped. They are the only known animal that produces cubes, which stop the droppings rolling away.",
  "The Eiffel Tower grows about 15 centimetres taller in summer, as its iron expands in the heat.",
  "Sound travels roughly four times faster in water than it does in air.",
  "The first oranges were green. They grew in Southeast Asia, and the colour was named after the fruit — not the other way round.",
  "Hot water can sometimes freeze faster than cold water. Scientists call this the Mpemba effect, and they still argue about why it happens.",
  "The Moon drifts about 3.8 centimetres farther from Earth every year — roughly as fast as your fingernails grow.",
  "Sea otters hold paws while they sleep, so they do not drift apart on the waves.",
  "The shortest war in history lasted around 38 minutes, between Britain and Zanzibar in 1896.",
  "Strawberries are the only common fruit that wears its seeds on the outside.",
  "The Pacific Ocean covers more of Earth's surface than all of its land put together.",
  "Saturn is so light for its size that it would float in a big enough bathtub of water.",
  "A bolt of lightning is about five times hotter than the surface of the Sun.",
  "The first computer programmer was Ada Lovelace, who wrote an algorithm in the 1840s — before any computer existed to run it.",
  "A blue whale's heart is roughly the size of a small car, and weighs about as much as one too.",
  "Sharks are older than trees. Sharks appeared about 450 million years ago, trees about 390 million.",
  "There are more trees on Earth than stars in the Milky Way galaxy.",
  "Glass is made mostly from sand, melted at very high heat until it turns clear.",
  "Cows form close friendships, and they can become stressed when separated from their best friend.",
  "\u201CGo.\u201D is a complete sentence in English — one of the shortest possible.",
  "A single cloud can weigh as much as 500 tonnes — about the same as a hundred elephants.",
  "The word \u201Crobot\u201D comes from a Czech word for forced labour.",
  "Penguins can leap up to three metres out of the water and onto the ice.",
  "Your body makes around 25 million new cells every second.",
  "The human brain is about three-quarters water.",
  "There are more possible games of chess than atoms in the observable universe.",
  "Lake Baikal in Siberia is the deepest lake in the world, and it holds about a fifth of all the fresh surface water on Earth.",
  "Ants do not have lungs. They breathe through tiny holes in the sides of their bodies.",
  "The Sahara is the largest hot desert in the world — roughly the size of the United States.",
  "Honeybees can learn to recognise human faces, and remember them for days.",
];

/** Day of the year, 1-based (Jan 1 = 1). */
export function dayOfYear(d: Date = new Date()): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

/** Today's fact — day-of-year mod the number of facts, so it rotates. */
export function factOfTheDay(d: Date = new Date()): string {
  return FACTS[dayOfYear(d) % FACTS.length];
}
