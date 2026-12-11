"use client";

import Link from "next/link";
import { Logo } from "./Logo";
import { InstallPrompt } from "./PwaChrome";
import { SITE } from "@/lib/site";
import { GAMES } from "@/data/games";

/**
 * Footer — client component. Game names stay English (proper names).
 *
 * Deep-navy closing band: the squid logo sits on a light disc so it
 * reads on the navy ground, headings use the aqua highlight, and the
 * 19 game links split into two balanced columns at lg.
 */
export function Footer() {

  const resources: { href: string; label: string }[] = [
    { href: "/how-to-play", label: "How to Play" },
    { href: "/stories", label: "Stories" },
    { href: "/faq", label: "FAQ" },
    { href: "/whats-new", label: "What's New" },
    { href: "/packs", label: "Packs" },
    { href: "/unlimited", label: "Unlimited Mode" },
    { href: "/prompt-explorer", label: "Prompt Explorer" },
    { href: "/weekly-challenge", label: "Weekly Challenge" },
    { href: "/seasonal-events", label: "Seasonal Events" },
    { href: "/for-teachers", label: "For Teachers" },
    { href: "/submit-prompt", label: "Submit a Prompt" },
  ];

  const company: { href: string; label: string }[] = [
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  const legal: { href: string; label: string }[] = [
    { href: "/privacy-policy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/disclaimer", label: "Disclaimer" },
  ];

  return (
    <footer className="mt-auto bg-ink text-background">
      <div className="mx-auto max-w-5xl px-4 pb-10 pt-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card shadow-md">
                <Logo size={30} />
              </span>
              <span className="font-serif text-lg font-bold tracking-tight text-background">
                Krillion <span className="text-aqua">Unblocked</span>
              </span>
            </div>
            <p className="mt-4 max-w-xs text-sm italic leading-relaxed text-background/70">
              {"Twenty original free browser games with a new daily challenge every midnight. No account, no download — your scores live in your browser."}
            </p>
            <p className="mt-5">
              <Link
                href="/krillion-unblocked"
                className="ku-btn ku-btn-primary ku-btn-sm"
              >
                {"Play today's dive"} <span aria-hidden="true">›</span>
              </Link>
            </p>
            <p className="mt-5 text-xs text-background/60">
              <a className="text-aqua underline underline-offset-2 hover:text-background" href={`mailto:${SITE.email}`}>
                {SITE.email}
              </a>
            </p>
          </div>

          <nav aria-label={"Games"} className="lg:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-aqua">{"Games"}</h2>
            <ul className="mt-4 space-y-2.5 text-sm lg:columns-2 lg:gap-6">
              {GAMES.map((g) => (
                <li key={g.slug} className="break-inside-avoid">
                  <Link className="text-background/75 transition-colors hover:text-aqua" href={`/${g.slug}`}>
                    {g.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={"Resources"} className="lg:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-aqua">{"Resources"}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {resources.map((l) => (
                <li key={l.href}>
                  <Link className="text-background/75 transition-colors hover:text-aqua" href={l.href}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={"Company & Legal"} className="lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-aqua">{"Company & Legal"}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[...company, ...legal].map((l) => (
                <li key={l.href}>
                  <Link className="text-background/75 transition-colors hover:text-aqua" href={l.href}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="border-t border-background/15">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-5 text-xs text-background/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}. {"All rights reserved."}</p>
          <p>{"Playable anywhere a browser goes. Always follow your school or workplace network rules."}</p>
          {/* PWA install — appears only if the browser offers it. */}
          <InstallPrompt />
        </div>
      </div>
    </footer>
  );
}
