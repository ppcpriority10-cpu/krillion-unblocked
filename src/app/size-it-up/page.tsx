import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
/* Round-2 audit F2: the ready screen renders as a static SSR
   shell (title = LCP element) and the game mounts invisibly behind
   it until its chunk loads. */
import { SizeItUpGameShell as SizeItUpGame } from "@/components/site/ReadyShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Size It Up — Resize the Silhouette | Scale Game";
const DESCRIPTION = "Play Size It Up free: resize a silhouette until it matches the reference's real size. Five rounds, no timer, unlimited runs — how good is your sense of scale?";

const GAME = getGame("size-it-up")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/size-it-up",
  ogImage: "/og/size-it-up.jpg",
});

const FAQS = [
  {
    q: "Is Size It Up free to play?",
    a: "Yes — completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser and your best score is stored on your own device.",
  },
  {
    q: "How is the score worked out?",
    a: "Each round is scored out of 100 by the FACTOR you are off by, not the absolute difference. Within 5% of the true size scores 100; twice as big or half the size scores 37; four times off either way scores 0. Being 2x too big and 1/2x too small score exactly the same.",
  },
  {
    q: "How many rounds are in a run?",
    a: "Five rounds per run. The first two rounds count once, the third counts double, and the last two count triple — so a perfect run is 1,000 points and the last two rounds are 60% of your total.",
  },
  {
    q: "Can I play Size It Up more than once a day?",
    a: "Yes — there is no daily limit and no timer. A new run of five rounds is one press away, and the game avoids repeating items you have just seen.",
  },
  {
    q: "What sizes does the game use?",
    a: "Every item carries a real, published size: animals and vehicles by length, buildings by height, planets by diameter — and countries by area. A blue whale is 25 metres, the Eiffel Tower is 330 metres, the Earth is 12,742 kilometres across, and Russia covers 17,098,246 km² — all checkable.",
  },
  {
    q: "Can I play Size It Up on my phone?",
    a: "Yes. Drag the target with your finger, slide along the ruler, or tap the zoom buttons. It works in any modern browser on phones, tablets, laptops and school computers.",
  },
];

export default function SizeItUpPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Size It Up",
          slug: "size-it-up",
          description:
            "A size-comparison game: resize a silhouette to match a reference's real size. Five rounds, factor-based scoring, unlimited runs, no timer.",
          genre: "Puzzle",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <SizeItUpGame />

      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="site-theme min-h-full">
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Size comparison game · Free · Unlimited
          </p>
          <h1 className="mt-3 ku-h1">
            Size It Up
          </h1>
          <P>
            How big is a blue whale next to a school bus? Is the Eiffel Tower
            three times a football pitch, or thirty? Could you fit Israel
            inside Eritrea five times over? Two silhouettes, one real
            size — resize the target until it looks right, then lock it in and
            see how far off you were.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">Why scale is so hard to judge</SectionTitle>
        <P>
          Size It Up is a game about the one sense nobody trains:{" "}
          <strong>your sense of scale.</strong> We are good at comparing things
          we can see together and terrible at comparing things we only know by
          name. A giraffe feels enormous until it stands next to a T. rex; the
          Moon feels huge until it sits beside the Earth. Every round puts two
          real things side by side and asks you to trust your eye.
        </P>
        <P>
          Every item in the game carries a real, published size — animals and
          vehicles by length, buildings by height, planets by diameter,
          countries by area — so every reveal teaches you something true. Five rounds, no timer, and
          the last two rounds count triple, which is where a run is won or
          lost. Below the game you will find the full rules, the scoring table,
          honest tips and answers to every question new players ask.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Size It Up</SectionTitle>
        <P>A full run takes about two minutes. Here is the whole flow, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start a run.</strong> Press the
            button on the game card. You get five rounds, each with a new pair
            of silhouettes — nothing repeats within a run.
          </li>
          <li>
            <strong className="text-ink">2. Read the reference.</strong> The
            white silhouette at the bottom left is labelled with its real size
            at the top of the stage — for example,
            &ldquo;blue whale, 25 m long&rdquo;. That is your anchor.
          </li>
          <li>
            <strong className="text-ink">3. Resize the target.</strong> Drag the
            pink silhouette&apos;s corner, slide along the ruler, or press
            the arrow keys. Make it the size you think it really is next to the
            reference.
          </li>
          <li>
            <strong className="text-ink">4. Zoom when the pair is far apart.</strong>{" "}
            When the target is much bigger or smaller than the reference, the
            zoom buttons scale both outlines together — zooming never changes
            your guess, it just helps you see.
          </li>
          <li>
            <strong className="text-ink">5. Lock it in.</strong> Press the
            button (or Enter). The true outline grows out of your guess, and
            the reveal shows your score and the real size in familiar terms.
          </li>
          <li>
            <strong className="text-ink">6. Collect your result.</strong> After
            five rounds the summary shows your total out of 1,000, a
            round-by-round log and your best run — then a new run is one press
            away.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: the factor, not the gap</SectionTitle>
        <P>
          Each round is scored out of 100 by the FACTOR your guess is off by —
          the ratio between your size and the true size, whichever way it
          falls. That keeps tiny things and huge things fair: missing a coin by
          a centimetre counts the same as missing a planet by thousands of
          kilometres, if the ratio is the same.
        </P>
        <CopyTable
          headers={["How far off", "What it means", "Points"]}
          rows={[
            ["Within 5%", "Spot on — you nailed it", "100"],
            ["15% off", "Nearly perfect", "90"],
            ["50% off", "In the ballpark", "63"],
            ["2× too big or half size", "Way off, but the right order", "37"],
            ["3× off either way", "Miles away", "10"],
            ["4× or more", "A different scale entirely", "0"],
          ]}
        />
        <P>
          Each round&apos;s score is multiplied by its position: rounds 1 and 2
          count once, round 3 counts double, and rounds 4 and 5 count triple —
          so a perfect run is 1,000 points and the last two rounds are 60% of
          your total. The later rounds also pair things further apart in size,
          which is where the zoom buttons earn their keep.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to size it up better</SectionTitle>
        <Tips
          items={[
            {
              title: "Start from the reference, not from thin air",
              body: "Don't guess the target's size in metres — ask how many references fit into it. Is the target two whales long? Half a whale? The reference is your ruler.",
            },
            {
              title: "Think in doublings",
              body: "The score is a ratio, so think in ratios: twice as big, half as big, four times. If you can place the target between 'twice' and 'four times', you're already scoring.",
            },
            {
              title: "Zoom out before you judge a big gap",
              body: "When the pair is far apart, zoom out until both outlines fit comfortably, then compare. A target clipped by the panel edge is a guess made blind.",
            },
            {
              title: "Anchor on sizes you know cold",
              body: "A door is about 2 metres, a bus about 11, a football pitch about 105. When the reference is unfamiliar, translate it into one of those first.",
            },
            {
              title: "Use the ruler for big jumps, the drag for fine tuning",
              body: "The ruler covers a huge range in one sweep; the drag handle is for the last careful nudge. Big jump first, then adjust.",
            },
            {
              title: "Take your time on rounds 4 and 5",
              body: "They count triple and they pair things further apart — a careful minute there is worth more than three fast rounds. There is no timer, so use it.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Size It Up FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        {/* related reading */}
        <div className="mt-12 rounded-3xl border border-border bg-card p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-ink">Keep reading</h2>
          <ul className="mt-3 space-y-2 text-sm font-semibold text-sea-700">
            <li>
              <Link className="hover:underline" href="/stories/how-to-play-krillion-unblocked">
                How to Play Krillion Unblocked: Rules, Scoring and Tiers →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/stories/when-does-krillion-unblocked-reset">
                When Does Krillion Unblocked Reset? Daily Reset Times Explained →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/stories/ten-tips-rarer-answers">
                10 Tips to Find Rarer Answers and Score Higher →
              </Link>
            </li>
          </ul>
        </div>

        <MoreGames exclude={["size-it-up"]} />
      </div>
      </div>
    </>
  );
}
