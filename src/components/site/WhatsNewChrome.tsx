"use client";

import Link from "next/link";

/**
 * What's New page chrome.
 *
 * `whats-new/page.tsx` stays a server component; the eyebrow, h1,
 * intro and closing line live here. Entry titles and bodies are
 * content — they are rendered by the server page.
 */

/** Eyebrow + h1 + intro. */
export function WhatsNewHeader() {
  return (
    <header className="max-w-3xl">
      <p className="ku-eyebrow">{"What's New"}</p>
      <h1 className="mt-3 ku-h1">{"What's New"}</h1>
      <p className="ku-lede">
        {"Everything that has changed on Krillion Unblocked, newest first."}
      </p>
    </header>
  );
}

/** Closing line under the entries (with its link). */
export function WhatsNewClosing() {
  return (
    <div className="ku-card mt-4 max-w-3xl p-6 text-center sm:p-8">
      <p className="text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        {"New improvements will be listed here as they ship. In the meantime, the games are waiting."}
      </p>
      <p className="mt-4">
        <Link className="ku-btn ku-btn-primary ku-btn-md" href="/">
          {"Play today's challenge"}
        </Link>
      </p>
    </div>
  );
}
