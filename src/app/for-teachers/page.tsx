import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

const TITLE = "Krillion for Teachers — Free Classroom Daily Puzzle";
const DESCRIPTION = "Use Krillion Unblocked in the classroom: one shared daily puzzle for the whole class, no accounts, no student data, free forever.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/for-teachers",
});

export default function ForTeachersPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        For classrooms
      </p>
      <h1 className="mt-3 ku-h1">
        Krillion for Teachers
      </h1>
      <p className="ku-lede">
        A free daily puzzle the whole class plays together — on the board, on
        shared screens, or on each student&apos;s own device. One shared
        puzzle, no accounts, no sign-ups, no student data collected, and
        nothing to pay. A full dive takes about three minutes, so it fits a
        lesson starter, a brain break, or the last five minutes of class.
      </p>

      <div className="mt-10 max-w-3xl space-y-6 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            Which game, for which lesson?
          </h2>
          <p className="mt-3">
            Every game on the site is free in the browser, but each one
            teaches something different. Pick the game that matches the
            lesson you are actually teaching:
          </p>
          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-border text-left">
                <th className="py-2 pr-2 text-foreground">Game</th>
                <th className="py-2 pr-2 text-foreground">Best for</th>
                <th className="py-2 text-right text-foreground">Time</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-2 font-bold text-foreground">Krillion</td>
                <td className="py-2 pr-2">Vocabulary and general knowledge</td>
                <td className="py-2 text-right">~3 min</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-2 font-bold text-foreground">Noillirk</td>
                <td className="py-2 pr-2">Predicting what a crowd will say</td>
                <td className="py-2 text-right">~3 min</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-2 font-bold text-foreground">What&apos;s Your Guess?</td>
                <td className="py-2 pr-2">Estimation and number sense</td>
                <td className="py-2 text-right">~5 min</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-2 font-bold text-foreground">Word Hunt</td>
                <td className="py-2 pr-2">Spelling and vocabulary</td>
                <td className="py-2 text-right">90 sec</td>
              </tr>
              <tr>
                <td className="py-2 pr-2 font-bold text-foreground">True or False</td>
                <td className="py-2 pr-2">Quick fact-checking and myths</td>
                <td className="py-2 text-right">~2 min</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-3">
            <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
              Krillion
            </Link>{" "}
            is the natural first pick: the rare answer wins, so students learn
            to think past the first word that comes to mind.{" "}
            <Link href="/noillirk" className="font-bold text-steel hover:underline">
              Noillirk
            </Link>{" "}
            flips it — the most popular answer wins — so students practise
            predicting what other people will say.{" "}
            <Link href="/whats-your-guess" className="font-bold text-steel hover:underline">
              What&apos;s Your Guess?
            </Link>{" "}
            is the maths pick: five estimation questions a day, scored on how
            close the guess lands.{" "}
            <Link href="/word-hunt" className="font-bold text-steel hover:underline">
              Word Hunt
            </Link>{" "}
            is the spelling pick: a shared 4×4 letter grid, 90 seconds, words
            the class finds together.{" "}
            <Link href="/true-or-false" className="font-bold text-steel hover:underline">
              True or False
            </Link>{" "}
            is the fastest pick: five statements a day, hands up for true or
            false, then the reveal.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            How it works in a lesson
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>
              <strong className="text-foreground">Open today&apos;s game on the classroom screen.</strong>{" "}
              Everyone sees the same seven prompts — the daily puzzle is
              identical for every player on the same day, so the whole class
              is genuinely playing together.
            </li>
            <li>
              <strong className="text-foreground">Play one prompt out loud.</strong>{" "}
              Give the class the full 25 seconds to think, then collect
              answers on hands or mini-whiteboards before anyone types.
              The discussion before the reveal is where the learning happens.
            </li>
            <li>
              <strong className="text-foreground">Read the reveal together.</strong>{" "}
              The game shows which tier each answer landed in — and the
              “why is this answer rare” line explains the crowd&apos;s
              thinking. That is the teaching moment: why did everyone say
              the obvious thing, and what made the rare answer rare?
            </li>
            <li>
              <strong className="text-foreground">Repeat for the remaining prompts</strong>{" "}
              — a full dive takes about three minutes, so it fits a starter
              activity, a brain break, or the last five minutes of a lesson.
            </li>
          </ol>
          <p className="mt-3">
            One honest limit: a daily game gives you one puzzle a day, so a
            second class cannot run a fresh round on the same device. For
            repeat rounds,{" "}
            <Link href="/unlimited" className="font-bold text-steel hover:underline">
              Unlimited mode
            </Link>{" "}
            deals fresh prompts with no daily lock — the practice ground for
            period three.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            No accounts, no student data
          </h2>
          <p className="mt-3">
            Students never sign up and never type a name into the site.
            Scores and streaks live only in each device&apos;s own browser, so
            there is nothing for a school to administer and nothing to
            delete at the end of term. If a shared classroom device is
            used, the day&apos;s result belongs to whoever played on it — for
            class discussion, play on the teacher&apos;s screen and keep
            individual devices for practice at home.
          </p>
          <p className="mt-3">
            Every prompt in the games is school-safe, and{" "}
            <Link href="/my-stats" className="font-bold text-steel hover:underline">
              Family Mode
            </Link>{" "}
            adds a clear on-screen label for shared devices. The site
            currently shows no ads — the ad slots are empty placeholders —
            and runs no tracking.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            Ideas for the week
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong className="text-foreground">Monday — the dive.</strong>{" "}
              Play Krillion as a class and keep a paper tally of the
              week&apos;s total depth.
            </li>
            <li>
              <strong className="text-foreground">Wednesday — the flip.</strong>{" "}
              Play Noillirk on the same day&apos;s style of prompts and compare:
              which answers scored high in both games, and why?
            </li>
            <li>
              <strong className="text-foreground">Friday — the challenge.</strong>{" "}
              Put the class&apos;s week on the{" "}
              <Link href="/weekly-challenge" className="font-bold text-steel hover:underline">
                Weekly Challenge
              </Link>{" "}
              — five different games across the week — and let students
              pick Friday&apos;s game.
            </li>
            <li>
              <strong className="text-foreground">Any day — make a prompt.</strong>{" "}
              Students write their own “Name a…” questions and the best
              ones go to the{" "}
              <Link href="/submit-prompt" className="font-bold text-steel hover:underline">
                Submit a Prompt
              </Link>{" "}
              page for review.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            Questions teachers ask
          </h2>
          <ul className="mt-3 space-y-4">
            <li>
              <strong className="text-foreground">Does it work on school Chromebooks?</strong>{" "}
              Yes. Everything runs in a normal browser — Chromebooks, tablets,
              laptops and the classroom screen — with nothing to install and
              no account. Whether a school network allows the site is the
              network&apos;s own policy, so check with your IT team first.
            </li>
            <li>
              <strong className="text-foreground">Is any student data collected?</strong>{" "}
              No. There are no accounts, no names and no tracking. Scores and
              streaks live only in the browser on the device that played, and
              clearing the browser&apos;s site data erases them completely.
            </li>
            <li>
              <strong className="text-foreground">Can thirty students play at once?</strong>{" "}
              Yes, as a class: project the game, collect answers on
              mini-whiteboards, and type the class&apos;s pick. For pairs,
              pass-and-play mode on the three answer games lets two players
              share one device with separate scores.
            </li>
            <li>
              <strong className="text-foreground">What ages is it for?</strong>{" "}
              The prompts are school-safe and the games need no reading level
              beyond the prompt itself. Younger players do best with the
              timer switched off in relaxed mode; use your judgement for your
              class, as you would for any classroom game.
            </li>
            <li>
              <strong className="text-foreground">Can students write their own prompts?</strong>{" "}
              Yes. Students can draft “Name a…” questions and submit them on
              the Submit a Prompt page for review. It doubles as a writing
              exercise: a good prompt is specific, fair, and has more than
              one right answer.
            </li>
          </ul>
        </section>

        <p className="text-sm">
          Questions about classroom use?{" "}
          <Link href="/contact" className="font-bold text-steel hover:underline">
            Contact us
          </Link>{" "}
          — or start with{" "}
          <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
            today&apos;s dive
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
