import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyCoinMazeGame as CoinMazeGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Coin Maze — Slide, Collect & Outrun the Chaser";
const DESCRIPTION = "Play Coin Maze free: slide through a garden hedge maze, collect every sun coin, and stay ahead of the chaser that replays your route eight seconds behind you.";

const GAME = getGame("coin-maze")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/coin-maze",
  ogImage: "/og/coin-maze.jpg",
});

const FAQS = [
  {
    q: "Is Coin Maze free to play?",
    a: "Yes — free in full, with no account, no download and nothing to pay for. The maze runs entirely in your browser, your best time is saved on your own device, and no part of your run is ever sent to a server.",
  },
  {
    q: "How does sliding work?",
    a: "One press of an arrow key, WASD or an on-screen arrow slides you along a whole straight corridor until a hedge is directly ahead. You cannot stop halfway or move one cell at a time, and pressing into a hedge does nothing. Each press takes you to the next corner, where you choose the next turn.",
  },
  {
    q: "What does the chaser do?",
    a: "Shortly after you start moving, a violet chaser appears and replays the exact route you took, trailing about eight seconds behind you. It never cuts corners and never hunts you down live. It only follows where you have already been. Keep sliding and it can never reach you; stop in one place for eight seconds and it will catch up.",
  },
  {
    q: "What happens when the chaser catches me?",
    a: "Only the current stage restarts, with all its coins back and you at its start. Your stage number stays the same and the clock keeps running, so getting caught costs you time, not the run. There are no lives to lose, and the stage keeps the same layout, so the attempt that just ended teaches you the next one.",
  },
  {
    q: "Are the mazes the same every time I play?",
    a: "No. Every run grows three fresh mazes, so no two games play alike. Within one run, though, a stage keeps the same layout if you get caught and it restarts — you can learn from the attempt that just ended instead of facing a new maze.",
  },
  {
    q: "Can I play Coin Maze on my phone?",
    a: "Yes. The on-screen arrow pad below the board works with taps, and the maze scales to fit small screens. On a keyboard, arrow keys and WASD both work, and the game runs in any modern browser on phones, tablets, laptops and school computers.",
  },
];

export default function CoinMazePage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Coin Maze",
          slug: "coin-maze",
          description:
            "A slide-and-collect maze game. Slide through a garden hedge maze, gather every sun coin, and outrun a chaser that replays your exact route eight seconds behind you. Three stages — Easy, Medium, Hard — one clock, no lives.",
          genre: "Puzzle / Maze",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <CoinMazeGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Slide-and-collect maze · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Coin Maze
          </h1>
          <P>
            Coin Maze is a slide-and-collect maze game: one press sends you
            sliding along a whole corridor until a hedge stops you, and every
            corridor cell holds a sun coin. Three garden mazes stand between
            you and your best time — and a violet chaser replays your exact
            route eight seconds behind you. Keep moving and it can never catch
            you. Hesitate, and it will.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">One rule, three mazes, no hiding</SectionTitle>
        <P>
          The game is built on a single readable idea: <strong>slide, collect,
          don&apos;t stop.</strong> You never steer one cell at a time — every
          press commits you to a full corridor, so the game is about reading
          the maze a turn ahead and choosing slides that sweep up coins on the
          way. The chaser turns that into a race without a countdown: it
          follows the exact path you already took, so the pressure comes from
          your own trail, not from a timer ticking down. The closest cousin on
          this site is the <a href="/air-hockey">Air Hockey</a> sliding
          puzzle, which plays by the same slide-until-you-stop rule on a
          12×12 board.
        </P>
        <P>
          Every run grows three fresh mazes, so no two games play alike — but
          within a run, a stage keeps its layout after a catch, so the attempt
          that just ended teaches you the one ahead. There are no points and
          no lives. Your only score is your total time, and your best time is
          saved on your own device. Below the game you will find the facts,
          the full rules, the stage table, honest tips and answers to every
          question new players ask.
        </P>
        <CopyTable
          headers={["The facts", "Coin Maze here"]}
          rows={[
            ["Movement", "Slide a whole corridor at a time — no single-cell steps"],
            ["Stage 1 — Easy", "13 × 11 snake path, 29 coins, no branches"],
            ["Stage 2 — Medium", "19 × 17 maze with 3 loops, 60–71 coins"],
            ["Stage 3 — Hard", "23 × 19 maze with 4 loops, 90–99 coins"],
            ["Chaser", "Replays your exact route, 8 seconds behind you"],
            ["Score", "Total time across all three stages; best time saved on your device"],
          ]}
        />

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Coin Maze</SectionTitle>
        <P>A full run takes about three to five minutes. Here is the run, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Press Play.</strong> The clock starts at once
            and runs through all three stages, catches and stage breaks — it only stops
            when the third maze is cleared.
          </li>
          <li>
            <strong className="text-ink">2. Slide with the arrows, WASD or the pad.</strong>{" "}
            One press sends you along a whole straight corridor until a hedge is directly
            ahead. Press into a hedge and nothing happens — you are never punished for a
            wrong direction.
          </li>
          <li>
            <strong className="text-ink">3. Collect coins by passing over them.</strong>{" "}
            Coins sit on the maze&apos;s path cells and vanish the moment you touch them.
            The counter under the clock shows how many are left in the stage.
          </li>
          <li>
            <strong className="text-ink">4. Keep moving — the chaser is loose.</strong>{" "}
            Shortly after you start, the violet chaser appears and replays your exact route
            about eight seconds behind you. If it touches you, the stage restarts with all
            its coins back — but the clock keeps running.
          </li>
          <li>
            <strong className="text-ink">5. Clear the stage, then the next.</strong>{" "}
            Collect the last coin to finish a stage; the next maze loads after a short
            break. Clear all three and your total time is recorded, with your best time
            saved on your device.
          </li>
          <li>
            <strong className="text-ink">6. Play again for a faster time.</strong> Every
            run grows three new mazes, so the next game is never a repeat of the last one.
          </li>
        </ol>

        {/* stages */}
        <SectionTitle id="stages">The three stages</SectionTitle>
        <P>
          Each stage is a different kind of maze, and each one asks for a different way of
          moving through it. The chaser behaves the same in all three — eight seconds
          behind your own trail.
        </P>
        <CopyTable
          headers={["Stage", "Maze", "Coins to collect"]}
          rows={[
            ["Stage 1 — Easy", "One long winding snake path with no branches", "29"],
            ["Stage 2 — Medium", "A real maze network with loops and junctions", "60–71"],
            ["Stage 3 — Hard", "A larger, denser maze with more twists", "90–99"],
          ]}
        />
        <P>
          The Easy stage teaches the slide: with only one path, the only question is how
          fast you commit to each turn. Medium adds loops, so a wrong turn costs time
          instead of ending in a dead end. Hard is simply more maze — more coins, more
          junctions, and more chances to hesitate while the chaser closes in.
        </P>

        {/* the twist */}
        <SectionTitle id="chaser">Your own trail is the danger</SectionTitle>
        <P>
          Most maze chasers hunt you; this one does something stranger — it
          replays you. The violet chaser follows the exact route you took,
          eight seconds behind, which means the danger is not a monster with a
          plan — it is your own history. A straight, purposeful route is safe,
          because by the time the chaser reaches a corner you left it long ago.
          A hesitant route is dangerous, because every pause and every backtrack
          is a place the chaser will visit, on schedule.
        </P>
        <P>
          That changes how you play: backtracking is the one thing you should
          almost never do, because the chaser is already on that path, coming
          toward you. Dead ends are the second trap — a coin at the end of a
          dead end is only worth taking on the way in, because coming back out
          walks you straight toward the chaser. And the mazes themselves are
          built for this movement: every junction sits at the end of a corridor,
          never halfway along one, so a slide always ends where a turn is
          possible and every coin is reachable. No other sliding maze game
          explains its chaser this honestly — most just call it a hunter and
          leave it there.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to beat the chaser</SectionTitle>
        <Tips
          items={[
            {
              title: "Never stand still for long",
              body: "The chaser replays your route eight seconds behind you, so a pause of eight seconds in one place is exactly what gets you caught. If you need to think, think while sliding — even a short slide resets the danger.",
            },
            {
              title: "Read the corridor before you press",
              body: "A slide commits you to the whole straight run, so glance at where it ends before you press. A slide that sweeps three coins and lands at a junction is worth more than a slide that strands you in a dead end.",
            },
            {
              title: "Clear dead ends on the way in",
              body: "Dead-end corridors hold coins you will have to come back for. Take them the first time you pass their entrance — doubling back later costs time and walks you straight towards the chaser.",
            },
            {
              title: "Don't slide back along your own trail",
              body: "The chaser is on that path behind you. Backtracking towards it is the fastest way to meet it. When you need to return somewhere, take a different corridor if the maze offers one.",
            },
            {
              title: "Use Reset when a stage goes wrong",
              body: "Reset restores the current stage's coins and puts you back at its start — the clock keeps running, but a clean restart is often faster than untangling a bad position with the chaser closing in.",
            },
            {
              title: "Learn the layout after a catch",
              body: "A caught stage restarts with the same maze, so the run that just ended was a free scouting trip. Remember where the dead ends and the coin clusters are, and the second attempt is always faster.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Coin Maze FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["coin-maze"]} />
      </div>
      </div>
    </>
  );
}
