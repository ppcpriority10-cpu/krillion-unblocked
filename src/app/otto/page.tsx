import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component).
   Switched 2026-12-10 (Wave 4) to OttoDailyGame from ReadyShell:
   same game, but the SSR ready shell paints first (LCP) and the
   game swaps in once its boot resolves. */
import { OttoDailyGame as OttoGame } from "@/components/site/ReadyShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Otto — Find Otto in the Crowd | Daily Seek-and-Find Game";
const DESCRIPTION = "Play Otto free: one crowded scene a day, 500 animals, and one of them is Otto. Match the full clue — species, scarf, hat, top and item — and beat the clock.";

const GAME = getGame("otto")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/otto",
  ogImage: "/og/otto.jpg",
});

const FAQS = [
  {
    q: "Is Otto free to play?",
    a: "Yes, completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser, and your results and best times are stored on your own device, so nothing about your search ever leaves the browser.",
  },
  {
    q: "When does the daily Otto scene reset?",
    a: "At midnight in your own local time zone, not at a fixed hour somewhere else. After you finish, the result screen shows a countdown to the next crowd. Everyone playing on the same day gets the same scene and the same clue, wherever they live.",
  },
  {
    q: "How does the timer work?",
    a: "The scene takes about two seconds to paint in, and the clock only starts once it is finished, so nobody gets a head start. The stopwatch runs until you tap Otto. A wrong tap adds 10 seconds to your final time, and each hint adds 60 seconds.",
  },
  {
    q: "What do hints do?",
    a: "Each hint greys out the whole scene except for one patch that contains Otto, and the patch gets smaller with every hint. You get three hints a day, each costing 60 seconds. The patch is never centred on Otto, so you still have to look inside it.",
  },
  {
    q: "What happens if I give up?",
    a: "Otto is revealed with a green ring, and the day counts as played but not found. Your search time is still recorded, but a give-up can never set a best time — only a found Otto counts towards your record.",
  },
  {
    q: "Why do so many animals look almost like Otto?",
    a: "That is the whole game. The crowd is built with deliberate lookalikes: the right animal in the wrong scarf, the right scarf on the wrong animal, the right hat with the wrong top. No single feature identifies Otto — you have to match the full combination from the clue.",
  },
];

export default function OttoPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Otto",
          slug: "otto",
          description:
            "A daily seek-and-find game. One crowded scene a day with 500 dressed-up animals — find the one that matches the full clue (species, scarf, hat, top and carried item) against the clock. Wrong taps cost 10 seconds, hints cost 60.",
          genre: "Puzzle / Seek-and-Find",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <OttoGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily seek-and-find · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Otto
          </h1>
          <P>
            Otto is a daily seek-and-find game: one crowded scene a day, 500
            dressed-up animals, and a single animal that matches the clue —
            species, scarf, hat, top and carried item. Match the whole
            combination, not just one piece, and beat the clock. Wrong taps
            cost 10 seconds, hints cost 60, and there is one try a day.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">What makes the search addictive</SectionTitle>
        <P>
          Otto is a daily seek-and-find game with a twist that turns a simple
          hiding game into a real test of attention: <strong>the crowd is full of
          deliberate lookalikes.</strong> Dozens of animals share part of Otto&apos;s
          look — the right fox in the wrong scarf, the right scarf on a bear, the right
          hat with the wrong top. No single feature gives Otto away, so the win comes
          from holding the whole combination in your head while your eyes sweep the crowd.
          The format owes a debt to Martin Handford&apos;s Where&apos;s Waldo picture books
          from 1987 — Otto is an animal, not Waldo, and this is an independent game, not
          affiliated with the books.
        </P>
        <P>
          Every day brings a fresh scene — a park, a town square, a harbour or a market —
          with a new clue and a new hiding place, and everyone playing that day searches
          the same picture, with one attempt a day, so every tap matters: a wrong guess costs
          ten seconds, and the clock never stops. The crowd is 500 animals exactly —
          499 decoys and one Otto — which is a bigger crowd than most seek-and-find games
          offer. If you like daily visual puzzles, <a href="/colour-memory">Colour Memory</a> tests
          your eye a different way, with colours instead of crowds. Below the game you
          will find the facts, the full rules, the scoring table, honest tips and answers
          to every question new searchers ask.
        </P>
        <CopyTable
          headers={["The facts", "Otto here"]}
          rows={[
            ["Scene", "One painted crowd a day — park, square, harbour, market"],
            ["Crowd", "500 animals: 499 decoys and one Otto"],
            ["Clue", "Species, scarf, hat, top and carried item — all five must match"],
            ["Wrong tap", "+10 seconds on your final time"],
            ["Hint", "+60 seconds each, max 3 a day; the patch shrinks every time"],
            ["Reset", "Local midnight; everyone searches the same scene"],
          ]}
        />

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Otto</SectionTitle>
        <P>A full search takes about two to five minutes. Here is how a search runs, in order:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Read the clue.</strong> It names the species,
            the scarf (colour and pattern), the hat (colour and type), the top colour and
            the item Otto is carrying. Hold the whole combination — no single piece is
            enough on its own.
          </li>
          <li>
            <strong className="text-ink">2. Start the search.</strong> The scene takes
            about two seconds to paint in. The clock starts only when the crowd is
            finished, so nobody gets a head start.
          </li>
          <li>
            <strong className="text-ink">3. Pan and zoom around the crowd.</strong> Drag
            to move across the scene and use the + and − buttons (or your scroll wheel) to
            zoom in. At full view the animals are small — zooming in close is how you check
            scarves and hats properly.
          </li>
          <li>
            <strong className="text-ink">4. Tap the animal you think is Otto.</strong>{" "}
            Tap the right one and the clock stops. Tap the wrong one and 10 seconds are
            added to your final time — so check the full combination before you tap.
          </li>
          <li>
            <strong className="text-ink">5. Use a hint if you are stuck.</strong> A hint
            greys out the whole scene except a patch that contains Otto. You get three a
            day, each costs 60 seconds, and each patch is smaller than the last — but the
            patch is never centred on Otto, so you still have to search inside it.
          </li>
          <li>
            <strong className="text-ink">6. Collect your result.</strong> The result screen
            shows your final time with the penalty breakdown, your best time, and how many
            days you have found Otto. The share box copies a spoiler-free result — no
            hiding place, ever.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: time is everything</SectionTitle>
        <P>
          Your score is your final time — the stopwatch plus any penalties. There is no
          time limit, so the pressure comes from your own best time and from everyone else
          searching the same scene today.
        </P>
        <CopyTable
          headers={["What happens", "Time effect"]}
          rows={[
            ["Finding Otto", "Clock stops — your search time is locked in"],
            ["Wrong tap", "+10 seconds added to your final time"],
            ["Hint (max 3 per day)", "+60 seconds each; patch shrinks every time"],
            ["Give up", "Otto is revealed; the day counts as played, not found"],
            ["Clean search (no wrong taps, no hints)", "Final time = search time — the fastest possible"],
          ]}
        />
        <P>
          Best times only count when Otto is found — a give-up can never set a record.
          Most searches land between one and four minutes; a clean sub-minute search is
          a genuinely sharp piece of looking. Your best time and your found-days count
          are kept on your own device, so they travel with your browser.
        </P>

        {/* the decoy system */}
        <SectionTitle id="decoys">How the decoys are built</SectionTitle>
        <P>
          The crowd is not random. About fifty animals in each scene are dressed to
          share part of the clue on purpose: some are Otto&apos;s species in his hat
          with a different scarf, some wear his scarf on the wrong animal, some wear
          his whole outfit except for the carried item. That is why the first animal
          that matches two features is almost always a trap — the game is designed so
          that a half-match feels like a find. The only defence is the full
          combination, checked piece by piece.
        </P>
        <P>
          That is also why the rarest feature is the best place to start. A dotted
          scarf, a top hat or a fish in the crowd is scarce, so sweeping for the
          clue&apos;s most unusual piece cuts 500 animals down to a handful of
          candidates in seconds. Start with the common features — a striped scarf,
          a red top — and you will be checking lookalikes all afternoon.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to find Otto faster</SectionTitle>
        <Tips
          items={[
            {
              title: "Search by the rarest feature first",
              body: "Some features are scarce in the crowd — a dotted scarf, a top hat, a fish. Pick the clue's most unusual piece and sweep for that first; it cuts 500 animals down to a handful of candidates fast.",
            },
            {
              title: "Zoom in before you tap",
              body: "At full view, a striped scarf and a dotted scarf look identical, and so do a cap and a beanie. Zoom right in on a candidate and check every piece of the clue before you spend a tap — each wrong one costs 10 seconds.",
            },
            {
              title: "Sweep in lanes, not at random",
              body: "Work the scene left to right in horizontal strips, zoomed to a comfortable level, instead of jumping around. Random hopping re-checks the same animals and misses whole corners.",
            },
            {
              title: "Distrust the first match you see",
              body: "The crowd is built to bait you: the first animal that matches two features is almost always a decoy. If the scarf is right but the hat is wrong, it is not Otto — keep moving.",
            },
            {
              title: "Save hints for the last third",
              body: "A hint early on costs 60 seconds to tell you what a systematic sweep would find anyway. Use the first hint only when you have covered most of the scene and Otto still hasn't shown — then the shrinking patch does real work.",
            },
            {
              title: "Read the clue twice before starting",
              body: "The clock starts when the scene finishes painting in, so the seconds before you press start are free. Say the full combination to yourself once — species, scarf, hat, top, item — and you will stop chasing half-matches.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Otto FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["otto"]} />
      </div>
      </div>
    </>
  );
}
