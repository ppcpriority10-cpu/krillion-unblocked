import type { Metadata } from "next";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component).
   Switched 2026-12-10 (fix-everything round) to KrillionDailyGame
   from ReadyShell: same game, but the SSR ready shell paints first
   (LCP) and the game swaps in once its boot resolves. */
import { KrillionDailyGame as KrillionGame } from "@/components/site/ReadyShell";
import { YesterdayGameLink } from "@/components/site/YesterdayLink";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { getGame } from "@/data/games";

const TITLE = "Krillion Unblocked — Play the Daily Answer Game";
const DESCRIPTION = "Play Krillion Unblocked free: 7 daily prompts, 25 seconds each, and the rarest answer wins. No login, no download — one dive a day.";

const GAME = getGame("krillion-unblocked")!;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/krillion-unblocked" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/krillion-unblocked`,
    type: "website",
    images: [
      {
        url: GAME.ogImage,
        width: 1200,
        height: 630,
        alt: "Krillion Unblocked — free daily browser game",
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
    q: "Is Krillion Unblocked free to play?",
    a: "Yes — completely free, with no account, no download and no hidden paywall. The game runs entirely in your browser and your scores are stored on your own device.",
  },
  {
    q: "When does the daily game reset?",
    a: "At midnight in your own local time zone. After you finish, the result screen shows a countdown to the next dive, and your streak counts consecutive calendar days on your device's clock.",
  },
  {
    q: "What does 'One in a Krillion' mean?",
    a: "It is the top tier, worth 100 points, for an answer almost nobody in our survey crowd gave. The phrase comes from the 2011 film Happy Feet Two, where Will the Krill declares 'I am one in a krillion' — a play on 'one in a million' with krill, the tiny swarming crustacean, swapped in.",
  },
  {
    q: "Why did my answer score zero?",
    a: "A 'No Catch' means your answer was not on the answer board for that prompt at all. The board is broad — hundreds of answers across the bank — but it cannot contain everything. Light plural and spelling variations are matched automatically.",
  },
  {
    q: "Can I play Krillion Unblocked at school or on a Chromebook?",
    a: "It is a plain browser page with no download, no login and nothing to install, so it opens wherever ordinary websites open. Whether it loads on a school network depends on that network's filter — we cannot unblock a network from our side, and no VPN is needed where the site is allowed.",
  },
  {
    q: "How do you spell Krillion?",
    a: "K-R-I-L-L-I-O-N, with a double L. The common misspellings are krillin, kirllion, krilion and krillon — all of them mean the same game, and all of them land on the same idea: the rarest answer wins.",
  },
];

export default function KrillionPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Krillion Unblocked",
          slug: "krillion-unblocked",
          description:
            "A daily answer game where uncommon answers score highest. Seven prompts, 25 seconds each, six scoring tiers and a 7,000-metre depth meter.",
          genre: "Word / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <KrillionGame />

      {/* (26) Yesterday mode — replay yesterday's dive, practice only */}
      <YesterdayGameLink
        href="/krillion-unblocked/yesterday"
        label="Missed yesterday? Play yesterday's dive →"
      />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily answer game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Krillion Unblocked
          </h1>
          <P>
            Krillion Unblocked is a free daily trivia game where the rarest answer wins.
            Each day brings seven open prompts — name a fruit, a river, a film — with 25
            seconds per answer and one attempt. Every point sinks you ten metres, so a
            perfect 700-point dive reaches 7,000 metres.
          </P>
          <P>
            It runs in any browser with no login and no download, resets at your local
            midnight, and draws on our own 7,704-prompt bank across nine categories, from
            geography (1,536 prompts) to food (430). The official game lives at krillion.io;
            this site is an independent version, not affiliated with it. If the daily lock
            frustrates you,{" "}
            <Link className="font-semibold text-steel hover:underline" href="/unlimited">
              Krillion Unlimited
            </Link>{" "}
            offers the same scoring with no daily limit, and the{" "}
            <Link className="font-semibold text-steel hover:underline" href="/rarity-checker">
              Rarity Checker
            </Link>{" "}
            lets you test any answer before tomorrow&apos;s dive.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        <CopyTable
          headers={["At a glance", "Krillion Unblocked"]}
          rows={[
            ["Daily prompts", "7, the same for everyone today"],
            ["Time per prompt", "25 seconds, one answer each"],
            ["Top score", "700 points = 7,000 metres of depth"],
            ["Reset", "Local midnight, on your device's clock"],
            ["Cost", "Free — no login, no download"],
            ["Prompt bank", "7,704 prompts in 9 categories"],
            ["Streak", "Consecutive days, stored in your browser"],
          ]}
        />

        {/* what is krillion */}
        <SectionTitle id="about">What is Krillion?</SectionTitle>
        <P>
          Krillion is a daily trivia game that turns the usual quiz upside down. Instead
          of rewarding the first correct fact you can recall, it rewards the correct
          answer almost nobody else thought of. The official game, at krillion.io, was
          released on 15 July 2026 by a solo developer known only as &ldquo;kp&rdquo;, and
          by November 2026 it had grown to around six million daily players.
        </P>
        <P>
          The format borrows its spirit from the BBC quiz Pointless, where obscure answers
          beat obvious ones, and its name from a joke in the film Happy Feet Two. You play
          a small krill sinking through the ocean: common answers barely move you off the
          surface, while rare ones drop you toward the trench floor. A whole dive takes
          about three minutes, and the shared daily set means every player faces the same
          seven prompts on the same day.
        </P>

        {/* the word */}
        <SectionTitle id="one-in-a-krillion">What does &ldquo;one in a krillion&rdquo; mean?</SectionTitle>
        <P>
          A krillion is not a real number. It is krill plus the ending of million — a
          made-up big number in the same family as zillion and gazillion, meaning an
          amount too large to count. Linguists call such words indefinite hyperbolic
          numerals: they look like numbers, behave like numbers in a sentence, and name
          no fixed value at all.
        </P>
        <P>
          The phrase became famous in Happy Feet Two (2011), where Will the Krill leaves
          his swarm and declares, &ldquo;I am one in a krillion.&rdquo; The joke works
          because krill swarm in the trillions, so one krill standing out is the longest
          possible odds. In the game, the phrase is the top tier: an answer so rare that
          almost nobody in the crowd reached it.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Krillion Unblocked</SectionTitle>
        <P>A full dive takes about three minutes. Here is the whole flow, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start today&apos;s dive.</strong> Press the
            button on the game card. You get seven prompts drawn from the answer bank — the
            same seven for every player on the same calendar day.
          </li>
          <li>
            <strong className="text-ink">2. Read the prompt properly.</strong> Something
            like &ldquo;Name a bird&rdquo; or &ldquo;Name a river in the Americas&rdquo;.
            Any rule in brackets counts, so a prompt that says &ldquo;towns count too&rdquo;
            accepts far more than one that does not. The timer starts at once — 25 seconds.
          </li>
          <li>
            <strong className="text-ink">3. Type one single answer.</strong> Not a list, not
            a sentence. If the timer dies first, the prompt scores zero and the dive moves
            on. Press Enter or tap Submit when you are happy.
          </li>
          <li>
            <strong className="text-ink">4. See your tier.</strong> The reveal shows which
            of the six tiers your answer landed in, how many points it earned and a hint
            about how the crowd behaves. Then you choose when to continue.
          </li>
          <li>
            <strong className="text-ink">5. Repeat until prompt seven.</strong> Your depth
            climbs with every point. There is no way to go back and change an answer —
            choose like it matters.
          </li>
          <li>
            <strong className="text-ink">6. Collect your result.</strong> The result screen
            shows your score out of 700, your depth, a tier square for each prompt and your
            streak. The share box copies a spoiler-free result — no answers, ever.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring and the six tiers</SectionTitle>
        <P>
          Every accepted answer in our bank carries a popularity score from 1 to 100 based
          on how commonly a survey crowd gives it. Your answer&apos;s popularity decides its
          tier and points. Plurals and small spelling variations are matched automatically,
          so &ldquo;tomatoes&rdquo; scores the same as &ldquo;tomato&rdquo;.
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
          Points convert to depth at ten metres per point, so 700 points reaches the full
          7,000 metres. The animated depth meter fills as your total grows, passing the
          sunlight zone, the twilight zone, midnight zone, abyss and finally the trench. A
          &ldquo;Too Clever&rdquo; is the tier that teaches the most: it means your answer
          was on the board but far more popular than your instinct claimed.
        </P>

        {/* how rarity is decided */}
        <SectionTitle id="how-rarity-works">How rarity is decided on this site</SectionTitle>
        <P>
          Rarity here is measured from a fixed survey crowd, not guessed by an editor. Each
          accepted answer in our bank holds a popularity score from 1 to 100, set by how
          often the survey crowd gave it. An answer near 100 is the first word almost
          everyone blurts out; an answer near 1 is one the crowd barely reached.
        </P>
        <P>
          Because the scores are fixed in the bank, a tier means the same thing every time
          you meet it — a Deep Cut today is a Deep Cut tomorrow. That is also why the
          Rarity Checker is worth using: it shows you, before the daily dive, where any
          answer sits on the same 1-to-100 scale the game uses. The skill is not knowing
          more facts than the crowd. It is knowing which of the facts you already hold the
          crowd forgot.
        </P>

        {/* the dive in depth zones */}
        <SectionTitle id="depth-zones">The dive, metre by metre</SectionTitle>
        <P>
          Your depth is not decoration — it is the score, drawn as an ocean. The first
          hundred metres are sunlit water, where Plankton answers leave you. Past 200
          metres the light thins into the twilight zone, and by 1,000 metres you are in
          the midnight zone, where sunlight never reaches. The abyss runs from about
          3,000 to 6,000 metres, and the trench floor waits at 7,000.
        </P>
        <P>
          Most decent dives surface somewhere between 1,500 and 4,500 metres. A score
          past 5,000 means at least a couple of Deep Cuts went in, and 7,000 means seven
          answers almost nobody else found. Read the meter after each prompt and you can
          feel, in metres, exactly how far from the crowd each answer took you.
        </P>

        {/* this site vs official */}
        <SectionTitle id="vs-official">Krillion Unblocked vs the official game</SectionTitle>
        <P>
          Players often ask which Krillion is the real one. The official game is
          krillion.io, where the daily dive is free and the unlimited mode costs $5 as a
          one-time unlock. This site is a separate, independent game in the same rare-answer
          style, and it is free throughout — daily and unlimited alike.
        </P>
        <CopyTable
          headers={["", "This site", "krillion.io (official)"]}
          rows={[
            ["Daily dive", "Free, 7 prompts", "Free, 7 prompts"],
            ["Unlimited play", "Free, no limit", "$5 one-time unlock"],
            ["Daily reset", "Your local midnight", "Midnight Eastern Time"],
            ["Prompt bank", "Our own 7,704 prompts", "Their own bank"],
            ["Account", "None needed", "Optional"],
          ]}
        />

        {/* tips */}
        <SectionTitle id="tips">Six tips to dive deeper today</SectionTitle>
        <Tips
          items={[
            {
              title: "Throw away the first two answers",
              body: "The first answer that arrives is the crowd's answer, and the second is usually the clever crowd's answer. The third one — the one that takes a few seconds longer — is where the depth starts.",
            },
            {
              title: "Answer with a member, not a category",
              body: "The crowd answers in categories; the depth lives in specific members. Bird → not robin but hoopoe. Cheese → not cheddar but a named farmhouse cheese. Specificity is the single most reliable points-gainer.",
            },
            {
              title: "Think in another country",
              body: "Bread prompts love barbari and kvass-style answers from other food cultures. Drink prompts love drinks the crowd never grew up with. A map in your head is worth more than a thesaurus.",
            },
            {
              title: "Use the full 25 seconds on hard prompts",
              body: "An answer at second 23 scores exactly like one at second 3 — but is usually two tiers rarer, because you had to dig for it. Fast is only good when the fast answer is already rare.",
            },
            {
              title: "Respect Plankton on a risky hunch",
              body: "Ten sure points beat a hoped-for No Catch-turned-zero. If your exotic answer is really an invented word, take the safe on-board answer and keep the depth.",
            },
            {
              title: "Train in Unlimited before you dive",
              body: "Unlimited mode uses the same bank with no daily lock. Twenty practice prompts teaching your rarity instinct will do more for tomorrow's score than any lucky guess today.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Krillion Unblocked FAQ</SectionTitle>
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

        <MoreGames exclude={["krillion-unblocked"]} />
      </div>
    </>
  );
}
