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
const DESCRIPTION =
  "Play Air Hockey free: a sliding puzzle on a 12×12 board. Slide the puck, collect 3 keys in order and unlock the exit — one clock that never stops.";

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
    a: "Yes — completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser.",
  },
  {
    q: "How does the puck move?",
    a: "One press of an arrow key, WASD key, or on-screen pad button slides the puck in a straight line until it hits a wall, an obstacle, or the edge of the board. It cannot stop mid-slide, move one cell at a time, or reverse — so every move is a commitment, and the walls are your brakes.",
  },
  {
    q: "Why can't I collect the second key first?",
    a: "The three keys in each stage have a fixed order, and only the next key is lit up. Sliding through a later key early does nothing — it stays dimmed until the keys before it are collected. The glowing key is always your current target.",
  },
  {
    q: "What happens if I get stuck?",
    a: "Nothing bad — there is no lose state, no lives and no time limit. Press Reset to put the puck and keys back to the start of the current stage and try a different route. The clock keeps running, so a reset costs you the time you have already spent, but nothing else.",
  },
  {
    q: "Does the timer reset between stages?",
    a: "No. One cumulative clock starts when you press Play and runs through every stage, including the short stage splash screens. There is no final stage — the clock never stops, and your stage count is your score.",
  },
  {
    q: "Can I play Air Hockey on my phone?",
    a: "Yes. The on-screen arrow pad below the board works exactly like the keyboard — tap a direction and the puck slides. It works in any modern browser on phones, tablets, laptops and school computers.",
  },
  {
    q: "How do I get further?",
    a: "Plan the whole route before your first slide, and count slides rather than rushing: a short route with few slides almost always beats a fast, wandering one. Learn where each stage's stops are, and use Reset early when a slide goes wrong instead of sliding around to recover.",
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
            "A sliding puzzle game. Slide the puck across a 12×12 board until it stops, collect 3 keys in fixed order per stage, unlock the exit, and clear stage after stage — Easy, Medium and Hard first, then endless new stages — against one cumulative clock.",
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
            A puck that never stops where you want it to. One press sends it
            sliding in a straight line until something stops it — so every move
            is a puzzle: line up the next key, use the walls as brakes, unlock
            the exit, and keep clearing stages before the clock embarrasses you — the stages never end.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">A puck that only knows one speed: full</SectionTitle>
        <P>
          Air Hockey is a sliding puzzle built on a single, unforgiving rule:{" "}
          <strong>the puck never stops until something stops it.</strong> There
          is no nudging, no one-cell steps, no changing your mind halfway. You
          pick a direction and the puck goes — across open floor, past keys,
          around corners it can&apos;t turn — until a wall, an obstacle, or the
          edge of the board brings it to a halt. The skill is not in your
          fingers; it is in your head, working out which line ends exactly
          where you need to be.
        </P>
        <P>
          Each stage hides three keys behind that rule, in a
          fixed order, with the exit locked until the last one is collected.
          The first three stages — Easy, Medium, Hard — teach the slide, then
          make you plan around the obstacles, then ask for a full route
          worked out in advance. After that the stages keep coming, each one
          freshly generated, and one clock runs through all of them. The real
          game is not finishing — there is no finish — it is how far you can
          go. Below the game you will find the full rules, the timing table,
          honest tips and answers to every question new players ask.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Air Hockey</SectionTitle>
        <P>Each stage takes a minute or two. Here is the whole flow, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Press Play and read the board.</strong>{" "}
            The clock starts immediately, so take a second first: find the glowing
            key (that is your next target), the dimmed keys behind it, and the
            locked exit.
          </li>
          <li>
            <strong className="text-ink">2. Slide the puck with an arrow key, WASD, or the on-screen pad.</strong>{" "}
            The puck travels in a straight line until it hits a wall, an obstacle,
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
          headers={["What happens", "Time effect"]}
          rows={[
            ["Collecting a key", "Next key lights up — no time change"],
            ["All 3 keys collected", "Exit opens — slide in to clear the stage"],
            ["Clearing a stage", "Next stage loads; the clock keeps running"],
            ["Reset", "Restores the puck and keys on this stage; timer keeps running"],
            ["Reaching a new stage", "Your stage count grows — that is your score"],
            ["Stage count", "How many stages you have cleared — the clock never stops"],
          ]}
        />
        <P>
          A first stage usually takes a minute or two, most of it
          spent staring at the board working out a route. Once you know the
          slide, a clean stage comes down to slide count: the shortest routes
          use only a handful of slides per stage, and every wasted slide is a
          second or two you will never get back. The stages after the first
          three are freshly generated each run, so there is always a new board
          to work out.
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
              body: "The puck only stops at walls, obstacles and edges, so every stop on your route has to be one of those. When a key sits in open floor, look for the wall or block behind it that the puck will actually stop against.",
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
