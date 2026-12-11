import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyAirHockeyGame as AirHockeyGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Air Hockey — Sliding Puzzle Game | Endless Stages";
const DESCRIPTION = "Play Air Hockey free: a sliding puzzle on a 12×12 board. Slide the puck, collect 3 keys in order and unlock the exit — one clock that never stops.";

const GAME = getGame("air-hockey")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/air-hockey",
  ogImage: "/og/air-hockey.jpg",
});

const FAQS = [
  {
    q: "Is Air Hockey free to play?",
    a: "Yes, completely free, with no account, no download and no paywall of any kind. The game runs entirely in your browser on a phone, tablet, laptop or school computer, and your best run is saved on your own device for the next visit.",
  },
  {
    q: "Is this the table sport with mallets?",
    a: "No. The name is the same, but the game is not. There is no opponent, no mallet and no goal to defend. This is a sliding puzzle: one puck on a 12×12 board, three keys to collect in order, and an exit to reach. If you came looking for the table game, give the puzzle three slides first.",
  },
  {
    q: "How does the puck move?",
    a: "One press of an arrow key, WASD or the on-screen pad sends the puck sliding in a straight line until it hits a wall, a grey block or the board edge. It cannot stop halfway, move one cell at a time or reverse mid-slide, so every press is a commitment and the walls are your brakes.",
  },
  {
    q: "Why can't I collect the second key first?",
    a: "The three keys in each stage have a fixed order, and only the next key glows. Sliding through a later key early does nothing — it stays dimmed until the keys before it are collected. The glowing key is always your current target, so follow the light and ignore the rest.",
  },
  {
    q: "What happens if I get stuck?",
    a: "Nothing bad. There is no lose state, no lives and no time limit. Press Reset to put the puck and keys back to the start of the current stage and try a different route. The clock keeps running, so a reset costs you the seconds already spent, but nothing else.",
  },
  {
    q: "Does the timer reset between stages?",
    a: "No. One cumulative clock starts when you press Play and runs through every stage, including the short splash screens between them. There is no final stage, so the clock never stops — your stage count is your score, and your best run is the one with the most stages in the least time.",
  },
];

export default function AirHockeyPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Air Hockey",
          slug: "air-hockey",
          description:
            "A sliding puzzle game, not the table sport. Slide the puck across a 12×12 board until a wall or block stops it, collect 3 keys in fixed order per stage, unlock the exit, and clear stage after stage — Easy, Medium and Hard first, then endless generated stages — against one cumulative clock.",
          genre: "Puzzle / Sliding Puzzle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <AirHockeyGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Sliding puzzle · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Air Hockey
          </h1>
          <P>
            Air Hockey is a sliding puzzle, not the table sport: one puck, a
            12×12 board, and a rule with no exceptions — the puck slides in a
            straight line until a wall, a block or the edge stops it. Every
            stage hides three keys in a fixed order behind that rule, and the
            exit stays locked until the last key is collected. There is no
            finish line and no time limit; one clock runs through every stage,
            and how far you get is the score.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">A puck with no brakes</SectionTitle>
        <P>
          The whole game is one rule: <strong>press a direction and the puck
          goes until something stops it.</strong> There is no nudging, no
          single-cell step, no changing your mind halfway through a slide — and
          no opponent across a table, because this is a puzzle, not the arcade
          sport the name suggests. The skill sits in your head, not your
          hands: before the first press, you work out which line ends exactly
          where the next key is. If you like one-rule sliding games, the{" "}
          <a href="/coin-maze">Coin Maze</a> slide-and-collect maze plays by
          the same idea, with a chaser replaying your route behind you.
        </P>
        <P>
          Each stage hides three keys in a fixed order, with only the next one
          glowing, and the exit locked until all three are collected. The first
          three stages — Easy, Medium, Hard — are hand-designed to teach the
          slide, then the obstacles, then the full route; after that every
          stage is freshly generated, so no two runs share the same boards.
          One clock starts when you press Play and never stops, through
          stages, splashes and resets alike. Below the board are the facts,
          the full rules, the timing table, honest tips and the questions new
          players ask most.
        </P>
        <CopyTable
          headers={["The facts", "Air Hockey here"]}
          rows={[
            ["Board", "12 × 12 grid, with walls and grey blocks as stops"],
            ["Keys per stage", "3, in a fixed order — only the next one glows"],
            ["Stages", "Easy, Medium and Hard hand-designed, then endless generated stages"],
            ["Scoring", "Stages cleared against one clock that never stops"],
            ["Par", "Every stage has a shortest-slide count — match it for a perfect rating"],
            ["Cost", "Free, no account, no download"],
          ]}
        />

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Air Hockey</SectionTitle>
        <P>Each stage takes a minute or two — here is the whole flow:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Press Play and read the board.</strong>{" "}
            The clock starts immediately, so take a second first: find the glowing
            key (that is your next target), the dimmed keys behind it, and the
            locked exit.
          </li>
          <li>
            <strong className="text-ink">2. Slide the puck with an arrow key, WASD, or the on-screen pad.</strong>{" "}
            The puck travels in a straight line until it hits a wall, a block,
            or the board edge. Pressing into something directly beside the puck
            does nothing.
          </li>
          <li>
            <strong className="text-ink">3. Collect the glowing key.</strong>{" "}
            Slide through its cell or land on it — either way it counts. The next
            key lights up, and a banner tells you how many you have.
          </li>
          <li>
            <strong className="text-ink">4. Collect all three keys to open the exit.</strong>{" "}
            The locked exit turns into a glowing open doorway. Until then it is
            just another tile — sliding through it early does nothing.
          </li>
          <li>
            <strong className="text-ink">5. Slide into the exit to clear the stage.</strong>{" "}
            The next stage loads with a short splash, and the clock keeps running.
            There is no last stage — clear one and the next appears, for as long as you keep going.
          </li>
          <li>
            <strong className="text-ink">6. Stuck? Reset the stage.</strong>{" "}
            Reset puts the puck and the keys back to the start of the current
            stage. It does not touch the timer, so use it early when a route
            goes wrong instead of wandering.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: one clock, endless stages</SectionTitle>
        <P>
          There are no points, no lives and no time limit. The clock starts when you press
          Play and never stops — your score is how many stages you clear, and how fast you clear them.
        </P>
        <CopyTable
          headers={["What happens", "What it means"]}
          rows={[
            ["Collecting a key", "Next key lights up — no time change"],
            ["All 3 keys collected", "Exit opens — slide in to clear the stage"],
            ["Clearing a stage", "A rating against par: match par for a perfect clear"],
            ["Reset", "Restores the puck and keys on this stage; timer keeps running"],
            ["Reaching a new stage", "Your stage count grows — that is your score"],
            ["The clock", "Runs from Play through every stage; there is no last stage"],
          ]}
        />
        <P>
          Every stage carries a par: the fewest slides a solver needs to clear
          it. Match par and the clear is rated perfect; a couple of slides over
          is still sharp; further over and the rating says so plainly. Because
          each slide takes about the same time to animate, the fastest runs are
          the ones with the fewest slides — so par is not a decoration, it is
          the target. The stages after the first three are freshly generated
          each run, so there is always a new board to work out.
        </P>

        {/* what the name gets wrong */}
        <SectionTitle id="name">What the name gets wrong</SectionTitle>
        <P>
          Search for air hockey and you will mostly find the table sport: two
          mallets, a first to seven goals, bank shots off the rails. This game
          keeps the puck and the low-friction slide and drops everything else.
          That is why the first line of this page says it plainly — if you
          arrived expecting a mallet, give the puzzle three slides before you
          leave. The slide-until-you-stop rule is the whole game, and it comes
          from the old ice-cave puzzles of role-playing games, where a frozen
          floor carried you in a straight line until a rock stopped you.
        </P>
        <P>
          The other thing the name hides is the par system. Most sliding
          puzzles only ask you to finish; this one tells you, after every
          stage, how many slides the shortest route needed. That number turns
          a casual clear into a target: finish a stage in seven slides when
          par is five, and you know exactly where the two wasted slides went.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to slide faster</SectionTitle>
        <Tips
          items={[
            {
              title: "Plan the whole route before the first slide",
              body: "The clock is already running, but ten seconds of thinking beats thirty seconds of wandering. Trace the route in your head — key, stop, key, stop, exit — and only then start pressing keys.",
            },
            {
              title: "Use the walls as brakes",
              body: "The puck only stops at walls, blocks and edges, so every stop on your route has to be one of those. When a key sits in open floor, look for the wall or block behind it that the puck will actually stop against.",
            },
            {
              title: "Count slides, not seconds",
              body: "Each slide takes about the same time to animate, so the fastest runs are the ones with the fewest slides. If a route needs six slides and another needs four, the four-slide route wins even if it looks longer on the board.",
            },
            {
              title: "Follow the glow, ignore the rest",
              body: "Only the glowing key can be collected — the dimmed keys are just showing you what's coming. Sliding through a dimmed key early wastes a slide and buys you nothing.",
            },
            {
              title: "Reset early when a slide goes wrong",
              body: "A bad slide usually leaves the puck somewhere awkward, and sliding back out costs more time than starting the stage over. Reset is free except for the seconds already spent — use it the moment a route breaks.",
            },
            {
              title: "Corners are one-way doors",
              body: "A puck in a corner can only leave in two directions, and a puck against a long wall has few options. Avoid parking the puck in a corner unless the next key is on one of its two exit lines.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Air Hockey FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["air-hockey"]} />
      </div>
      </div>
    </>
  );
}
