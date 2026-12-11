import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component).
   Switched 2026-12-10 (Wave 4) to ColourMemoryDailyGame from
   ReadyShell: same game, but the SSR ready shell paints first and
   the game swaps in once its boot resolves. */
import { ColourMemoryDailyGame } from "@/components/site/ReadyShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Colour Memory — Daily Colour Matching Game";
const DESCRIPTION = "Play Colour Memory free: memorise a colour for 3 seconds, then recreate it with RGB sliders. Five daily rounds, scored by match accuracy.";

const GAME = getGame("colour-memory")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/colour-memory" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/colour-memory`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Colour Memory — free daily browser game",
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
    q: "How does Colour Memory work?",
    a: "Each round shows you a single flat colour for a few seconds, then hides it. You recreate the colour using three sliders — red, green and blue, 0 to 255 each — and score by how close your match is to the target. Five rounds make the daily game.",
  },
  {
    q: "How is the match scored?",
    a: "The game measures the straight-line distance between your colour and the target across the full RGB cube and converts it to a percentage: an exact match is 100%, and the worst possible miss is 0%. Five rounds at 100 points each make a perfect day of 500.",
  },
  {
    q: "What do the three difficulties change?",
    a: "How long you get to look, and how tricky the colours are. Easy shows vivid, far-apart colours for 5 seconds; Normal shows everyday colours for 3 seconds; Hard shows muted, close-together colours for 2 seconds. Each difficulty keeps its own daily colours and its own best score.",
  },
  {
    q: "Are the colours the same for everyone?",
    a: "Yes, on the daily game. The five targets are generated from the date and the difficulty, so every player matches the same five colours on the same day, and the palette leans towards everyday hues rather than near-black technicalities. Practice mode deals fresh random colours instead.",
  },
  {
    q: "Can I keep adjusting after locking in?",
    a: "No. Locking in submits your match for the round, exactly like every daily game on the site. Decide like it counts, because it does — and a round at 95% or better earns the True Eye badge, which is the game's way of saying that round was essentially perfect.",
  },
  {
    q: "Does screen brightness affect my score?",
    a: "It can, because screens vary in brightness and colour temperature, and things like Night Shift change what you see. Everyone plays under the same handicap, though, and consistent lighting between the memorise and match phases matters more than perfectly calibrated hardware.",
  },
];

export default function ColourMemoryPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Colour Memory",
          slug: "colour-memory",
          description:
            "A daily colour-perception game: memorise a colour for a few seconds, recreate it with RGB sliders, score by match accuracy. Five rounds a day in three difficulties — Easy 5 seconds, Normal 3, Hard 2 — plus unlimited practice.",
          genre: "Brain / Memory",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <ColourMemoryDailyGame />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-block rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily brain game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Colour Memory
          </h1>
          <P>
            Colour Memory is a daily colour-matching game: one colour fills
            the screen for a few seconds, then vanishes, and three RGB
            sliders — red, green, blue — are all you have to rebuild it.
            Five rounds a day, scored by how close your match lands, with
            three difficulties that change how long you get to look. Free, no
            login, no download.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        {/* about the test — moved under the board */}
        <SectionTitle id="about">Honest about your eyes</SectionTitle>
        <P>
          Colour memory is one of those skills everyone believes they have and
          almost nobody has calibrated. The reason is simple and a little
          humbling: memory keeps a colour&apos;s <strong>name and a rough
          impression</strong>, then quietly fills in the rest from what that
          kind of colour usually looks like. Greens come back greener than
          they were, dull colours come back brighter, and the first 62% you
          land feels like a personal insult — yet the daily result screen is
          honest about it in a way no filter ever is. If you want a second memory
          test after this one, <a href="/sequence">Sequence</a> trains the
          same skill with flashing pads instead of colours.
        </P>
        <P>
          Three difficulties keep the test honest at every level. Easy gives
          you five seconds with vivid colours spread far apart on the wheel;
          Normal gives you three seconds with everyday colours; Hard gives
          you two seconds with muted colours crowded close together. Each
          difficulty has its own daily set and its own best score, so a
          two-second round never competes with a five-second one — and when
          the daily is done, Practice mode deals fresh colours one at a time
          for as long as you want to train.
        </P>
        <CopyTable
          headers={["The facts", "Colour Memory here"]}
          rows={[
            ["Daily rounds", "5 — the same five colours for every player"],
            ["Look time", "Easy 5 seconds · Normal 3 seconds · Hard 2 seconds"],
            ["Sliders", "Red, green, blue — 0 to 255 each, starting at mid-grey"],
            ["Scoring", "0–100% per round by RGB distance; 500 is a perfect day"],
            ["Practice", "Unlimited single colours, any difficulty, best round tracked"],
            ["Badge", "A round at 95% or better earns the True Eye badge"],
          ]}
        />

        <SectionTitle id="how-to-play">How to play</SectionTitle>
        <ol className="mt-4 max-w-3xl list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-steel">
          <li>
            <strong className="text-foreground">Pick a difficulty.</strong> Easy, Normal
            or Hard — the look time and the colours change, and each keeps its own daily set.
          </li>
          <li>
            <strong className="text-foreground">Watch the swatch.</strong> The target colour
            fills the board with a draining timer bar — 5, 3 or 2 seconds, depending on difficulty.
          </li>
          <li>
            <strong className="text-foreground">It disappears.</strong> No preview, no
            ghost — just you and your memory of it.
          </li>
          <li>
            <strong className="text-foreground">Match with the sliders.</strong> Red, green
            and blue, 0–255 each. The preview box updates live as you slide.
          </li>
          <li>
            <strong className="text-foreground">Lock it in.</strong> Your match is submitted
            for the round and scored immediately — no second chances on that colour.
          </li>
          <li>
            <strong className="text-foreground">Compare and continue.</strong> The result
            shows target and your colour side by side, with the score. Five rounds later: total score, best
            round, share box.
          </li>
        </ol>

        <SectionTitle id="scoring">How close is &ldquo;close&rdquo;?</SectionTitle>
        <CopyTable
          headers={["Round score", "What it means"]}
          rows={[
            ["95–100%", "Essentially indistinguishable. Serious colour vision."],
            ["85–94%", "Excellent — the kind of match people doubt is from memory."],
            ["70–84%", "Strong. The hue is right; a channel drifted."],
            ["50–69%", "The right family, wrong address."],
            ["Under 50%", "You remembered a feeling, not a colour."],
          ]}
        />
        <P>
          Technically: the game computes the straight-line distance between
          the two RGB triples and scales it across the cube&apos;s maximum — a
          plain geometric measure, not a perceptual formula, which is exactly
          why it is fair: it asks how far apart the two colours are, not how
          a human eye would judge them. In practice: trust your first
          impression of the hue, then fine-tune lightness — most lost points
          live in brightness, not colour family.
        </P>

        {/* why sliders */}
        <SectionTitle id="why-sliders">Why sliders, not a colour picker?</SectionTitle>
        <P>
          A picker would let your eye do the work: you would slide a cursor
          around until the swatch looked right, comparing live. Sliders force
          you to decompose the colour into its channels — how much red, how
          much green, how much blue — which is the actual skill the game
          trains. That is also why the sliders start at mid-grey every round:
          the starting point gives nothing away, so each colour has to be
          built from what you remember, not nudged from a hint. Other colour
          games score with a perceptual formula that weights what the eye
          notices; this one scores the raw distance, and tells you so.
        </P>

        <SectionTitle id="tips">Five ways to sharpen your eye</SectionTitle>
        <Tips
          items={[
            {
              title: "Name the colour in words",
              body: "During the look time, describe it silently: 'muted teal, darker than sea glass'. Verbal anchors survive memory better than raw impressions.",
            },
            {
              title: "Set the obvious channel first",
              body: "If the colour is clearly dark, drop brightness immediately; if it is clearly warm, push red before touching blue. Two confident guesses beat six timid ones.",
            },
            {
              title: "Hue first, lightness second, saturation last",
              body: "Get the family right before you chase the shade. Most players who score under 50% did not miss the hue — they missed how light or dark it was, and then kept moving the wrong slider to fix it.",
            },
            {
              title: "Use the live preview as a mirror, not a judge",
              body: "Compare the preview against your memory, not against itself. If you catch yourself admiring the preview, you have stopped remembering and started designing.",
            },
            {
              title: "Train on Hard, score on Normal",
              body: "Two seconds with muted colours is brutal, but it is the best training on the page: it forces the verbal anchor and the channel-first habit. When you go back to Normal's three seconds, the same colours feel generous.",
            },
          ]}
        />

        <SectionTitle id="faq">Colour Memory FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-border bg-card p-6">
          <h2 className="font-serif text-xl font-bold tracking-tight text-foreground">Keep reading</h2>
          <ul className="mt-3 space-y-2 text-sm font-semibold text-steel">
            <li>
              <Link className="hover:underline" href="/sequence">
                Next brain game: Sequence →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/how-to-play#colour-memory">
                Colour Memory in the combined rules guide →
              </Link>
            </li>
          </ul>
        </div>

        <MoreGames exclude={["colour-memory"]} />
      </div>
    </>
  );
}
