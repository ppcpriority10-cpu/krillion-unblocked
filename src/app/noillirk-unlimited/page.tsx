import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyNoillirkGame as NoillirkGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";

const TITLE = "Noillirk Unlimited — Endless Reversed Answer Game";
const DESCRIPTION = "Noillirk Unlimited is the endless climb: unlimited prompts, no daily lock, same most-common-wins scoring. Free, no login.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/noillirk-unlimited",
});

const FAQS = [
  {
    q: "What is Noillirk Unlimited?",
    a: "It is the endless climb mode of Noillirk. You get the same reversed scoring — the most common answer scores highest — but there is no limit of seven, no one-attempt rule and no shared puzzle: prompt after prompt from the full bank, for as long as you want to climb.",
  },
  {
    q: "Does Unlimited use the same answer bank as the daily?",
    a: "Yes. Every prompt, every accepted answer and every popularity score is identical to the daily game, so whatever you learn about the crowd here pays off directly in tomorrow's climb.",
  },
  {
    q: "Is there a time limit per prompt?",
    a: "Yes — 25 seconds per prompt, exactly like the daily climb. The timer keeps Unlimited honest and stops you from searching the web for the crowd's answer.",
  },
  {
    q: "Do Unlimited scores affect my streak?",
    a: "No. Streaks belong to the daily game only. Unlimited tracks a session score and an all-time personal best inside your browser, and the two never mix.",
  },
  {
    q: "How do I score high in Unlimited?",
    a: "Think like the crowd, not like a trivia buff: the first answer a hundred strangers would blurt is usually the Crowd Favourite. Long runs without No Catch answers beat short lucky streaks, because the session score keeps accumulating as you climb.",
  },
];

export default function NoillirkUnlimitedPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Noillirk Unlimited",
          slug: "noillirk-unlimited",
          description:
            "The endless climb mode of Noillirk: unlimited prompts, identical reversed scoring, no daily lock, free in your browser.",
          genre: "Word / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <NoillirkGame mode="unlimited" />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
<header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel">
            Unlimited mode · Always open
          </p>
          <h1 className="mt-3 ku-h1">
            Noillirk Unlimited
          </h1>
          <P>
            The daily climb is precious: one attempt, seven prompts, midnight closure.
            Unlimited is the opposite — an <strong>endless conveyor of prompts</strong> from
            exactly the same answer bank, scored by exactly the same reversed tiers. No lock, no
            wait, no pressure.
          </P>
          <P>
            New to the two modes? The{" "}
            <Link className="font-semibold text-steel hover:underline" href="/how-to-play#daily-vs-unlimited">
              Daily vs Unlimited comparison
            </Link>{" "}
            on the How to Play page shows what counts where — daily climbs feed your
            streaks, unlimited runs build the crowd instinct behind them.
          </P>
        </header>

        {/* about the mode — moved under the board */}
        <SectionTitle id="about">Train the crowd instinct before the climb</SectionTitle>
        <P>
          Unlimited exists so that when tomorrow&apos;s climb arrives, your crowd instinct
          has already been to the gym. Session score accumulates for as long as you keep
          going, your personal best is remembered in this browser, and the reveal after
          every answer quietly teaches you where the crowd&apos;s mind actually sits —
          including the three most-common answers for that prompt, so you can see what
          &ldquo;common&rdquo; really looks like.
        </P>

        <SectionTitle id="how-it-works">How Unlimited works</SectionTitle>
        <P>
          Press start and the game shuffles the whole prompt bank. Each prompt gives you 25
          seconds and one answer, after a quick 3-2-1 countdown; the reveal shows your tier, your points and a running
          session total. There is no finish line — you end the run by simply leaving, and
          the next visit starts a fresh session with a brand new shuffle. When the deck
          runs dry it reshuffles automatically, so you will meet prompts again in a new
          order rather than in a predictable loop.
        </P>
        <P>
          Because the scoring engine is shared with the daily game, Unlimited is the most
          honest practice partner possible: a &ldquo;Crowd Favourite&rdquo; here means exactly
          what it means there, and the most-common list you read after each answer is the
          same crowd you will face tomorrow. If you want a structured warm-up, try sets of
          ten: check how many landed Open Skies or better, then beat that number in the
          next set.
        </P>

        <SectionTitle id="tips">Getting the most out of practice</SectionTitle>
        <Tips
          items={[
            {
              title: "Drill your weakest category",
              body: "If history prompts keep floating Faint Whispers out of you, stay in the past: Unlimited will feed you every history prompt in the bank until the crowd's answers feel familiar.",
            },
            {
              title: "Chase consistency, not single lucky hits",
              body: "One Crowd Favourite is luck; ten consecutive Headline Acts are a skill. Long sessions smooth out the luck and show you your real average.",
            },
            {
              title: "Read the most-common list like a coach",
              body: "The reveal shows the top 3 most-common answers after every prompt. Over a session, those lists sketch a map of the crowd's mind that the daily game never shows — study where your instincts sit relative to it.",
            },
            {
              title: "Stop before you get sloppy",
              body: "Crowd judgement fades with fatigue. Two focused sets of ten beat one distracted fifty — end the session while your guesses are still deliberate.",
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

        <MoreGames exclude={["noillirk"]} />
      </div>
      </div>
    </>
  );
}
