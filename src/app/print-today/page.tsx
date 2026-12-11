import type { Metadata } from "next";
import Link from "next/link";
import { dailyPrompts } from "@/data/prompts";
import { formatLongDate, todayKey } from "@/lib/daily";
import { SITE } from "@/lib/site";
import { PrintButton } from "./PrintButton";

const TITLE = "Print Today's Dive — Krillion Unblocked";
const DESCRIPTION = "Print today's Krillion dive: the seven prompts and a blank scorecard to fill in by hand. No answers printed — the dive stays yours to play.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/print-today" },
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/print-today`,
    type: "website",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function PrintTodayPage() {
  const dateKey = todayKey();
  const prompts = dailyPrompts(dateKey, "krillion");

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      {/* Print-only CSS: hide the site chrome and the button itself,
          keep the dive + scorecard. The header/footer render semantic
          <header>/<footer> elements, so these selectors hold. */}
      <style>{`@media print {
        header, footer, nav { display: none !important; }
        body { background: #fff !important; }
      }`}</style>

      <p className="ku-eyebrow">
        Print today&apos;s dive
      </p>
      <h1 className="mt-2 ku-h1">
        Krillion — {formatLongDate(dateKey)}
      </h1>
      <p className="ku-lede">
        Seven prompts, 25 seconds each. Write your answer under each
        prompt, then fill in the points after the reveal — the rarer the
        answer, the deeper you dive. No answers are printed here; the
        dive is yours to play. The sheet resets with the daily at your
        local midnight, so print it fresh each day.
      </p>

      <div className="mt-6 text-center print:hidden">
        <PrintButton />
      </div>

      {/* the daily set — prompts only, with write-in lines */}
      <ol className="mt-6 space-y-5">
        {prompts.map((p, i) => (
          <li key={p.id} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Prompt {i + 1} of {prompts.length} · {p.category}
            </p>
            <p className="mt-1 font-serif text-lg font-bold">{p.text}</p>
            <p className="mt-3 border-b border-dashed border-border pb-1 text-sm text-muted-foreground">
              Your answer:
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Points: ______ / 100
            </p>
          </li>
        ))}
      </ol>

      {/* blank scorecard */}
      <section className="mt-8">
        <h2 className="text-xl font-bold">Scorecard</h2>
        <table className="mt-3 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-foreground/20 text-left">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">Your answer</th>
              <th className="py-2 pr-2">Tier</th>
              <th className="py-2 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {prompts.map((p, i) => (
              <tr key={p.id} className="border-b border-border">
                <td className="py-3 pr-2 font-bold">{i + 1}</td>
                <td className="py-3 pr-2">&nbsp;</td>
                <td className="py-3 pr-2">&nbsp;</td>
                <td className="py-3 text-right">/ 100</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-3 pr-2" colSpan={3}>
                Total depth
              </td>
              <td className="py-3 text-right">/ 700</td>
            </tr>
          </tbody>
        </table>
      </section>

      <p className="mt-8 text-center text-sm print:hidden">
        <Link
          href="/krillion-unblocked"
          className="font-bold text-primary underline underline-offset-2"
        >
          Play today&apos;s dive online →
        </Link>
      </p>
    </main>
  );
}
