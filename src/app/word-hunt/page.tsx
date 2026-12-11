import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyWordHuntGame as WordHuntGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Word Hunt — Daily 4×4 Word Puzzle Game";
const DESCRIPTION = "Play Word Hunt free: link letters on a daily 4×4 grid into words in 90 seconds. Tap or type, score by length, and chase the hidden word count.";

const GAME = getGame("word-hunt")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/word-hunt" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/word-hunt`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Word Hunt — free daily browser game",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [GAME.ogImage],
  },
};

const FAQS = [
  {
    q: "How does Word Hunt work?",
    a: "You get a 4×4 grid of sixteen letter dice and 90 seconds on the clock. Chain letters that touch — sideways, up, down or diagonally — into words of three letters or more, never reusing a tile inside one word. Every valid word scores by its length, and when time runs out the game shows how many words were hiding in the grid.",
  },
  {
    q: "How are words scored?",
    a: "By length, and steeply: three letters earn 1 point, four earn 2, five earn 4, six earn 7, seven earn 11, and eight or more earn 15. One long word beats a pile of short ones, which is why the last thirty seconds belong to the longest chain you can spot.",
  },
  {
    q: "Which dictionary does the game use?",
    a: "A built-in list of over 12,000 common English words from three to eight letters — everyday vocabulary, not obscure Scrabble traps. Proper nouns, abbreviations and hyphenated forms are not in it. If a familiar word is rejected, its letters are almost never connected on the grid.",
  },
  {
    q: "Can I type instead of tapping?",
    a: "Yes. On a keyboard, just type: the game finds a connected chain for the letters you type, Backspace removes a letter and Enter submits. On a phone, tap the tiles one by one and press Submit word. Typing is usually faster, because the pathfinding is done for you.",
  },
  {
    q: "Is the same grid given to everyone?",
    a: "Yes. The grid is generated from the date, so every player meets the same sixteen letters and the same hidden word count. Your score is directly comparable with anyone else's today — same board, same clock, same dictionary.",
  },
  {
    q: "What does the 'X were hiding on this grid' line mean?",
    a: "After the timer ends, the game counts every dictionary word hidden in today's grid and tells you how many you found. Finding half of them is an excellent day. The count is real, not a guess — it is computed from the same dictionary that checked your words.",
  },
];

export default function WordHuntPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Word Hunt",
          slug: "word-hunt",
          description:
            "A daily Boggle-style word puzzle: a 4×4 grid of letter dice, 90 seconds on the clock, words scored by length, and the same board for every player.",
          genre: "Word Puzzle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <WordHuntGame />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily word puzzle · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Word Hunt
          </h1>
          <P>
            Word Hunt is a daily Boggle-style word puzzle: one 4×4 grid of
            sixteen letter dice, <strong>90 seconds on the clock</strong>, and the
            same board for every player on Earth. Link neighbouring letters into
            words of three or more — longer words score steeply — then see how
            many of the grid&apos;s hidden words you found. Free in your browser,
            no sign-up, no download.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        {/* about the hunt — moved under the board */}
        <SectionTitle id="about">The grid, the dice and the dictionary</SectionTitle>
        <P>
          You can play with your fingers or your keyboard: tap tiles to build a chain, or
          simply type and watch the game find a matching path through the grid for you.
          Either way, a dictionary of 12,000+ common English words checks every
          submission the moment you make it. The format comes from Boggle, Allan
          Turoff&apos;s 1972 board game of shaken letter dice — this version keeps the
          dice and the hunt, but squeezes the round into 90 seconds and deals one
          shared grid a day. If you would rather sort words into groups than hunt
          them in a grid,{" "}
          <Link className="font-semibold text-steel hover:underline" href="/group-up">
            Group Up
          </Link>{" "}
          is the same idea turned sideways.
        </P>

        <SectionTitle id="how-to-play">How to play Word Hunt</SectionTitle>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start the hunt.</strong> Today&apos;s grid
            is dealt from the date — sixteen letters shaken from sixteen dice,
            identical for every player.
          </li>
          <li>
            <strong className="text-ink">2. Build a word.</strong> Tap neighbouring
            tiles one by one, or type on a keyboard and let the game trace the path.
            Each next tile must touch the previous one in any of the eight directions,
            and no tile can be used twice in one word.
          </li>
          <li>
            <strong className="text-ink">3. Submit.</strong> Press Enter or tap Submit word.
            A valid word joins your found list with its points; an invalid one gets a
            short on-screen reason instead of a punishment.
          </li>
          <li>
            <strong className="text-ink">4. Keep hunting for 90 seconds.</strong> Wrong
            guesses cost nothing, so keep trying — the clock is the only judge, and
            the hidden word count is the target.
          </li>
          <li>
            <strong className="text-ink">5. Read the post-game report.</strong> Your score,
            your longest word and — the number every player argues about — how many
            words were hiding in the grid in total.
          </li>
        </ol>

        <SectionTitle id="scoring">Word Hunt scoring: length pays, steeply</SectionTitle>
        <P>Points grow faster than word length, so one long word beats a pile of short ones:</P>
        <CopyTable
          headers={["Word length", "Points", "Why it matters"]}
          rows={[
            ["3 letters", "1", "Bank these early"],
            ["4 letters", "2", "Twice a short word"],
            ["5 letters", "4", "Four short words in one"],
            ["6 letters", "7", "The first real prize"],
            ["7 letters", "11", "A run-maker"],
            ["8+ letters", "15", "The grid's jackpot"],
          ]}
        />
        <P>
          The &ldquo;Qu&rdquo; tile counts as its two letters, so QUARTZ is a six-letter word
          from five tiles — and a Qu sitting beside an A, an R, a T and a Z is the best
          start a grid can give you. Proper nouns, abbreviations and hyphenated forms
          are not in the dictionary.
        </P>

        <SectionTitle id="tips">Four tips for a bigger haul</SectionTitle>
        <Tips
          items={[
            {
              title: "Run the 90-second plan",
              body: "Spend the first thirty seconds banking short, certain words; the middle thirty stretching them with -S, -ED and -ING; and the last thirty chasing the longest chain you spotted. A plan beats random hunting, because the clock never pauses.",
            },
            {
              title: "Grow every word you find",
              body: "Found STAR? Check STARS, STARE, STARED and START — one good stem often hides four words in the same cluster, and each one scores on its own.",
            },
            {
              title: "Type on a keyboard, tap on a phone",
              body: "Typing is faster because the game solves the pathfinding for you: if your typed word has any connected chain, it is accepted at once. On a phone, tap deliberately — a wrong tile costs you the seconds it takes to undo.",
            },
            {
              title: "Hunt the Qu and the S first",
              body: "A Qu tile is two letters for the price of one, and any S on the grid can pluralise almost every noun near it. Scan for those two tiles before the clock starts in your head.",
            },
          ]}
        />

        <SectionTitle id="faq">Word Hunt FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <div className="mt-12 rounded-3xl border border-border bg-card p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-ink">Keep reading</h2>
          <ul className="mt-3 space-y-2 text-sm font-semibold text-sea-700">
            <li>
              <Link className="hover:underline" href="/krillion-unblocked">
                Play the flagship: Krillion Unblocked →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/how-to-play#word-hunt">
                Word Hunt rules in the combined guide →
              </Link>
            </li>
          </ul>
        </div>

        <MoreGames exclude={["word-hunt"]} />
      </div>
    </>
  );
}
