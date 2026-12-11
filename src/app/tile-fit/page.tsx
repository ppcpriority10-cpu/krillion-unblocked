import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyTileFitGame as TileFitGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Tile Fit — Block Puzzle | Fit the Pieces, Clear the Board";
const DESCRIPTION = "Play Tile Fit free: drag colourful blocks onto a 9×9 board, fill rows, columns and 3×3 boxes to clear them — and survive the big grey block every 10 moves.";

const GAME = getGame("tile-fit")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/tile-fit",
  ogImage: "/og/tile-fit.jpg",
});

const FAQS = [
  {
    q: "Is Tile Fit free to play?",
    a: "Yes. No account, no download, no paywall — open the page and drag. The game runs entirely in your browser, and your best score stays in your browser.",
  },
  {
    q: "Can I rotate the pieces?",
    a: "No — every piece is placed in the orientation it is dealt, which is exactly what makes Tile Fit a puzzle. A vertical five-bar and a horizontal five-bar are two very different problems, and part of the skill is keeping the board open for whichever one shows up next.",
  },
  {
    q: "What clears a line?",
    a: "A complete row of nine, a complete column of nine, or a completely filled 3×3 box. Each line pays 100 points times your current combo, so a single well-placed piece that finishes two lines on a ×2 combo earns 400 on top of its placement points.",
  },
  {
    q: "What is the big grey block?",
    a: "Every 10 placements, a large grey block — a 4×4 square missing one corner, 15 tiles — joins your tray. It is worth 150 points if you place it, but it needs a wide open space, so the progress bar is your warning to clear room before it arrives.",
  },
  {
    q: "When does the game end?",
    a: "Only when no piece in your tray fits anywhere on the board. A big grey block sitting unplaced does not end the run on its own — as long as any of the other two pieces can still go down, you keep playing.",
  },
  {
    q: "How does the combo work?",
    a: "The combo counts consecutive clearing placements, and it pays: each cleared line is worth 100 points times the combo. Clear something and it shows ×1; clear again on your very next placement and it climbs to ×2, ×3 and beyond, so every line is worth more. One placement without a clear resets it to ×0.",
  },
];

export default function TileFitPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Tile Fit",
          slug: "tile-fit",
          description:
            "A drag-and-drop block puzzle. Place colourful pieces on a 9×9 board, fill rows, columns and 3×3 boxes to clear them, chain clears for combos, and survive the big grey block that arrives every 10 moves.",
          genre: "Puzzle / Block Placement",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <TileFitGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Block puzzle · Free · No timer
          </p>
          <h1 className="mt-3 ku-h1">
            Tile Fit
          </h1>
          <P>
            Tile Fit is a block puzzle on a 9×9 board: drag three pieces at a time
            from the tray, fill a row, a column or a 3×3 box to clear it, and chain
            clears into a paying combo. Every tenth placement deals a{" "}
            <strong>big grey block that needs a wide open patch</strong> — and there
            is no rotation, no undo and no timer. The run ends only when nothing in
            the tray fits anywhere.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">A fitting puzzle with no clock to beat</SectionTitle>
        <P>
          Tile Fit is a block-placement puzzle in the spirit of the classic
          9×9 fitting games — the Blockudoku and 1010! family, where nothing falls
          and nothing is timed: <strong>you are never racing the clock, you are
          racing your own board.</strong> Every piece you place is permanent —
          there is no undo, no gravity and no way to move a tile once it is
          down — so the game is really about the spaces you leave behind. A
          board that looks tidy can be one awkward zigzag away from disaster,
          while a board that looks messy can hide a perfect slot for the next
          big piece.
        </P>
        <P>
          The tension comes from the tray. It always holds three pieces, and
          each placed piece is replaced immediately, so you can always see
          what is coming — but you can never rotate a piece, and the big grey
          block that arrives every ten placements needs a wide, clean patch of
          board. The best runs are the ones where the clears come in pairs:
          finish two lines with one piece, and the board opens up just when
          you need it most. The rules, the scoring table, honest tips and the
          questions new players ask most are all below the game.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Tile Fit</SectionTitle>
        <P>A run lasts as long as your board stays fittable — anywhere from two minutes to half an hour. Here is the whole flow:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Drag a piece from the tray.</strong>{" "}
            Press and hold any of the three pieces below the board, then drag it up
            onto the grid. The piece floats above your pointer or fingertip so it
            never hides the cells underneath.
          </li>
          <li>
            <strong className="text-ink">2. Watch the highlight.</strong> As you
            drag, the board lights up the cells the piece would land on — green when
            the spot is free, red when it overlaps a tile or runs off the edge. Let
            go on a red spot and the piece snaps back to the tray with no penalty.
          </li>
          <li>
            <strong className="text-ink">3. Fill lines to clear them.</strong>{" "}
            Complete a full row, a full column or a full 3×3 box and those tiles
            vanish for +100 each. Tiles above a cleared line stay exactly where they
            are — there is no gravity in Tile Fit.
          </li>
          <li>
            <strong className="text-ink">4. Chain clears for combos.</strong>{" "}
            Clear on one placement and the combo shows ×1. Clear again on the very
            next placement and it climbs. One placement without a clear resets it,
            so plan your clears in runs.
          </li>
          <li>
            <strong className="text-ink">5. Mind the big grey block.</strong>{" "}
            The progress bar counts your placements: every tenth one brings a big
            4×4 grey block into the tray. It is worth 150 points placed — but it
            needs a 4×4 patch of open board, so start clearing space a few moves
            before it lands.
          </li>
          <li>
            <strong className="text-ink">6. Survive as long as you can.</strong>{" "}
            The run ends only when no tray piece fits anywhere. Your final score,
            best score and time are shown on the game-over screen, and Restart is
            always one tap away.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: ten points a tile, one hundred a clear — times the combo</SectionTitle>
        <P>
          Scoring is deliberately simple: every tile you place is worth 10 points, and
          every line or box you clear adds 100 points times your current combo. Clear
          on one placement and the combo shows ×1; clear again on the very next
          placement and it climbs — so the same line is worth 100, then 200, then 300.
          There is no time bonus: the clock only counts up so you can see how long a
          run lasted.
        </P>
        <CopyTable
          headers={["What happens", "Points"]}
          rows={[
            ["Placing a piece", "10 points per tile (a 5-tile piece = +50)"],
            ["Clearing a line at combo ×1", "+100 per line, on top of placement points"],
            ["Clearing a line at combo ×2", "+200 per line — consecutive clears pay double"],
            ["Clearing a line at combo ×3", "+300 per line — and it keeps climbing"],
            ["Two lines with one placement, ×1", "+200 on top of placement points"],
            ["Placing the big grey block (15 tiles)", "+150, plus any clears it finishes"],
            ["A placement with no clear", "Combo resets to ×0"],
          ]}
        />
        <P>
          The biggest single-placement scores come from the big grey block: place it
          on a ×2 combo so it finishes a row and a box at once and one drop is worth
          550 points. Your best score is saved on your own device, so it travels with
          your browser.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to survive longer in Tile Fit</SectionTitle>
        <Tips
          items={[
            {
              title: "Keep one corner open for the big block",
              body: "The grey block needs a 4×4 patch. Pick a corner early and treat it as reserved ground — fill around it, never through it — and the block will always have a home when it arrives.",
            },
            {
              title: "Clear boxes before rows",
              body: "A 3×3 box clears with only nine tiles in a tight area, and clearing one frees a compact patch that bars and squares can use. Rows and columns need nine tiles spread across the whole board, which is harder to arrange on purpose.",
            },
            {
              title: "Place the awkward pieces first",
              body: "Zigzags, tees and long five-bars only fit in a few places. Play them while the board is still open; the single cells, dots and 2×2 squares can fill the leftover gaps later.",
            },
            {
              title: "Plan three moves ahead of the grey block",
              body: "The progress bar is a countdown, not decoration: when it reads 8 or 9 of 10, your next two placements should be about opening space, not scoring — clear a box, finish a row, and give the grey block somewhere to land. A block with nowhere to go does not end the run, but it blocks the tray slot it sits in.",
            },
            {
              title: "Set up double clears on the combo",
              body: "A row at eight tiles and a column at eight tiles that cross on one empty cell are worth setting up: one piece on the crossing cell clears both, and if it is your second clear in a row each line pays 200 instead of 100.",
            },
            {
              title: "Never split the board in two",
              body: "Two separate open patches are worse than one big one: neither may fit the next large piece, and the run ends even though the board looks half empty. Keep your empty space connected, and never leave a one-cell hole inside a box — only the dot piece can fill it.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Tile Fit FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["tile-fit"]} />
      </div>
      </div>
    </>
  );
}
