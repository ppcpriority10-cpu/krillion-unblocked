import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/site/Logo";
import { GAMES } from "@/data/games";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="ku-page-enter mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center">
      <Logo size={64} />
      <p className="ku-eyebrow mt-6">
        Error 404 · Lost at sea
      </p>
      <h1 className="mt-3 ku-h1">
        This page sank without a trace
      </h1>
      <p className="ku-lede mx-auto text-center">
        The page you were diving for does not exist — or it swam away. The games are all
        still there, though, and one of them resets tonight.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/"
          className="ku-btn ku-btn-primary ku-btn-md"
        >
          Back to the homepage
        </Link>
        <Link
          href="/krillion-unblocked"
          className="ku-btn ku-btn-secondary ku-btn-md"
        >
          Play today&apos;s dive
        </Link>
      </div>
      <div className="ku-card mt-12 w-full p-6 text-left shadow-sm sm:p-7">
        <p className="ku-eyebrow">
          Or jump straight into a game
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {GAMES.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/${g.slug}`}
                className="ku-btn ku-btn-secondary ku-btn-sm"
              >
                {g.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
