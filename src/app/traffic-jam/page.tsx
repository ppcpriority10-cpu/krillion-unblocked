import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyTrafficJamGame as TrafficJamGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Traffic Jam — Sliding Block Puzzle | Rush Hour Game";
const DESCRIPTION = "Play Traffic Jam free: slide cars and trucks aside and drive the red car out. Three hand-designed stages, then endless jams — one clock across every stage.";

const GAME = getGame("traffic-jam")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/traffic-jam",
  ogImage: "/og/traffic-jam.jpg",
});

const FAQS = [
  {
    q: "Is Traffic Jam free to play?",
    a: "Yes — free to play, with no account, no download and no purchase anywhere in the game. It runs in your browser on any device, and your best time for the first three stages is saved locally, on your own machine.",
  },
  {
    q: "How do I move the cars?",
    a: "Drag any car or truck with your mouse or finger: every vehicle slides only along its own long axis, horizontal cars left and right, vertical ones up and down, and it snaps to the grid when you let go. You can also tap a car to select it, then nudge it one square at a time with the arrow keys.",
  },
  {
    q: "How is the score counted?",
    a: "Your only score is time. One clock counts up across every stage, and the run never ends — after the three hand-designed stages, a fresh jam is generated for every stage. Your best time is your best total for the first three stages. Fewer, smarter slides mean a faster time; there are no points, stars or move limits.",
  },
  {
    q: "Can I undo a move?",
    a: "Yes. The Undo button steps back one slide at a time, as far as you like, and it costs nothing — so you can always back out of a dead end and try a different route. Reset restores the current stage's starting positions, but the clock keeps running, so undo is the cheaper fix.",
  },
  {
    q: "What if I get stuck?",
    a: "You can't get permanently stuck. Every layout is checked by a solver before it ships, so a solution always exists, and Undo lets you rewind any number of slides. If the whole board feels tangled, Reset gives you a clean stage to rethink from — the clock keeps running, but the board is fresh.",
  },
  {
    q: "How many stages are there?",
    a: "As many as you can clear. The first three are hand-designed — Easy, Medium and Hard — and from Stage 4 on every grid is freshly generated, so the stages never run out. Each stage is a fresh 6×6 grid with the same exit: the red car always starts in the middle row and always leaves through the right edge.",
  },
];

export default function TrafficJamPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Traffic Jam",
          slug: "traffic-jam",
          description:
            "A Rush Hour-style sliding-block puzzle. Drag cars and trucks along their own axis, clear a path through the jam, and drive the red car out the right edge of the grid across endless stages against one clock. Time is the only score — no points, no stars, no move limit.",
          genre: "Puzzle / Sliding Block",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <TrafficJamGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Sliding-block puzzle · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Traffic Jam
          </h1>
          <P>
            Traffic Jam is a Rush Hour-style sliding-block puzzle on a 6×6
            grid: the red car sits in the middle row, boxed in by cars and
            trucks that slide only along their own length, and the only way
            out is the right edge. Three hand-designed stages open the run,
            then a fresh jam is generated for every stage — and one clock
            counts across them all. No points, no stars: time is the only score.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">Why a simple slide turns into a puzzle</SectionTitle>
        <P>
          Traffic Jam looks like a driving game and plays like a chess problem,
          because{" "}
          <strong>
            nothing moves sideways, nothing can be pushed, and
            nothing can turn around.
          </strong>{" "}
          A car blocking the exit can only slide along its own row or column, and
          the space it needs to slide into is usually occupied by another car —
          which needs its own space, which is occupied by another. Solving a
          stage means unpicking that chain in the right order, and the order is
          rarely the one you try first. The puzzle is Rush Hour, invented by
          Nob Yoshigahara in Japan in the 1970s and published by ThinkFun in
          1996 — this is an independent browser version, not affiliated with
          ThinkFun — and if you like sliding puzzles, the{" "}
          <a href="/air-hockey">Air Hockey</a> sliding puzzle plays by the same
          one-move-at-a-time patience on a 12×12 board.
        </P>
        <P>
          Three hand-designed stages — Easy, Medium and Hard — open the run,
          and from Stage 4 on a fresh jam is generated for every stage, so the
          stages never run out. One clock counts up through every stage, so
          a slow first stage follows you for as long as you keep driving.
          There is no time limit and no way to lose: the only opponent is
          your own best time, and Undo means a wrong turn never costs you
          the run. Below the game you will find the facts, the full rules, the
          timing table, honest tips and answers to every question new drivers ask.
        </P>
        <CopyTable
          headers={["The facts", "Traffic Jam here"]}
          rows={[
            ["Grid", "6 × 6; red car starts in row 3, exits through the right edge"],
            ["Vehicles", "Cars 2 squares, trucks 3 squares — slide only along their own axis"],
            ["Stages", "Easy, Medium, Hard hand-designed, then endless generated stages"],
            ["Score", "Total time across stages — not move count"],
            ["Undo", "Free and unlimited — rewind as far as you like"],
            ["Best time", "Best total for stages 1–3, saved on your device"],
          ]}
        />

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Traffic Jam</SectionTitle>
        <P>The first three stages take about two to five minutes — after that the generated stages keep coming for as long as you want to play. Here is how a run goes:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Press Play.</strong> Each stage opens
            with its difficulty label and a short 3-2-1-GO countdown. The clock
            starts when the countdown hits GO.
          </li>
          <li>
            <strong className="text-ink">2. Drag a car along its own length.</strong>{" "}
            Horizontal cars slide left and right, vertical cars slide up and down.
            One drag can move a car several squares at once — it snaps to the
            grid when you let go. A drag into a blocked square does nothing.
          </li>
          <li>
            <strong className="text-ink">3. Clear the middle row.</strong> The red
            car has to reach the right edge of row 3, so work out which cars sit
            in its path and where each one can slide to get out of the way.
          </li>
          <li>
            <strong className="text-ink">4. Drive the red car out.</strong> When
            the row is clear, drag the red car right through the EXIT marker. The
            stage time is banked and the next grid loads.
          </li>
          <li>
            <strong className="text-ink">5. Use Undo when a route goes wrong.</strong>{" "}
            Undo steps back one slide at a time, as far as you like, and it never
            costs time. Reset restores the whole stage — but the clock keeps
            running, so use it sparingly.
          </li>
          <li>
            <strong className="text-ink">6. Beat your best total.</strong> Your
            best time is your best total for the first three stages — kept on
            your own device. After Stage 3 the stages keep coming, each one
            freshly generated, so see how far you can drive.
          </li>
        </ol>

        {/* rules / timing */}
        <SectionTitle id="scoring">Rules: time is the only score</SectionTitle>
        <P>
          There are no points, no stars and no move limit. Your score is your
          total time — the clock runs while you play and pauses only for the
          countdown and the short stage-change splash. Your best time is your
          best total for the first three stages.
        </P>
        <CopyTable
          headers={["What happens", "Time effect"]}
          rows={[
            ["Sliding a car or truck", "No penalty — but every second counts"],
            ["Undo a slide", "Free — rewind as far as you like"],
            ["Reset a stage", "Board restores; the clock keeps running"],
            ["Clearing a stage", "Stage time is banked; next stage loads"],
            ["Clearing Stage 3", "Best time is banked — then the generated stages begin"],
            ["Best time (stages 1–3)", "Saved on your device; beaten only by a faster run"],
          ]}
        />
        <P>
          The move counter under the board is just for your own sense of the
          puzzle — it never affects your time. Short, planned solutions are
          almost always faster than quick, random shuffling, because every
          wasted slide is a slide you have to undo.
        </P>

        {/* the twist */}
        <SectionTitle id="clock">Time, not moves — and why that changes everything</SectionTitle>
        <P>
          Almost every other version of this puzzle scores you on fewest moves:
          a par, three stars, a shortest-solution badge. This one scores you on
          the clock instead, and that changes how you play. A perfect
          fewest-moves solve done slowly loses to a slightly longer solve done
          decisively, because the clock does not care how elegant your route
          was — it cares how long you took to find it. Planning still matters,
          but only up to the point where thinking costs more than sliding.
        </P>
        <P>
          The second thing the clock changes is the red car itself. In harder
          layouts the red car has to back up — slide left, away from the exit —
          to let another vehicle cross the exit row, and spotting that is most
          of the difficulty. Players who only ever push the red car rightwards
          stall on exactly those boards. If the exit row will not clear, ask
          whether the red car is the thing in the way.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to clear the jam faster</SectionTitle>
        <Tips
          items={[
            {
              title: "Read the exit row first",
              body: "Before touching anything, look at the middle row and name every car standing in the red car's way. Those are the only cars that must move — everything else is just in their way.",
            },
            {
              title: "Work backwards from the blocker",
              body: "Pick the car blocking the exit and ask where it needs to go. If that space is taken, ask where that car needs to go. Follow the chain to its end and you will find the first move that actually helps.",
            },
            {
              title: "Trucks need three squares of room",
              body: "The long trucks are the hardest pieces to park: a truck needs three clear squares along its column or row. Plan their destination before you start moving cars around them.",
            },
            {
              title: "One long drag beats three short ones",
              body: "A car can slide several squares in a single drag. When the path is clear, drag it all the way in one motion — it is faster and it keeps your move count (and your thinking) tidy.",
            },
            {
              title: "Undo early, undo often",
              body: "The moment a route feels wrong, undo back to the last decision that felt right. Undo is free and unlimited — the expensive mistake is pushing on with a bad board for another minute.",
            },
            {
              title: "Park cars where they won't be needed",
              body: "When you move a blocker out of the way, slide it somewhere it won't block the next car in the chain — a corner or an edge, not the middle of another car's path.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Traffic Jam FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["traffic-jam"]} />
      </div>
      </div>
    </>
  );
}
