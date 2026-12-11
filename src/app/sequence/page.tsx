import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazySequenceGame as SequenceGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Sequence — Memory Pattern Game";
const DESCRIPTION = "Play Sequence free: watch flashing colour pads, repeat the pattern, and grow it one step at a time. Unlimited play with personal bests saved locally.";

const GAME = getGame("sequence")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/sequence" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/sequence`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Sequence — free daily browser game",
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
    q: "How does Sequence work?",
    a: "Four pads flash a pattern, one step at a time. Repeat it back in the exact order and the pattern grows by one random step. Every successful round makes the sequence longer and the playback slightly faster. One wrong press ends the run, and your score is the longest sequence you fully repeated.",
  },
  {
    q: "What is a good score?",
    a: "Your score is the longest sequence you fully repeated. Most first runs end around 6–8; double digits means you chunk the pattern rather than watching individual flashes. The all-time personal best is stored in your browser, separately for Normal and Fast speeds.",
  },
  {
    q: "Does the pattern get faster?",
    a: "Yes. Playback speed steps up as the sequence grows, which is where most runs actually die — not on memory, but on the panic of a pattern that will not slow down. Fast mode starts quicker still, at about 60% of Normal's step time, and keeps its own best score.",
  },
  {
    q: "Is there a daily limit?",
    a: "No. Sequence is the site's unlimited game: play as many runs as you like, whenever you like. There is no midnight reset and no shared daily sequence — every run is fresh, and your best is remembered on your device.",
  },
  {
    q: "Can I play with sound off?",
    a: "Yes, sound can be toggled from the start screen. Each pad plays its own tone, and many players find the melody helps memory more than the colours do. The four tones form a C major chord, so a long pattern sounds like a short tune. Try both.",
  },
  {
    q: "Why do the pads show numbers?",
    a: "The pads are numbered 1–4 so you can also memorise patterns as digit strings ('3-1-1-4') instead of colours. Verbal memory holds sequences better than visual memory does, so whispering the numbers while you watch is the single most effective trick on this page.",
  },
];

export default function SequencePage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Sequence",
          slug: "sequence",
          description:
            "An unlimited memory game in the spirit of the 1978 Simon toy: watch a growing pattern of four flashing pads, echo it back, and climb as it speeds up. Normal and Fast speeds with separate bests, numbered pads for digit-string memory.",
          genre: "Brain / Memory",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <SequenceGame />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-block rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Memory game · Unlimited play
          </p>
          <h1 className="mt-3 ku-h1">
            Sequence
          </h1>
          <P>
            Sequence is an unlimited memory game in the spirit of the 1978
            Simon electronic toy: four coloured pads, each with its own tone,
            flash a pattern that grows by one step every round — and the
            playback gets faster the deeper you go. Watch it, echo it back in
            exact order, and one wrong press ends the run. No daily limit, no
            account; your best is kept on your device.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">No midnight reset — just practice</SectionTitle>
        <P>
          Unlike the site&apos;s dailies there is no midnight reset here: Sequence is
          unlimited practice, the perfect two-minute cool-down after the Krillion dive.
          Watch the flashes, echo them back in order, and survive as long as your working
          memory holds. Your longest run is remembered in your browser, and the share box
          keeps the bragging rights spoiler-free. If you want the other half of the
          memory pair, <a href="/colour-memory">Colour Memory</a> tests the same skill
          with colours you have to rebuild from nothing.
        </P>
        <P>
          The game is honest about what it measures. Working memory — holding a short
          ordered list in your head while you use it — is the same skill psychologists
          test with the Corsi block-tapping task, where a sequence of locations is shown
          and must be reproduced in order. Sequence is the playful version of that test:
          four pads instead of scattered blocks, tones instead of taps, and a pattern
          that keeps growing until it beats you. It always beats you in the end; the
          only question is how long it takes.
        </P>
        <CopyTable
          headers={["The facts", "Sequence here"]}
          rows={[
            ["Pads", "4 — blue, green, pink, gold, each with its own tone"],
            ["Pattern", "Grows by one step every round; the full pattern replays each round"],
            ["Speed", "Playback quickens as the pattern grows; Fast mode runs at about 60% of Normal's step time"],
            ["Score", "Longest sequence fully repeated; bests kept separately per speed"],
            ["Mistake", "One wrong press ends the run"],
            ["Limit", "None — unlimited runs, no daily lock"],
          ]}
        />

        <SectionTitle id="how-to-play">How to play</SectionTitle>
        <ol className="mt-4 max-w-3xl list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-steel">
          <li>
            <strong className="text-foreground">Choose a speed.</strong> Normal is the
            classic climb; Fast starts quicker and keeps its own best score. Pick before you start.
          </li>
          <li>
            <strong className="text-foreground">Press start.</strong> One pad flashes — that
            is level one. Tap it back.
          </li>
          <li>
            <strong className="text-foreground">Watch each new step.</strong> The full
            pattern replays from the beginning every round, now one step longer.
          </li>
          <li>
            <strong className="text-foreground">Repeat in exact order.</strong> Partially
            correct does not exist: the run continues only on a perfect echo.
          </li>
          <li>
            <strong className="text-foreground">Feel the speed.</strong> Every few levels the
            flashes get quicker. Breathe; the rhythm helps more than haste.
          </li>
          <li>
            <strong className="text-foreground">Bank your best.</strong> When the pattern
            breaks, your longest completed sequence is scored and compared to your personal
            best for that speed.
          </li>
        </ol>

        <SectionTitle id="scoring">Score ladder</SectionTitle>
        <CopyTable
          headers={["Longest sequence", "What it says about you"]}
          rows={[
            ["1–4", "Warming up — everyone starts here."],
            ["5–7", "Average working memory. Respectable."],
            ["8–11", "You are chunking, not counting. Well done."],
            ["12–15", "Serious focus. Few casual players get here."],
            ["16+", "You have a system, not just a memory."],
          ]}
        />
        <P>
          The classic technique is chunking: convert colours into a story (&ldquo;teal walked
          the dog, rose rang the bell&rdquo;) or a number string, and remember the story
          instead of the flashes. The numbered pads exist exactly for this — a pattern
          like 2-4-1-3 is easier to hold than four coloured flashes, because your voice
          becomes a second memory track.
        </P>

        {/* the tones */}
        <SectionTitle id="tones">The tones are the cheat code</SectionTitle>
        <P>
          Every pad plays its own note, and the four notes form a C major chord — so any
          pattern, however long, comes out as a short tune. That is not decoration: a
          melody survives in memory far longer than a list of colours, because it gives
          your brain a second way to hold the same information. Players who hum the
          pattern back as it plays routinely reach double digits before players who
          only watch. If you turn the sound off, you are playing on hard mode without
          knowing it — try a run with the tones on, and a run with them off, and compare
          your bests.
        </P>
        <P>
          Fast mode is a different game wearing the same clothes. At about 60% of
          Normal&apos;s step time, the flashes come too quickly to narrate, so the
          digit-string trick stops working and you have to trust the melody and your
          hands instead. That is why the two speeds keep separate bests: a 12 on
          Normal and a 12 on Fast are not the same achievement.
        </P>

        <SectionTitle id="tips">Five ways to stretch your memory</SectionTitle>
        <Tips
          items={[
            {
              title: "Encode as digits, not colours",
              body: "Verbal memory beats visual memory for sequences. Whisper the pattern as numbers ('2-4-1…') while watching; your voice becomes the backup track.",
            },
            {
              title: "Group in threes",
              body: "Chunk the pattern into triples and give each triple a rhythm. Memory research has favoured groups of three since phone numbers were invented.",
            },
            {
              title: "Hum the melody back",
              body: "The four tones form a C major chord, so the pattern is a tune. Hum it as it plays and the melody carries the order for you — far stickier than a list of colours.",
            },
            {
              title: "Tap back at the same tempo",
              body: "Rushing is the single most common cause of an error at a length you actually knew. Repeat the pattern at the pace it was played, one steady press at a time.",
            },
            {
              title: "Keep your hands loose",
              body: "Tense players tap early and mis-order. Wait for the flash to finish, breathe out, then press. Calm hands make long runs.",
            },
          ]}
        />

        <SectionTitle id="faq">Sequence FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["sequence"]} />
      </div>
    </>
  );
}
