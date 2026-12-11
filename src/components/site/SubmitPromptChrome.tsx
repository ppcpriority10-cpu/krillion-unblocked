"use client";

import { useEffect, useState } from "react";
import { readJSON, writeJSON } from "@/lib/storage";
import { SITE } from "@/lib/site";

const QUEUE_KEY = "krillion:submitted-prompts";

export interface SubmittedPrompt {
  text: string;
  category: string;
  name: string;
  submittedAt: string;
}

const CATEGORIES = [
  "animals",
  "food",
  "general",
  "geography",
  "history",
  "movies",
  "music",
  "science",
  "sports",
];

/**
 * Submit a Prompt (Phase 3, item 7): player-submitted prompts, held
 * for moderation, never auto-added to the bank.
 *
 * There is no server behind this site, so "held for moderation"
 * means two honest things: (1) the suggestion is saved in the
 * visitor's own browser queue (visible below, marked "awaiting
 * review") and (2) the visitor is offered a prefilled email to send
 * it to the team — nothing is transmitted until they choose to send
 * it, and nothing on this page can put a prompt into the bank. The
 * bank only changes when a human reviews a suggestion and ships it
 * in a site update.
 */
export function SubmitPromptChrome() {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("general");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<SubmittedPrompt | null>(null);
  const [queue, setQueue] = useState<SubmittedPrompt[]>([]);

  useEffect(() => {
    setQueue(readJSON<SubmittedPrompt[]>(QUEUE_KEY, []));
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 10) {
      setError("Write the full prompt first — at least a few words, e.g. “Name a fruit that grows on a tree”.");
      return;
    }
    if (!/^name a/i.test(trimmed) && !/^name an/i.test(trimmed)) {
      setError("Prompts on this site start with “Name a…” or “Name an…” — please phrase yours that way.");
      return;
    }
    const entry: SubmittedPrompt = {
      text: trimmed,
      category,
      name: name.trim(),
      submittedAt: new Date().toISOString(),
    };
    const next = [entry, ...queue].slice(0, 50);
    writeJSON(QUEUE_KEY, next);
    setQueue(next);
    setSaved(entry);
    setText("");
    setError("");
  };

  const mailtoHref = (entry: SubmittedPrompt) => {
    const subject = encodeURIComponent(`[Krillion] New prompt idea — ${entry.category}`);
    const body = encodeURIComponent(
      `Prompt: ${entry.text}\nCategory: ${entry.category}\nFrom: ${entry.name || "a player"}\n\n(Sent from the Submit a Prompt page — please review before adding anything to the bank.)`
    );
    return `mailto:${SITE.email}?subject=${subject}&body=${body}`;
  };

  return (
    <div>
      <form
        onSubmit={submit}
        className="ku-card mt-6 max-w-2xl p-6 shadow-sm sm:p-7"
      >
        <div>
          <label htmlFor="sp-text" className="text-sm font-bold text-foreground">
            Your prompt
          </label>
          <input
            id="sp-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Name a fruit that grows on a tree"
            maxLength={140}
            className="mt-1.5 w-full rounded-xl border border-input bg-card px-4 py-3 text-[15px] text-foreground shadow-sm placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Start with “Name a…” or “Name an…”, keep it to one question, and
            make sure it has many real answers (not just one right answer).
          </p>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-category" className="text-sm font-bold text-foreground">
              Category
            </label>
            <select
              id="sp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-input bg-card px-4 py-3 text-[15px] text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c[0].toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sp-name" className="text-sm font-bold text-foreground">
              Your name <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="sp-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex"
              maxLength={80}
              className="mt-1.5 w-full rounded-xl border border-input bg-card px-4 py-3 text-[15px] text-foreground shadow-sm placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
        </div>
        {error && <p className="mt-3 text-sm font-bold text-destructive">{error}</p>}
        <button
          type="submit"
          className="ku-btn ku-btn-primary ku-btn-md mt-5"
        >
          Submit for review
        </button>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Held for moderation: your prompt is saved in this browser and is
          NOT added to the game bank. A human reviews suggestions before
          anything is added — that keeps the bank honest and the answers
          real.
        </p>
      </form>

      {saved && (
        <div className="mt-6 max-w-2xl rounded-2xl border border-primary/30 bg-primary/10 p-5">
          <p className="font-serif text-lg font-bold text-foreground">
            Thanks — it is in the review queue.
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            “{saved.text}” is saved in this browser as awaiting review. To
            actually send it to the team, open the prefilled email — nothing
            is sent until you do.
          </p>
          <a
            href={mailtoHref(saved)}
            className="ku-btn ku-btn-primary ku-btn-sm mt-3"
          >
            Send it by email →
          </a>
        </div>
      )}

      {queue.length > 0 && (
        <div className="mt-8 max-w-2xl">
          <h2 className="font-serif text-xl font-bold text-foreground">
            Your submitted prompts
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved in this browser only — each one is awaiting review, none is
            in the game bank.
          </p>
          <ul className="mt-3 space-y-2">
            {queue.map((q, i) => (
              <li
                key={`${q.submittedAt}-${i}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-sm"
              >
                <span className="text-sm font-semibold text-foreground">{q.text}</span>
                <span className="text-xs font-bold text-muted-foreground">
                  {q.category} · awaiting review
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
