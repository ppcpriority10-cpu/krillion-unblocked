import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component).
   Switched 2026-12-10 (fix-everything round) to NoillirkDailyGame
   from ReadyShell: same game, but the SSR ready shell paints first
   (LCP) and the game swaps in once its boot resolves. */
import { NoillirkDailyGame as NoillirkGame } from "@/components/site/ReadyShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Noillirk — The Reverse Daily Answer Game";
const DESCRIPTION = "Noillirk is Krillion upside down: the MOST common answer scores highest. Its own seven daily prompts, reversed tiers, free and no login needed.";

const GAME = getGame("noillirk")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/noillirk" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/noillirk`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Noillirk — free daily browser game",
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
    q: "What is Noillirk?",
    a: "Noillirk is the reversed twin of Krillion Unblocked — 'Krillion' spelled backwards, fittingly. You face seven fresh daily prompts of your own, but the scoring is flipped: the most popular answer in the bank scores 100 points, and rarity scores almost nothing.",
  },
  {
    q: "Do Noillirk and Krillion share the same prompts?",
    a: "No — each game deals its own seven prompts every day, so Noillirk, Krillion and Krillion City never repeat each other. The goal is still the opposite of Krillion's: the crowd's favourite wins here, the rarest wins there. It is the best crowd-reading workout on the site.",
  },
  {
    q: "What are the Noillirk tiers?",
    a: "Crowd Favourite (100 points) for the answers almost everyone gives, then Headline Act (85), Open Skies (60), Gentle Breeze (30), Drifting Cloud (15), Faint Whisper (10) and No Catch (0) for answers not on the board.",
  },
  {
    q: "When does Noillirk reset?",
    a: "At midnight in your own local time zone, exactly like the other daily games. The result screen counts down to the next launch.",
  },
  {
    q: "Does Noillirk have an Unlimited mode?",
    a: "Yes — Noillirk Unlimited is the endless version of this game, with the same reversed scoring and no daily lock. One daily climb is the scored game; Unlimited is where you train the crowd instinct behind it.",
  },
  {
    q: "Can I play yesterday's Noillirk?",
    a: "Yes — Yesterday mode replays yesterday's seven prompts with the same scoring. It is practice only: it does not count toward today's climb, your streak or your daily record, and you can play it as often as you like. Use the 'Play yesterday's climb' link under the game.",
  },
];

export default function NoillirkPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Noillirk",
          slug: "noillirk",
          description:
            "The reversed daily answer game: the most common answer wins. Its own seven daily prompts, flipped scoring, sky-high altitude meter.",
          genre: "Word / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <NoillirkGame />

      {/* (26) Yesterday mode — replay yesterday's climb, practice only */}
      <YesterdayGameLink
        href="/noillirk/yesterday"
        label="Missed yesterday? Play yesterday's climb →"
      />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily answer game · Reversed rules
          </p>
          <h1 className="mt-3 ku-h1">
            Noillirk
          </h1>
          <P>
            Noillirk is{" "}
            <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
              Krillion Unblocked
            </Link>{" "}
            turned upside down: seven fresh daily prompts of its own, the same 25-second
            timer, the same answer bank — but{" "}
            <strong>the most common answer now scores the most.</strong> If the dive
            rewards the loquat, the climb rewards the banana.
          </P>
          <P>
            The name gives the game away: Noillirk is Krillion spelled backwards, and the
            scoring runs backwards too. This site is an independent game, not affiliated
            with any other Noillirk or reverse-Krillion site. Every point is ten metres of
            altitude, and a perfect 700-point game floats you to 7,000 metres.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        <CopyTable
          headers={["At a glance", "Noillirk"]}
          rows={[
            ["Daily prompts", "7, its own set — never Krillion's"],
            ["Time per prompt", "25 seconds, one answer each"],
            ["Winning answer", "The most common one on the board"],
            ["Top score", "700 points = 7,000 metres of altitude"],
            ["Reset", "Local midnight, on your device's clock"],
            ["Cost", "Free — no login, no download"],
            ["Prompt bank", "7,704 prompts in 9 categories"],
          ]}
        />

        {/* about the climb — moved under the board */}
        <SectionTitle id="about">Riding the crowd upward</SectionTitle>
        <P>
          Every point is still ten metres — this time of <strong>altitude</strong> — and a
          perfect game floats you to 7,000 metres. Points come from guessing not what is
          rare, but what is universal: the answer a hundred strangers would give before
          you finish reading the question. Where Krillion is a deep-sea dive for rare
          pearls, Noillirk is a hot-air balloon ride straight into the middle of the
          crowd.
        </P>
        <P>
          The format is the old survey game turned into a daily: a hundred people are
          asked an open question, and the answers are ranked by how many gave them. The
          skill is not knowing facts. It is reading the crowd — picturing ordinary people,
          not yourself, not your friends, not your country&apos;s quirks, and asking what
          they would say first.
        </P>

        <SectionTitle id="how-to-play">How to play Noillirk</SectionTitle>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Launch the balloon.</strong> The daily is ready
            from midnight, local time. Its own seven prompts — flipped
            goal from Krillion&apos;s dive.
          </li>
          <li>
            <strong className="text-ink">2. Read the prompt and think crowd.</strong> Ask
            yourself: &ldquo;What would most people say in the first two seconds?&rdquo;
          </li>
          <li>
            <strong className="text-ink">3. Type one answer in 25 seconds.</strong> The
            obvious pick is now the smart pick — but only if it is genuinely the most
            popular one on the board.
          </li>
          <li>
            <strong className="text-ink">4. Read the reveal.</strong> Tiers show how close
            to the crowd&apos;s centre your answer landed, from Crowd Favourite down to
            Faint Whisper.
          </li>
          <li>
            <strong className="text-ink">5. Climb through seven prompts.</strong> One
            attempt per day; your altitude accumulates with every point.
          </li>
          <li>
            <strong className="text-ink">6. Share without spoilers.</strong> The share text
            shows tier squares only — the actual answers never leave your browser.
          </li>
        </ol>

        <SectionTitle id="scoring">Scoring: the reversed tiers</SectionTitle>
        <P>
          The popularity scale is identical to Krillion&apos;s — 1 means almost nobody says
          it, 100 means nearly everyone does. Noillirk simply reads the scale from the top:
        </P>
        <CopyTable
          headers={["Tier", "How common the answer is", "Points"]}
          rows={[
            ["Crowd Favourite", "Popularity 90–100 — the answer everyone gives", "100"],
            ["Headline Act", "Popularity 75–89 — right at the front of the crowd's mind", "85"],
            ["Open Skies", "Popularity 55–74 — comfortably popular", "60"],
            ["Gentle Breeze", "Popularity 35–54 — somewhere mid-pack", "30"],
            ["Drifting Cloud", "Popularity 15–34 — only a few others said it", "15"],
            ["Faint Whisper", "Popularity 1–14 — a lonely answer today", "10"],
            ["No Catch", "Not on the answer board", "0"],
          ]}
        />
        <P>
          The trap in Noillirk is over-thinking. After a week of Krillion, players
          instinctively reach for the rare shelf and land a Faint Whisper worth ten points
          when Crowd Favourite was sitting right there. The second trap is over-correcting:
          &ldquo;dog&rdquo; feels like the most popular pet, but on a board built from a real
          survey crowd, &ldquo;fish&rdquo; often out-swims it. Trust the survey, not your
          stereotype of the survey.
        </P>

        <SectionTitle id="vs-krillion">Noillirk vs Krillion: the mirror</SectionTitle>
        <P>
          The two games share a bank, a clock and a scale — and want opposite ends of it.
          Playing both in one day is the best training on the site, because each game
          teaches you what the other one punishes.
        </P>
        <CopyTable
          headers={["", "Krillion Unblocked", "Noillirk"]}
          rows={[
            ["Winning answer", "The rarest valid one", "The most common one"],
            ["Top tier", "One in a Krillion — 100", "Crowd Favourite — 100"],
            ["Bottom tier", "Plankton — 10", "Faint Whisper — 10"],
            ["Direction", "Down, to 7,000 m depth", "Up, to 7,000 m altitude"],
            ["Daily prompts", "7, its own set", "7, its own set"],
            ["Mindset", "Think differently", "Think like the crowd"],
          ]}
        />

        <SectionTitle id="read-the-crowd">How to read the crowd in 25 seconds</SectionTitle>
        <P>
          The fastest way to find the top answer is to say the first three answers to
          yourself, out loud in your head, before choosing. The number-one answer is
          almost always among those first three — it is the word that arrives before you
          start thinking. Then picture a hundred strangers, not your friends, and ask
          which of the three they would say most.
        </P>
        <P>
          Prefer the general word over the specific one: keys, not car keys; pizza, not
          pepperoni pizza. And prefer the answer that is true for the most people, most of
          the time. A capital city prompt is won by the famous capital, not the clever
          one — Paris beats the small town every time, because the crowd is not trying to
          be interesting. It is trying to answer quickly, and so should you.
        </P>

        <SectionTitle id="tips">Three tips for a higher climb</SectionTitle>
        <Tips
          items={[
            {
              title: "Play Krillion first, then Noillirk",
              body: "Taking the dive before the climb trains both instincts: the rare answers you hunted on the way down teach you what the crowd would never say — and that is exactly what to avoid on the way up.",
            },
            {
              title: "Say it out loud in one word",
              body: "The crowd's answer is usually the first single word a stranger would blurt. Two-word answers score — but only when they are the everyday phrase ('orange juice'), not a clever one.",
            },
            {
              title: "Watch your Faint Whispers",
              body: "A Faint Whisper in Noillirk is a Deep Cut in disguise. Log which of your instincts are rare-biased; those are the instincts to mute during the climb.",
            },
          ]}
        />

        <SectionTitle id="faq">Noillirk FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <div className="mt-12 rounded-3xl border border-border bg-card p-6">
          <h2 className="text-xl font-extrabold tracking-tight text-ink">Keep reading</h2>
          <ul className="mt-3 space-y-2 text-sm font-semibold text-sea-700">
            <li>
              <Link className="hover:underline" href="/krillion-unblocked">
                Play the original: Krillion Unblocked →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/noillirk-unlimited">
                Train the crowd instinct: Noillirk Unlimited →
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/how-to-play">
                Rules for every game on the site →
              </Link>
            </li>
          </ul>
        </div>

        <MoreGames exclude={["noillirk"]} />
      </div>
    </>
  );
}
