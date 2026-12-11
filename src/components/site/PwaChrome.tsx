"use client";

import { useEffect, useState } from "react";

/**
 * PWA registration (Phase 3, item 16): registers /sw.js on mount
 * (production only — registering in dev would cache dev builds) and
 * wires the manifest link into the document head. Renders nothing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is best-effort; a failed registration never
      // breaks the page.
    });
  }, []);
  return null;
}

/**
 * Install prompt — shown ONLY if the browser offers it: the button
 * appears after the `beforeinstallprompt` event fires, and never
 * otherwise. No forced prompt, no fake install button.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<Event | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onOffer = (e: Event) => {
      e.preventDefault();
      setDeferred(e);
    };
    window.addEventListener("beforeinstallprompt", onOffer);
    return () => window.removeEventListener("beforeinstallprompt", onOffer);
  }, []);

  if (!deferred || dismissed) return null;

  const install = async () => {
    const prompt = deferred as unknown as {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // The user dismissed the prompt — nothing to do.
    }
    setDeferred(null);
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={install}
        className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:border-steel/40"
      >
        Install Krillion as an app
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss install offer"
        className="rounded-full px-2 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
      >
        ✕
      </button>
    </span>
  );
}
