import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { SEARCH_PROMPTS } from "@/data/search-index";

const TITLE = "Seasonal Events — Krillion Unblocked";
const DESCRIPTION = "Holiday-themed prompt sets from the Krillion Unblocked bank: Christmas, Halloween, Valentine's Day, Easter and more — real calendar dates only.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/seasonal-events",
});

/**
 * Seasonal Events (Phase 3, item 12): holiday-themed sets from the
 * merged bank. Dates are REAL calendar dates only — fixed Gregorian
 * dates, plus Easter computed with the standard Gregorian computus
 * (verified: 2026-04-05, 2027-03-28). No invented dates, no lunar
 * holidays (their dates need a lunar calendar, which this page does
 * not compute). Themed prompts are found by matching the bank's
 * prompt text against each event's keywords; an event with no
 * matching prompts says so honestly instead of inventing a set.
 */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Gregorian computus — Easter Sunday for a year. */
function easterSunday(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

interface SeasonalEvent {
  name: string;
  /** Fixed month/day (1-based), or "easter" for the computed date. */
  month?: number;
  day?: number;
  easter?: boolean;
  blurb: string;
  keywords: string[];
}

const EVENTS: SeasonalEvent[] = [
  {
    name: "New Year's Day",
    month: 1,
    day: 1,
    blurb: "The first dive of the year — and the best day to start a streak you can still be keeping in December.",
    keywords: ["new year"],
  },
  {
    name: "Valentine's Day",
    month: 2,
    day: 14,
    blurb: "Hearts, roses and the answers everyone gives first. In Noillirk, love is probably the winning answer.",
    keywords: ["love", "valentine", "romantic", "heart"],
  },
  {
    name: "St. Patrick's Day",
    month: 3,
    day: 17,
    blurb: "Shamrocks, rainbows and everything green. The obvious answers are easy today — the rare ones take some thinking.",
    keywords: ["ireland", "irish", "green"],
  },
  {
    name: "April Fools' Day",
    month: 4,
    day: 1,
    blurb: "The one day a year when the obvious answer is probably a joke. Trust nothing, and check the brackets on every prompt.",
    keywords: ["joke", "prank", "funny"],
  },
  {
    name: "Easter Sunday",
    easter: true,
    blurb: "Eggs, bunnies and the first real weekend of spring. The bank's spring prompts come out of hiding for one day.",
    keywords: ["easter", "egg", "bunny", "spring"],
  },
  {
    name: "Earth Day",
    month: 4,
    day: 22,
    blurb: "Animals, oceans and the planet itself. The bank holds hundreds of nature prompts, and today they are the main event.",
    keywords: ["ocean", "animal", "planet", "earth", "tree"],
  },
  {
    name: "Halloween",
    month: 10,
    day: 31,
    blurb: "Ghosts, witches, pumpkins and everything that goes bump. The spooky prompts only get one night a year — make it count.",
    keywords: ["halloween", "ghost", "witch", "scary", "pumpkin", "monster"],
  },
  {
    name: "Christmas Day",
    month: 12,
    day: 25,
    blurb: "Santa, snow and a quiet round before the house fills up. The winter prompts are at their best on the day itself.",
    keywords: ["christmas", "santa", "snow", "winter"],
  },
  {
    name: "New Year's Eve",
    month: 12,
    day: 31,
    blurb: "The last dive of the year. Fireworks at midnight, a new puzzle after it — finish the year with the streak intact.",
    keywords: ["new year", "firework", "party"],
  },
];

function nextOccurrence(ev: SeasonalEvent, now: Date): Date {
  const year = now.getFullYear();
  const md = ev.easter
    ? easterSunday(year)
    : { month: ev.month!, day: ev.day! };
  let d = new Date(year, md.month - 1, md.day);
  if (d.getTime() < new Date(year, now.getMonth(), now.getDate()).getTime()) {
    const md2 = ev.easter
      ? easterSunday(year + 1)
      : { month: ev.month!, day: ev.day! };
    d = new Date(year + 1, md2.month - 1, md2.day);
  }
  return d;
}

export default function SeasonalEventsPage() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const withDates = EVENTS.map((ev) => {
    const next = nextOccurrence(ev, now);
    const daysUntil = Math.round(
      (next.getTime() - todayStart.getTime()) / 86400000
    );
    const matched = SEARCH_PROMPTS.filter((p) =>
      ev.keywords.some((k) => p.text.toLowerCase().includes(k))
    );
    // De-duplicate (a prompt can match two keywords) and keep the
    // first few as the themed set preview.
    const unique = [...new Map(matched.map((p) => [p.id, p])).values()];
    return { ev, next, daysUntil, prompts: unique };
  }).sort((a, b) => a.daysUntil - b.daysUntil);

  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <p className="ku-eyebrow">
        Through the year
      </p>
      <h1 className="mt-3 ku-h1">
        Seasonal Events
      </h1>
      <p className="ku-lede">
        Holiday-themed prompt sets drawn from the{" "}
        <Link href="/prompt-explorer" className="font-bold text-steel hover:underline">
          Prompt Explorer
        </Link>{" "}
        bank of 7,704 prompts — the questions the games could ask on that
        day. Dates are real calendar dates only (Easter is computed with the
        standard Gregorian rule). The daily games themselves run every day of
        the year; these sets are a way to browse what the bank holds for each
        season, and a reason to play on the day itself.
      </p>

      <div className="mt-8 space-y-5">
        {withDates.map(({ ev, next, daysUntil, prompts }) => (
          <article
            key={ev.name}
            className="rounded-2xl border border-border bg-card p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {ev.name}
              </h2>
              <p className="text-sm font-bold text-steel">
                {MONTHS[next.getMonth()]} {next.getDate()}, {next.getFullYear()}
                {" · "}
                {daysUntil === 0
                  ? "Today!"
                  : daysUntil === 1
                    ? "Tomorrow"
                    : `in ${daysUntil} days`}
              </p>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {ev.blurb}
            </p>
            {prompts.length > 0 ? (
              <>
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {prompts.length} themed prompt{prompts.length === 1 ? "" : "s"} in
                  the bank
                </p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {prompts.slice(0, 5).map((p) => (
                    <li key={p.id} className="text-foreground">
                      “{p.text}”
                    </li>
                  ))}
                </ul>
                {prompts.length > 5 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    …and {prompts.length - 5} more like these.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No themed prompts in the bank for this one yet — the daily
                game still runs as normal on the day.
              </p>
            )}
          </article>
        ))}
      </div>

      <p className="mt-8 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Every event above is a browse of the bank, not a separate game: the
        daily puzzle on the day itself is still the ordinary daily, drawn
        from the same 7,704 prompts across nine categories. Browse the whole
        bank by category on the{" "}
        <Link href="/prompt-explorer" className="font-bold text-steel hover:underline">
          Prompt Explorer
        </Link>{" "}
        — or play{" "}
        <Link href="/krillion-unblocked" className="font-bold text-steel hover:underline">
          today&apos;s dive
        </Link>
        .
      </p>
    </div>
  );
}
