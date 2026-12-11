import type { Metadata } from "next";
import Link from "next/link";
import { KrillionGame } from "@/components/games/KrillionGame";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";

const TITLE = "Krillion Unlimited — Free Endless Practice, No Limit";
const DESCRIPTION = "Krillion Unlimited is free endless practice: unlimited prompts from the same 7,704-prompt bank, same rare-answer scoring, no daily lock.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/unlimited" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/unlimited`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

const FAQS = [
  {
    q: "What is Krillion Unlimited?",
    a: "It is the endless practice mode of Krillion Unblocked. You get the same prompts and the same rarity scoring as the daily game, but there is no limit of seven, no one-attempt rule and no shared puzzle — just prompt after prompt for as long as you want.",
  },
  {
    q: "Does Unlimited use the same answer bank as the daily?",
    a: "Yes. Every prompt, every accepted answer and every popularity score is identical to the daily game, so whatever you learn here pays off directly in tomorrow's dive. The bank holds 7,704 prompts across nine categories.",
  },
  {
    q: "Is there a time limit per prompt?",
    a: "Yes — 25 seconds per prompt, exactly like the daily dive. The timer keeps Unlimited honest and stops you from searching the web for the perfect answer.",
  },
  {
    q: "Do Unlimited scores affect my streak?",
    a: "No. Streaks belong to the daily game only. Unlimited tracks a session score and an all-time personal best inside your browser, and the two never mix.",
  },
  {
    q: "How do I get a high score in Unlimited?",
    a: "Survive as many prompts as you can without No Catch answers. Session score accumulates across every prompt, so long runs of Rare-and-deeper answers beat short lucky streaks.",
  },
  {
    q: "Can I play Krillion Unlimited at school?",
    a: "It is a plain browser page with no download and no login, so it opens wherever ordinary websites open, including school Chromebooks. Whether it loads on a particular school network depends on that network's filter.",
  },
];

export default function UnlimitedPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Krillion Unlimited",
          slug: "unlimited",
          description:
            "The endless practice mode of Krillion Unblocked: unlimited prompts, identical rarity scoring, no daily lock, free in your browser.",
          genre: "Word / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <KrillionGame mode="unlimited" />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel">
            Unlimited mode · Always open
          </p>
          <h1 className="mt-3 ku-h1">
            Krillion Unlimited
          </h1>
          <P>
            Krillion Unlimited is the endless practice mode of{" "}
            <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
              Krillion Unblocked
            </Link>
            : the same rare-answer game, the same 25-second clock and the same six tiers,
            but with no daily lock. Play one set on a coffee break or forty in a row — the
            prompts keep coming from the same 7,704-prompt bank.
          </P>
          <P>
            The daily dive is the exam; this is the training ground. Every reveal here
            teaches you where the crowd stops thinking, and that lesson is exactly what
            tomorrow&apos;s seven prompts will test. New to the two modes? The{" "}
            <Link className="font-semibold text-steel hover:underline" href="/how-to-play#daily-vs-unlimited">
              Daily vs Unlimited comparison
            </Link>{" "}
            on the How to Play page shows what counts where — daily attempts feed your
            streaks, unlimited runs build the skill behind them.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        <CopyTable
          headers={["", "Daily dive", "Krillion Unlimited"]}
          rows={[
            ["Prompts", "7, shared by everyone", "Endless, shuffled from the bank"],
            ["Attempts", "One a day", "As many as you like"],
            ["Timer", "25 seconds per prompt", "25 seconds per prompt"],
            ["Scoring", "Same six tiers", "Same six tiers"],
            ["Streak", "Counts here", "Does not count"],
            ["Best for", "The real test", "Practice and training"],
            ["Cost", "Free", "Free"],
          ]}
        />

        {/* about the mode — moved under the board */}
        <SectionTitle id="about">Train the instinct before the dive</SectionTitle>
        <P>
          Unlimited exists so that when tomorrow&apos;s dive arrives, your rarity instinct
          has already been to the gym. Session score accumulates for as long as you keep
          going, your personal best is remembered in this browser, and the reveal after
          every answer quietly teaches you where the crowd&apos;s mind stops and the deep
          water starts.
        </P>
        <P>
          The most useful thing Unlimited gives you is volume. One daily dive teaches you
          seven prompts; one evening of Unlimited teaches you fifty. That volume is what
          turns rarity from a guessing game into a feel — you start to sense, before you
          type, whether an answer belongs to the crowd or to the deep water.
        </P>

        <SectionTitle id="how-it-works">How Unlimited works</SectionTitle>
        <P>
          Press start and the game shuffles the whole prompt bank. Each prompt gives you 25
          seconds and one answer; the reveal shows your tier, your points and a running
          session total. There is no finish line — you end the run by simply leaving, and
          the next visit starts a fresh session with a brand new shuffle. When the deck
          runs dry it reshuffles automatically, so you will meet prompts again in a new
          order rather than in a predictable loop.
        </P>
        <P>
          Because the scoring engine is shared with the daily game, Unlimited is the most
          honest practice partner possible: a &ldquo;Deep Cut&rdquo; here means exactly what
          it means there, and the tier hints you read after each answer are the same hints
          you will ride tomorrow. If you want a structured warm-up, try sets of ten: check
          how many landed Rare or better, then beat that number in the next set.
        </P>

        <SectionTitle id="practice-plan">A practice plan that actually works</SectionTitle>
        <P>
          Random play improves you slowly; deliberate play improves you fast. Three drills
          cover almost everything the daily dive tests, and each takes about ten minutes.
        </P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. The third-answer drill.</strong> For every
            prompt, name three answers silently before typing anything, then submit the
            third. It breaks the habit of blurting the crowd&apos;s first word, which is
            the single biggest leak in most players&apos; scores.
          </li>
          <li>
            <strong className="text-ink">2. The category sweep.</strong> Pick your weakest
            category — food, history, animals, whatever keeps handing you Plankton — and
            keep playing until you have met ten prompts from it. The{" "}
            <Link className="font-semibold text-steel hover:underline" href="/prompt-explorer">
              Prompt Explorer
            </Link>{" "}
            shows which categories the bank actually holds, so you can see where your
            practice is going.
          </li>
          <li>
            <strong className="text-ink">3. The ten-set check.</strong> Play exactly ten
            prompts and count how many landed Rare or better. Write the number down. Beat
            it in the next set. A rising count over a week is real improvement; a single
            lucky Deep Cut is not.
          </li>
        </ol>
        <P>
          One more habit worth building: after each reveal, ask why your answer landed
          where it did. If it was Too Clever, it felt rare but the crowd felt the same
          cleverness. Noticing that pattern — the answers that feel smart to everyone —
          is the fastest route to consistently deeper dives.
        </P>

        <SectionTitle id="tips">Getting the most out of practice</SectionTitle>
        <Tips
          items={[
            {
              title: "Drill your weakest category",
              body: "If food prompts keep fishing Plankton out of you, stay in the kitchen: Unlimited will feed you every food prompt in the bank until the rare shelves feel familiar.",
            },
            {
              title: "Chase consistency, not single lucky hits",
              body: "One Deep Cut is luck; ten consecutive Schoolers are a skill. Long sessions smooth out the luck and show you your real average.",
            },
            {
              title: "Read every hint like a coach",
              body: "The hint under each tier badge describes how common your answer really was. Over a session, those hints sketch a map of the crowd's mind that the daily game never shows.",
            },
            {
              title: "Stop before you get sloppy",
              body: "Rarity judgement fades with fatigue. Two focused sets of ten beat one distracted fifty — end the session while your guesses are still deliberate.",
            },
          ]}
        />

        <SectionTitle id="faq">Unlimited mode FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["krillion-unblocked"]} />
      </div>
    </>
  );
}
