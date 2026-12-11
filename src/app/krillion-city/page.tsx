import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyKrillionCityGame as KrillionCityGame } from "@/components/site/GameShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Krillion City — Play the Daily Climb Game";
const DESCRIPTION = "Play Krillion City free: 7 daily prompts, 25 seconds each, rarest answer wins. Climb the skyline from street level to the edge of space.";

const GAME = getGame("krillion-city")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/krillion-city" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/krillion-city`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Krillion City — free daily browser game",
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
    q: "Is Krillion City free to play?",
    a: "Yes — free from the first prompt to the last, with no account to create, nothing to download and no paywall waiting further up the climb. Everything runs in your browser, and your results stay on your own device.",
  },
  {
    q: "When does the daily game reset?",
    a: "When your device's clock passes midnight, local time. The result screen counts down to the next climb, and a streak is simply a run of consecutive calendar days on that clock.",
  },
  {
    q: "How is Krillion City different from Krillion Unblocked?",
    a: "Same rules, its own seven daily prompts, opposite direction. In Krillion Unblocked the rarest answer dives you deeper into the ocean; in Krillion City the rarest answer flies you higher up the skyline — from street level, past the rooftops, above the clouds and into the night sky.",
  },
  {
    q: "Why did my answer score zero?",
    a: "That is a 'No Catch': the answer you gave was not on the board for that prompt. Hundreds of answers sit on each board, but no board can hold every valid word — and small plural or spelling slips are forgiven automatically, so a zero means the board genuinely did not have it.",
  },
  {
    q: "Can I play Krillion City on my phone?",
    a: "Yes. The game is built mobile-first: big touch targets, a comfortable keyboard layout and a timer that is easy to read at a glance. It works in any modern browser on phones, tablets, laptops and school computers.",
  },
  {
    q: "Can I play yesterday's Krillion City?",
    a: "Yes — Yesterday mode deals yesterday's seven prompts again with the same scoring, purely as practice. It leaves today's climb, your streak and your daily record untouched, and you can replay it as often as you like. Look for the 'Play yesterday's climb' link under the game.",
  },
];

export default function KrillionCityPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Krillion City",
          slug: "krillion-city",
          description:
            "A daily answer game where uncommon answers score highest. Seven prompts, 25 seconds each, six scoring tiers and a 7,000-metre climb up the skyline.",
          genre: "Word / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <KrillionCityGame />

      {/* (26) Yesterday mode — replay yesterday's climb, practice only */}
      <YesterdayGameLink
        href="/krillion-city/yesterday"
        label="Missed yesterday? Play yesterday's climb →"
      />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily answer game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Krillion City
          </h1>
          <P>
            Krillion City is a free daily answer game where the rarest answer wins — and
            every point lifts you ten metres up the skyline. Seven open prompts a day, 25
            seconds each, one attempt: a perfect 700-point climb reaches 7,000 metres,
            above the clouds and into the night sky.
          </P>
          <P>
            It is the Krillion family&apos;s climbing game: the same rare-answer rules as{" "}
            <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
              Krillion Unblocked
            </Link>
            , its own seven prompts, and the opposite direction — up instead of down. No
            login, no download, and a fresh set every day at your local midnight, drawn
            from our own 7,704-prompt bank across nine categories. This site is
            independent, not affiliated with krillion.io.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        <CopyTable
          headers={["At a glance", "Krillion City"]}
          rows={[
            ["Daily prompts", "7, its own set — never Krillion's"],
            ["Time per prompt", "25 seconds, one answer each"],
            ["Top score", "700 points = 7,000 metres of height"],
            ["Reset", "Local midnight, on your device's clock"],
            ["Cost", "Free — no login, no download"],
            ["Prompt bank", "7,704 prompts in 9 categories"],
            ["Streak", "Consecutive days, stored in your browser"],
          ]}
        />

        {/* about the game — moved under the board */}
        <SectionTitle id="about">What is Krillion City?</SectionTitle>
        <P>
          Krillion City takes the rare-answer idea — the correct answer almost nobody else
          gives scores the most — and points it at the sky. There is no separate game out
          in the world called Krillion City to copy: this is our own sibling game, built
          on the same bank and the same tiers as Krillion Unblocked, with a skyline
          instead of an ocean. The question on every prompt is the same kind of open
          question, and the skill is the same too.
        </P>
        <P>
          The climb gives the game its character. A common answer leaves you near the
          street, watching the rooftops from below. A rare answer carries you past the
          towers, through the cloud layer, and — on a great day — to a height where the
          city below looks like a lit map. One attempt a day keeps every answer honest,
          and the shared daily set means friends climb the same seven prompts you do.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Krillion City</SectionTitle>
        <P>A full climb takes about three minutes. Here is how a climb unfolds, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Begin the climb.</strong> Tap the button on
            the game card. Seven prompts arrive from the answer bank — the same seven for
            every player on the same calendar day.
          </li>
          <li>
            <strong className="text-ink">2. Read the whole prompt.</strong> Something like
            &ldquo;Name a spice&rdquo; or &ldquo;Name a city in Asia&rdquo;. Rules in
            brackets decide what counts, so read them before you answer. The timer ring
            starts draining at once — 25 seconds.
          </li>
          <li>
            <strong className="text-ink">3. Type one answer.</strong> A single word or name,
            never a list or a sentence. If the clock runs out, that prompt scores zero and
            the climb carries on. Press Enter or tap Submit when you are ready.
          </li>
          <li>
            <strong className="text-ink">4. See where you landed.</strong> The reveal shows
            your tier, your points and a hint about how the crowd thinks. Then you decide
            when to move on to the next prompt.
          </li>
          <li>
            <strong className="text-ink">5. Keep climbing to prompt seven.</strong> Height
            builds with every point, and there is no going back to fix an earlier answer —
            treat each one as final.
          </li>
          <li>
            <strong className="text-ink">6. Take your result.</strong> The result screen
            shows your score out of 700, your height, a tier square per prompt and your
            streak. The share box copies your result without any answers in it, so friends
            see the height, never the words.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring and the six tiers</SectionTitle>
        <P>
          Each accepted answer in our bank holds a popularity score from 1 to 100, set by
          how often a survey crowd gave it. That score decides the tier, and the tier
          decides the points. Plurals and small spelling slips are matched for you, so
          &ldquo;tomatoes&rdquo; counts the same as &ldquo;tomato&rdquo;.
        </P>
        <CopyTable
          headers={["Tier", "How common the answer is", "Points"]}
          rows={[
            ["One in a Krillion", "Popularity 1–5 — almost nobody says it", "100"],
            ["Deep Cut", "Popularity 6–15 — genuinely rare", "85"],
            ["Rare", "Popularity 16–30 — nicely uncommon", "60"],
            ["Schooler", "Popularity 31–50 — solid mid-crowd", "30"],
            ["Too Clever", "Popularity 51–70 — more common than you thought", "15"],
            ["Plankton", "Popularity 71–100 — everyone says it", "10"],
            ["No Catch", "Not on the answer board", "0"],
          ]}
        />
        <P>
          Points become height at ten metres each, so 700 points is the full 7,000 metres.
          The height meter rises as your total grows, past street level, the rooftops, the
          skyline, above the clouds and finally the edge of space. A &ldquo;Too
          Clever&rdquo; is the most useful tier to study: it means your answer felt rare
          to you and to plenty of other players too.
        </P>

        {/* the climb in heights */}
        <SectionTitle id="height-milestones">The climb, floor by floor</SectionTitle>
        <P>
          Height makes the score easy to picture. Around 100 metres you are at the top of
          a tall tower; at 1,000 metres you are level with the highest rooftops and
          antennas of a real city. By 2,000 metres you are inside the cloud layer, and at
          7,000 metres you are above most clouds entirely, higher than many mountain
          summits, looking down on weather.
        </P>
        <P>
          Most solid climbs end somewhere between 1,500 and 4,500 metres — comfortably
          above the rooftops, short of the clouds. Past 5,000 metres means at least a
          couple of Deep Cuts went in. The full 7,000 takes seven answers almost nobody
          else found, which is why it is worth chasing for weeks rather than expecting on
          day one.
        </P>

        {/* city vs krillion */}
        <SectionTitle id="vs-krillion">Krillion City vs Krillion Unblocked</SectionTitle>
        <P>
          The two games are siblings, not rivals. Play both each morning and you get
          fourteen prompts of practice instead of seven — and because their sets never
          overlap, nothing you learn in one spoils the other.
        </P>
        <CopyTable
          headers={["", "Krillion Unblocked", "Krillion City"]}
          rows={[
            ["Direction", "Down, to 7,000 m depth", "Up, to 7,000 m height"],
            ["Daily prompts", "7, its own set", "7, its own set"],
            ["Timer", "25 seconds per prompt", "25 seconds per prompt"],
            ["Top tier", "One in a Krillion — 100", "One in a Krillion — 100"],
            ["Reset", "Local midnight", "Local midnight"],
            ["Cost", "Free", "Free"],
          ]}
        />

        {/* tips */}
        <SectionTitle id="tips">Six tips to climb higher today</SectionTitle>
        <Tips
          items={[
            {
              title: "Start from the edge of the map",
              body: "The crowd names the famous places and the famous things. Think of the small town, the minor river, the second city — the edges of the map are where the rare answers live.",
            },
            {
              title: "Borrow a word from another language",
              body: "Spice prompts love asafoetida and grains of paradise; fruit prompts love quince and medlar. A word from another food culture is specific, valid, and usually far from the crowd.",
            },
            {
              title: "Name the odd one out in the family",
              body: "Instrument → not violin but balalaika. Animal → not lion but okapi. The crowd picks the family favourite; the height is in the cousin nobody mentions.",
            },
            {
              title: "Answer late on purpose",
              body: "Nothing rewards speed here — an answer at second 23 is worth exactly what it is worth at second 3. Spend the time hunting for the third answer instead of submitting the first.",
            },
            {
              title: "Keep a safe answer in your pocket",
              body: "Before you gamble on an exotic guess, know your safe fallback. Ten certain points keep the climb moving; a guessed word that is not on the board at all scores nothing.",
            },
            {
              title: "Warm up in Unlimited first",
              body: "Krillion Unlimited uses the same bank with no daily lock. Twenty practice prompts before the climb sharpen the exact instinct — spotting the crowd's answer and stepping past it — that the daily set will test.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Krillion City FAQ</SectionTitle>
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

        <MoreGames exclude={["krillion-city"]} />
      </div>
    </>
  );
}
