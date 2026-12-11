"use client";

import { useMemo, useState } from "react";
import { todayKey } from "@/lib/daily";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function dateKey(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Streak Calendar (Phase 3, item 5): a calendar view of the days the
 * visitor played any daily game, read only from localStorage. Paired
 * with My Stats — the `days` set comes from the per-game histories
 * StatsClient already loads, so no second storage scan happens here.
 * Month navigation is limited to months up to the current one; future
 * months have no plays by definition.
 */
export function StreakCalendar({ days }: { days: Set<string> }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const isCurrentMonth =
    year === now.getFullYear() && month === now.getMonth();
  const today = todayKey();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    // Monday-first grid: JS Sunday = 0 -> offset 6.
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: (number | null)[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= daysInMonth; d++) out.push(d);
    return out;
  }, [year, month]);

  const playedThisMonth = useMemo(
    () =>
      [...days].filter((k) => {
        const [y, m] = k.split("-").map((n) => parseInt(n, 10));
        return y === year && m === month + 1;
      }).length,
    [days, year, month]
  );

  const shift = (delta: number) => {
    const dt = new Date(year, month + delta, 1);
    // Never navigate past the current month.
    if (
      dt.getFullYear() > now.getFullYear() ||
      (dt.getFullYear() === now.getFullYear() && dt.getMonth() > now.getMonth())
    ) {
      return;
    }
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };

  return (
    <section
      className="mt-8 rounded-2xl border border-border bg-card p-5"
      aria-label="Streak calendar"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-bold text-foreground">
          Your play calendar
        </h2>
        <p className="text-sm font-bold text-steel">
          {playedThisMonth} {playedThisMonth === 1 ? "day" : "days"} played
          in {MONTHS[month]} {year}
        </p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Every day you finished at least one daily game, in this browser.
        A filled day is a played day — keep the chain going.
      </p>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          className="rounded-full border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground transition-colors hover:border-steel/40"
          aria-label="Previous month"
        >
          ← Prev
        </button>
        <p className="font-serif text-lg font-bold text-foreground">
          {MONTHS[month]} {year}
        </p>
        <button
          type="button"
          onClick={() => shift(1)}
          disabled={isCurrentMonth}
          className="rounded-full border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground transition-colors hover:border-steel/40 disabled:opacity-40"
          aria-label="Next month"
        >
          Next →
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center" role="grid" aria-label={`${MONTHS[month]} ${year}`}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div
            key={d}
            className="py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
          >
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <div key={`blank-${i}`} />;
          const key = dateKey(year, month, d);
          const played = days.has(key);
          const isToday = key === today;
          return (
            <div
              key={key}
              role="gridcell"
              aria-label={`${MONTHS[month]} ${d}, ${year}${played ? ", played" : ", not played"}`}
              className={`flex h-10 items-center justify-center rounded-lg text-sm font-bold ${
                played
                  ? "bg-emerald-600 text-white"
                  : "bg-muted/60 text-muted-foreground"
              } ${isToday ? "ring-2 ring-primary ring-offset-2" : ""}`}
            >
              {d}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {days.size === 0
          ? "No played days yet — finish any daily game and it will appear here."
          : `${days.size} ${days.size === 1 ? "day" : "days"} played in total, across all games in this browser.`}
      </p>
    </section>
  );
}
