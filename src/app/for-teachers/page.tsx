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
        A daily puzzle the whole class plays together — on the board, on
        shared screens, or on each student&apos;s own device. No accounts, no
        sign-ups, no student data collected, and nothing to pay.
      </p>

      <div className="mt-10 max-w-3xl space-y-6 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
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
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            Which games suit a classroom?
          </h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
                Krillion
              </Link>{" "}
              — best for vocabulary and general knowledge: the rare answer
              wins, so students learn to think past the first word that
              comes to mind.
            </li>
            <li>
              <Link href="/noillirk" className="font-bold text-steel hover:underline">
                Noillirk
              </Link>{" "}
              — best for thinking about crowds: the most popular answer
              wins, so students practise predicting what other people will
              say.
            </li>
            <li>
              <Link href="/whats-your-guess" className="font-bold text-steel hover:underline">
                What&apos;s Your Guess?
              </Link>{" "}
              — best for estimation and number sense: five questions a day,
              scored on how close the guess lands.
            </li>
            <li>
              <Link href="/word-hunt" className="font-bold text-steel hover:underline">
                Word Hunt
              </Link>{" "}
              — best for spelling and vocabulary: a shared 4×4 letter grid,
              90 seconds, words the class finds together.
            </li>
            <li>
              <Link href="/true-or-false" className="font-bold text-steel hover:underline">
                True or False
              </Link>{" "}
              — best for quick fact-checking: five statements a day, hands
              up for true or false, then the reveal.
            </li>
          </ul>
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
            adds a clear on-screen label for shared devices. The site shows
            no ads and runs no tracking.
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
