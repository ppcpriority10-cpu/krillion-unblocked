import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyColorLogoGame as ColorLogoGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Color Logo — Guess the Brand Colour Game";
const DESCRIPTION = "Play Color Logo free: a famous logo has one part coloured wrong — rebuild the brand's true colour with three sliders. 3 logos a round, scored out of 30.";

const GAME = getGame("color-logo")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/color-logo",
  ogImage: "/og/color-logo.jpg",
});

const FAQS = [
  {
    q: "Is Color Logo free to play?",
    a: "Yes — completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser, your best round and average are stored on your own device, and there is no limit on how many rounds you can play.",
  },
  {
    q: "How does the scoring work?",
    a: "Each logo is worth up to 10 points and a round is out of 30. Your colour is compared with the brand's true colour using CIEDE2000, the standard formula for how different two colours look to the human eye. A difference the eye can barely see scores about 9.9; a clearly different shade scores around 5; a completely different colour scores close to zero.",
  },
  {
    q: "Why does the wrong colour look so far off?",
    a: "By design. The wrong colour is always at least 60 degrees away from the true colour around the hue wheel, so it rules out a whole neighbourhood of colours — but it tells you nothing else. The rest is your memory of the brand.",
  },
  {
    q: "Can I play Color Logo on my phone?",
    a: "Yes. The game is built mobile-first: big sliders that are easy to drag with a thumb, a logo display that stays readable on a small screen, and no timer pressuring you. It works in any modern browser on phones, tablets, laptops and school computers.",
  },
  {
    q: "Are these the real company logos?",
    a: "No. Every logo in the game is a simplified original drawing made from basic shapes in code — nothing is a copied logo file. Brand names are used only so you can identify the company in a quiz. Color Logo is not affiliated with or endorsed by any brand owner, and any trademark owner can request removal via the contact page.",
  },
  {
    q: "How many logos are in the game?",
    a: "The library has 164 very famous logos — fast food, soft drinks, tech, cars, sport, shopping, banking, airlines and more — with 337 coloured parts between them. Each round deals 3 logos from a shuffled deck, so no logo repeats until you have seen them all — 55 rounds before anything comes back.",
  },
];

export default function ColorLogoPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Color Logo",
          slug: "color-logo",
          description:
            "A brand colour guessing game: one part of a famous logo is recoloured wrong, and you rebuild the true colour with hue, saturation and brightness sliders. Scored with CIEDE2000, 3 logos per round, out of 30.",
          genre: "Trivia / Puzzle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <ColorLogoGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Brand colour quiz · Free · Unlimited rounds
          </p>
          <h1 className="mt-3 ku-h1">
            Color Logo
          </h1>
          <P>
            You have seen these logos ten thousand times — on signs, on
            packaging, on your phone. But do you actually know what colour
            they are? Color Logo is the brand-colour memory game: one part
            of each logo has been recoloured wrong, and you rebuild the real
            colour from memory with three sliders — hue, saturation and
            brightness. Three logos a round, scored out of 30, no timer and
            no daily limit.
          </P>
        </header>

        {/* trademark disclaimer — visible on the page */}
        <div className="mt-10 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-serif text-lg font-bold text-foreground">
            Trademark note
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The logos in this game are simplified original drawings inspired by
            well-known brands, shown only so you can identify the company in a
            quiz. Color Logo is not affiliated with, sponsored by, or endorsed
            by any brand owner, and no logo file, artwork or design has been
            copied from any brand. If you own a trademark shown here and would
            like it removed, please{" "}
            <Link href="/contact" className="font-bold text-sea-700 hover:underline">
              contact us
            </Link>{" "}
            and we will take it down promptly.
          </p>
        </div>

        {/* about the game */}
        <SectionTitle id="about">Your memory is better than you think — usually</SectionTitle>
        <P>
          Brand colours are some of the most-seen colours in the world. You
          recognise the golden arches or the red bottle from across a street,
          yet when you have to rebuild that colour from nothing — no swatch, no
          reference, just three sliders — most people land a shade or two off.
          The game works because brand colours are familiar but rarely
          memorised precisely: everyone knows the red, almost nobody knows
          the exact red. Color Logo turns that gap between recognition and
          recall into a game.
        </P>
        <P>
          There is no timer and no daily limit. Play one round on a coffee
          break or twenty in a row; your best round and your average are kept
          on your device so you can watch the average climb as the true shades
          sink in. The library holds 164 famous logos, and each round deals
          three from a shuffled deck — no logo repeats until you have seen
          them all.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Color Logo</SectionTitle>
        <P>A round takes about two minutes. Here is the whole flow, step by step — and the one rule that makes it fair:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start a round.</strong> Press the
            button on the game card. You get 3 logos dealt from the library
            of 164 famous brands — no logo repeats until you have seen them
            all.
          </li>
          <li>
            <strong className="text-ink">2. Find the wrong part.</strong> Each
            logo has ONE part recoloured wrong, marked with a dashed outline so
            you know exactly which part to fix. The rest of the logo shows its
            true colours.
          </li>
          <li>
            <strong className="text-ink">3. Rebuild the true colour.</strong>{" "}
            Use the three sliders — hue, saturation and brightness. They start
            on the wrong colour, so every slider needs moving. Drag them, or
            click one and use the arrow keys for fine control: hue moves you
            around the colour wheel, saturation controls how rich or
            washed-out the colour is, and brightness controls how light or
            dark it is.
          </li>
          <li>
            <strong className="text-ink">4. Check your colour.</strong> The
            reveal shows your colour beside the real one, zoomed in on the part
            you were fixing, with your score out of 10 and the exact colour
            difference.
          </li>
          <li>
            <strong className="text-ink">5. Repeat for logos two and three.</strong>{" "}
            Your round total builds toward 30. There is no way to go back and
            change a colour once it is checked.
          </li>
          <li>
            <strong className="text-ink">6. Collect your result.</strong> The
            round summary shows your total out of 30, your best round, your
            average across all rounds played, and a colour-by-colour breakdown.
            Then play another round whenever you like.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: how close is close?</SectionTitle>
        <P>
          Your colour is compared with the brand&apos;s true colour using
          CIEDE2000 — the standard formula colour scientists use to measure how
          different two colours look to a human eye. It does not just compare
          red, green and blue numbers; it works in a colour space shaped like
          human vision, and it weights lightness, richness and hue the way
          your eyes do. That matters, because a gap of the same size in raw
          RGB can be invisible in the green region and glaring in the blue
          one. The result is a single number, ΔE00 (delta-E): 0 means
          identical, around 1 means a trained eye can barely see a difference,
          and around 2.3 is where most people first notice one.
        </P>
        <P>
          Points fall smoothly as the difference grows: score = 10 ×
          exp(−(ΔE00 ÷ 30)<sup>1.4</sup>). In plain terms:
        </P>
        <CopyTable
          headers={["Colour difference (ΔE00)", "What it looks like", "Points"]}
          rows={[
            ["0 — a perfect match", "Identical", "10.0"],
            ["~1 — barely visible", "Only an expert would spot it", "≈ 9.9"],
            ["~2.3 — just noticeable", "Most people can just tell", "≈ 9.7"],
            ["~5 — a small difference", "Clearly off if you look", "≈ 9.1"],
            ["~10 — a different shade", "Same family, wrong shade", "≈ 8.1"],
            ["~20 — noticeably different", "Wrong neighbourhood of the wheel", "≈ 5.7"],
            ["~40 — a different colour", "Nobody would call it a match", "≈ 2.2"],
            ["~100 — nothing alike", "Opposite ends of the spectrum", "≈ 0.1"],
          ]}
        />
        <P>
          The curve is generous near the top and harsh at the bottom: getting
          the hue right and the shade nearly right already scores well, but a
          colour from the wrong side of the wheel cannot be rescued by luck.
          Three logos at 10 points each make a round out of 30 — a total above
          27 is an expert round.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Seven tips to score higher</SectionTitle>
        <Tips
          items={[
            {
              title: "Fix the hue first, then the shade",
              body: "Hue is the biggest lever: a red that should be orange loses more points than a red that is slightly too dark. Get the colour family right first, then tune saturation and brightness. Most of your points live in the hue channel, and a wrong hue with perfect saturation still scores badly.",
            },
            {
              title: "Use the untouched parts as your swatch",
              body: "The changed part is the tell, but the parts that are still right are the reference. Compare your slider colour against the neighbouring true colours in the same logo: if your red looks wrong next to the untouched yellow, the hue is off; if it looks right in family but flat, the saturation is off.",
            },
            {
              title: "Picture the logo on its packaging, not on a screen",
              body: "Brand colours live in your memory attached to real things — a bottle on a shelf, a sign at night, an app icon. Recalling the object usually recalls the shade better than thinking in abstract colour names. Learn the hue landmarks too: red sits at 0, yellow at 60, green at 120, cyan at 180, blue at 240 and magenta at 300.",
            },
            {
              title: "Brand reds are rarely pure red",
              body: "Most famous reds lean somewhere: Coca-Cola's leans warm, Pepsi's leans cool, Netflix's sits in between. If your red looks 'correct' but generic, nudge the hue a few degrees either way.",
            },
            {
              title: "Use the arrow keys for the last few points",
              body: "Dragging is fast but coarse. Click a slider, then tap the arrow keys — one degree of hue at a time — to squeeze the last half-point out of a logo you nearly have.",
            },
            {
              title: "Watch the saturation on blues and greens",
              body: "People usually oversaturate blues (Facebook, Twitter) and undersaturate greens (Starbucks, Android). If a blue looks electric or a green looks muddy, the saturation slider is the culprit.",
            },
            {
              title: "Learn from the reveal, not just the score",
              body: "The zoomed side-by-side shows exactly which way you missed — too warm, too dark, too washed out. That direction is the lesson; the same mistake on the next logo is the one you can now avoid.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Color Logo FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["color-logo"]} />
      </div>
      </div>
    </>
  );
}
