import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyNoillirkGame as NoillirkGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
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
    a: "Yes — prompts, accepted answers and popularity scores are all shared with the daily climb, so crowd sense built here transfers straight into tomorrow's seven prompts.",
  },
  {
    q: "Is there a time limit per prompt?",
    a: "Yes — 25 seconds per prompt, exactly like the daily climb. The timer keeps Unlimited honest and stops you from searching the web for the crowd's answer.",
  },
  {
    q: "Do Unlimited scores affect my streak?",
    a: "No. Only the daily climb grows a streak. Unlimited keeps a session score and a personal best in your browser, and those numbers never cross over into the daily game.",
  },
  {
    q: "How do I score high in Unlimited?",
    a: "Think like the crowd, not like a trivia buff: the first answer a hundred strangers would blurt is usually the Crowd Favourite. Long runs without No Catch answers beat short lucky streaks, because the session score keeps accumulating as you climb.",
  },
  {
    q: "How is Noillirk Unlimited different from Krillion Unlimited?",
    a: "They are mirror images. Krillion Unlimited rewards the rarest answer on each prompt; Noillirk Unlimited rewards the most common one. Same bank, same 25-second clock, opposite instinct — train both and each daily game gets easier.",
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
            Noillirk Unlimited is the endless climb mode of{" "}
            <Link className="font-semibold text-steel hover:underline" href="/noillirk">
              Noillirk
            </Link>
            : the same reversed game, the same 25-second clock and the same Crowd Favourite
            top tier, but with no daily lock. The most common answer wins, prompt after
            prompt, for as long as you want to keep climbing.
          </P>
          <P>
            The daily climb is the test; this is where you learn to read the room. Every
            reveal shows the most-common answers for that prompt, so a long session quietly
            teaches you what ordinary people say first — the exact skill tomorrow&apos;s
            seven prompts will grade. New to the two modes? The{" "}
            <Link className="font-semibold text-steel hover:underline" href="/how-to-play#daily-vs-unlimited">
              Daily vs Unlimited comparison
            </Link>{" "}
            on the How to Play page shows what counts where — daily climbs feed your
            streaks, unlimited runs build the crowd instinct behind them.
          </P>
        </header>

        <CopyTable
          headers={["", "Daily climb", "Noillirk Unlimited"]}
          rows={[
            ["Prompts", "7, shared by everyone", "Endless, shuffled from the bank"],
            ["Attempts", "One a day", "As many as you like"],
            ["Timer", "25 seconds per prompt", "25 seconds per prompt"],
            ["Scoring", "Most common wins", "Most common wins"],
            ["Streak", "Counts here", "Does not count"],
            ["Best for", "The real test", "Crowd-reading practice"],
            ["Cost", "Free", "Free"],
          ]}
        />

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
        <P>
          Crowd-reading is a skill, not a talent, and it improves with volume. After fifty
          Unlimited prompts you start to feel the difference between an answer that is
          famous and an answer that is merely familiar to you. That gap — famous versus
          familiar-to-me — is where most Noillirk points are lost, and Unlimited is where
          you close it.
        </P>

        <SectionTitle id="how-it-works">How Unlimited works</SectionTitle>
        <P>
          Hit start and the whole prompt bank is shuffled into a fresh order. A quick
          3-2-1 countdown opens each prompt, then you have 25 seconds and one answer; the
          reveal shows your tier, your points and the session total so far. There is no
          finish line — you stop whenever you like, and the next visit deals a new
          shuffle. Once the deck is exhausted it reshuffles on its own, so familiar
          prompts return in a different order instead of a predictable loop.
        </P>
        <P>
          Because the scoring engine is shared with the daily game, Unlimited is the most
          honest practice partner possible: a &ldquo;Crowd Favourite&rdquo; here means exactly
          what it means there, and the most-common list you read after each answer is the
          same crowd you will face tomorrow. If you want a structured warm-up, try sets of
          ten: check how many landed Open Skies or better, then beat that number in the
          next set.
        </P>

        <SectionTitle id="practice-plan">Three crowd drills for ten minutes a day</SectionTitle>
        <P>
          Guessing the crowd gets better fastest when you practise it on purpose. These
          three drills each take about ten minutes and target a different leak.
        </P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. The first-three drill.</strong> Before typing,
            name three answers silently and submit the one a hundred strangers would say
            first — not the one you like most. If your favourite keeps losing to your
            first thought, your taste is the leak, not your knowledge.
          </li>
          <li>
            <strong className="text-ink">2. The general-word drill.</strong> For ten prompts
            in a row, answer with the plainest, most general word that fits: keys, not car
            keys; pizza, not pepperoni pizza. Count how many land Open Skies or better —
            that number is your baseline for plain thinking.
          </li>
          <li>
            <strong className="text-ink">3. The ten-set check.</strong> Play exactly ten
            prompts and count how many landed Open Skies or better. Write the number down
            and beat it in the next set. A rising count over a week is real improvement; a
            single lucky Crowd Favourite is not.
          </li>
        </ol>
        <P>
          One more habit worth building: after each reveal, compare your answer with the
          top three most-common answers shown. If you keep landing one slot below the top
          — Headline Act instead of Crowd Favourite — you are thinking like a fan of the
          category, not like the crowd. The crowd picks the famous member; fans pick the
          good one.
        </P>

        <SectionTitle id="tips">Making practice count</SectionTitle>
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
              title: "Quit while your guesses are still sharp",
              body: "Crowd judgement is the first thing tiredness takes. Two short, deliberate sets teach you more than one long, wandering session — stop when the answers start feeling like guesses.",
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
