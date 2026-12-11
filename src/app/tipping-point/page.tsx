import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyTippingPointGame as TippingPointGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Tipping Point — Balance Game | Find the Centre of Mass";
const DESCRIPTION = "Play Tipping Point free: slide everyday objects over a fulcrum and find their true balance point. 5 rounds, 1,000 points on the line.";

const GAME = getGame("tipping-point")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/tipping-point",
  ogImage: "/og/tipping-point.jpg",
});

const FAQS = [
  {
    q: "Is Tipping Point free to play?",
    a: "Yes — free, with no account, no download and no paywall. The game runs entirely in your browser on any phone, tablet or computer, and your best score out of 1,000 is stored on your own device, ready for the next run.",
  },
  {
    q: "How do I know where an object balances?",
    a: "You don't get told — you judge it by feel. Look at the object: the heavy end (a steel hammer head, a thick bottle base, a guitar body) pulls the balance point toward itself, while a long light handle pulls it the other way. After each round the ghost reveal shows the true balance point, so you learn fast.",
  },
  {
    q: "What does the narrowing fulcrum top mean?",
    a: "It is the verdict. The flat top starts 40% of the object's length wide and narrows to a 4% point. While the true balance point is over the top, the object stands; the moment the top's edge passes under it, the object tips. A late tip means you were close; an instant tip means you were far off.",
  },
  {
    q: "How is a round scored?",
    a: "Each pivot scores out of 100 by its miss from the balance point, as a share of the object's length: within 2% is 100, 5% off is 76, 10% off is 41 and 20% off is 0. That score is multiplied by the round's weight — ×1, ×1, ×2, ×3, ×3 — so a perfect run is 1,000 points.",
  },
  {
    q: "Why do later rounds count more?",
    a: "Later rounds deal objects whose weight sits further from the middle of their outline — a heavy head on a light handle, for example — which are harder to judge. The ×2 and ×3 weights reward getting those tricky ones right, and they make up 60% of a run's total, so a run is never decided early.",
  },
  {
    q: "Do the objects repeat?",
    a: "No — the game deals from a shuffled deck of all 60 objects, so no object repeats until you have seen every one of them, and then the deck is reshuffled. Each object can also face either way, so you can never just memorise a side. The catalogue runs from a claw hammer to a violin.",
  },
];

export default function TippingPointPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Tipping Point",
          slug: "tipping-point",
          description:
            "A balance game where you slide everyday objects over a fulcrum to find their true centre of mass. Five rounds, weighted scoring out of 1,000, no timer and unlimited runs. 60 real objects with real lengths and hand-set balance points.",
          genre: "Physics / Puzzle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <TippingPointGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Balance game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Tipping Point
          </h1>
          <P>
            Tipping Point is a balance game built on one question: where does
            an everyday object actually balance? Slide a hammer, a guitar or
            a wine bottle over the fulcrum, test it, and watch the flat top
            narrow to a point beneath it. Five rounds, 1,000 points on the
            line, and the balance point is almost never the middle.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">What makes balancing addictive</SectionTitle>
        <P>
          Tipping Point is a balance game built on a question your hands answer
          better than your head: <strong>where does this thing actually
          balance?</strong> A hammer looks like it should balance near the
          middle — until you remember the steel head — and a wine bottle looks
          middle-heavy until you remember the thick glass base. Every object
          is a small argument between weight and length, and your job is to
          settle it. If you like judgement games more than reflex games,{" "}
          <a href="/krillion-unblocked">Krillion Unblocked</a> — the site&apos;s
          main daily trivia game — rewards the same kind of careful thinking
          with rare answers instead of balance points.
        </P>
        <P>
          The verdict is the drama: the fulcrum&apos;s flat top starts 40% of
          the object&apos;s length wide and narrows, slowly, to a 4% point,
          and while the true balance point is over the top the object stands —
          the moment the edge passes under it, the object tips and falls.
          A late tip means you were millimetres out, and an instant tip means
          you trusted the wrong end. After every round, a ghost copy of the
          object shows you the true balance point, so every run makes the next
          one easier — and below the game you will find the facts, the full
          rules, the scoring tables, honest tips and the questions new players
          ask most.
        </P>
        <CopyTable
          headers={["The facts", "Tipping Point here"]}
          rows={[
            ["Rounds", "5 per run — unlimited runs, no timer"],
            ["Objects", "60 real objects, each with its real length and a hand-set balance point"],
            ["Fulcrum", "Flat top narrows from 40% of the object's length to a 4% point"],
            ["Scoring", "Each pivot out of 100 by miss as a share of the object's length"],
            ["Weights", "Rounds weighted ×1, ×1, ×2, ×3, ×3 — perfect run 1,000 points"],
            ["Cost", "Free, no account, no download"],
          ]}
        />

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Tipping Point</SectionTitle>
        <P>A full run takes about two minutes. Here is a run, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start a run.</strong> Press the
            button on the game card. You get five everyday objects, dealt fresh
            from a shuffled deck — no object repeats until you have seen all 60.
          </li>
          <li>
            <strong className="text-ink">2. Study the object.</strong> Look at
            where the weight is: the heavy end pulls the balance point toward
            itself. A long light handle pulls it back. The object can face
            either way, so check which end is which.
          </li>
          <li>
            <strong className="text-ink">3. Slide it into place.</strong> Drag
            the object left or right, use the slider underneath, or nudge it
            with the arrow keys (hold Shift for bigger steps). The dashed line
            shows exactly where the fulcrum sits under the object.
          </li>
          <li>
            <strong className="text-ink">4. Test the balance.</strong> Press
            Test Balance (or Enter). The top narrows to a point: hold your
            nerve and watch whether it tips — and when.
          </li>
          <li>
            <strong className="text-ink">5. Learn from the ghost.</strong> After
            each round, a ghost copy shows the true balance point and measures
            the gap to your pivot, in percent and in centimetres — plus one
            line explaining why the object balances there.
          </li>
          <li>
            <strong className="text-ink">6. Finish all five rounds.</strong> The
            results screen shows your total out of 1,000, your best score and
            a round-by-round breakdown. Play again for a fresh set of objects.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: how close is close enough</SectionTitle>
        <P>
          Each pivot is scored out of 100 by how far it is from the true
          balance point <strong>as a share of the object&apos;s length</strong> —
          so a 2 cm miss on a 19 cm toothbrush counts far more than a 2 cm miss
          on a 2.1 m fishing rod. The score follows a smooth curve:
        </P>
        <CopyTable
          headers={["How far off", "What happens", "Points"]}
          rows={[
            ["Within 2% of the length", "Balanced — it holds on the point", "100"],
            ["3% off", "Tips at the very last moment", "92"],
            ["5% off", "Tips late", "76"],
            ["10% off", "Tips about halfway through", "41"],
            ["15% off", "Tips early", "15"],
            ["20% off or more", "Tips almost at once", "0"],
          ]}
        />
        <P>
          Each round&apos;s score is multiplied by the round&apos;s weight, so
          later rounds — which deal the trickiest, most lopsided objects —
          count for more:
        </P>
        <CopyTable
          headers={["Round", "Weight", "Max points"]}
          rows={[
            ["Round 1", "×1", "100"],
            ["Round 2", "×1", "100"],
            ["Round 3", "×2", "200"],
            ["Round 4", "×3", "300"],
            ["Round 5", "×3", "300"],
            ["Perfect run", "—", "1,000"],
          ]}
        />
        <P>
          The last two rounds are 60% of the total, so a run is never decided
          early. A shaky start can still become a personal best if you read the
          heavy objects right.
        </P>

        {/* physics */}
        <SectionTitle id="physics">Centre of mass in one line</SectionTitle>
        <P>
          The balance point is a weighted average. Take a 2 kg weight at 0 cm
          and a 1 kg weight at 30 cm: the balance point sits at 10 cm, not 15,
          because the heavier weight pulls it twice as hard toward itself.
          That is the whole game in one sum — the heavy end always wins the
          argument, and the only question is by how much. Archimedes worked
          this out in On the Equilibrium of Planes around 250 BC, finding the
          centre of gravity of triangles and other figures; the plumb-line
          rule he left behind still decides every round here: if the line
          straight down from the balance point falls inside the fulcrum, the
          object stands; the moment it falls outside, it tips.
        </P>
        <P>
          Other balance games in this family — Hunch Daily&apos;s Balance It, for
          example — use flat silhouettes of even thickness, so the balance
          point is the centre of the outline&apos;s area. This game uses real
          objects with real lengths and real materials: a steel hammer head
          against a wooden handle, a thick glass bottle base against a thin
          neck. The outline can lie to you; the materials cannot. Every object
          also carries a one-line explanation after the reveal, so each round
          teaches a rule — steel beats wood, glass bases are heavy, hollow
          bodies are light — and those rules transfer to every object you
          have not seen yet.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to find the balance point</SectionTitle>
        <Tips
          items={[
            {
              title: "Find the heavy end first",
              body: "Before you touch anything, name the heaviest part: the steel head, the thick base, the solid body. The balance point is always pulled toward it — the only question is how far.",
            },
            {
              title: "Length is leverage",
              body: "A long light handle still counts. A guitar's neck is light wood, but there is a lot of it — it drags the balance point well away from the body. Short heavy ends dominate; long light ends negotiate.",
            },
            {
              title: "Start at the heavy third, not the middle",
              body: "For tools and sports gear, the middle is the worst first guess. Start about a third of the way from the heavy end and adjust from there — most hand-set balance points in the game sit between 26% and 45% from the heavy end.",
            },
            {
              title: "Read the tip timing",
              body: "A tip in the first half-second means you were 15% or more out — move a long way. A tip in the last half-second means you were within a few percent — nudge it a touch the same direction next time.",
            },
            {
              title: "Uniform objects are free points",
              body: "A ruler, a rolling pin, a spirit level and a candle are symmetrical: they balance dead centre. When one appears, put the pivot at 50% and bank the easy 100 — then spend your attention on the lopsided rounds that carry the ×3 weight.",
            },
            {
              title: "Learn the ghost, not the object",
              body: "Each reveal teaches a rule, not just an answer: steel beats wood, glass bases are heavy, hollow bodies are light. Those rules transfer to every object you haven't seen yet — which is how scores climb run after run.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Tipping Point FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["tipping-point"]} />
      </div>
      </div>
    </>
  );
}
