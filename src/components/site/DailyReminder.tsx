"use client";

import { useEffect, useState } from "react";
import {
  loadReminderPref,
  markReminderFired,
  playedAnythingToday,
  reminderFiredToday,
  saveReminderPref,
  type ReminderPref,
} from "@/lib/personal";
import { todayKey } from "@/lib/daily";

/**
 * Daily Reminder (Phase 3, item 10): opt-in browser notification —
 * no email, no account, no server.
 *
 * Honest limit, stated on the page: there is no push server, so the
 * reminder can only fire while the site is open in this browser. When
 * it is on, every page load after the chosen hour checks once: if
 * today's games are not all done and today's reminder has not fired
 * yet, it shows one browser notification ("Time for today's dive")
 * and marks the day fired. The check runs from this component, which
 * is mounted on My Stats; the same check is also run from the
 * home-page mount (see HomeReminderCheck in this file).
 */
export function DailyReminder() {
  const [pref, setPref] = useState<ReminderPref>({ enabled: false, hour: 18 });
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "default"
  );
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setPref(loadReminderPref());
    setPermission(
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported"
    );
    setReady(true);
  }, []);

  const enable = async () => {
    if (!("Notification" in window)) {
      setNote("This browser does not support notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      const next = { ...pref, enabled: true };
      setPref(next);
      saveReminderPref(next);
      setNote("Reminder on — we will nudge you once a day, in this browser only.");
    } else {
      setNote("Notifications are blocked in this browser — allow them in your browser settings to turn the reminder on.");
    }
  };

  const disable = () => {
    const next = { ...pref, enabled: false };
    setPref(next);
    saveReminderPref(next);
    setNote("Reminder off.");
  };

  const test = () => {
    if (permission !== "granted") return;
    try {
      new Notification("Krillion Unblocked — time for today's dive", {
        body: "A fresh daily puzzle is waiting. One attempt, seven prompts.",
        tag: "krillion-reminder-test",
      });
      setNote("Test notification sent — if you saw it, the reminder works in this browser.");
    } catch {
      setNote("The browser refused the test notification.");
    }
  };

  if (!ready) return null;

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-serif text-xl font-bold text-foreground">Daily reminder</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        One browser nudge a day when you have not played yet — no email, no
        account, nothing leaves this browser. It can only pop up while the
        site is open in a tab (there is no push server behind this site), so
        it fires the next time you open any page here after your chosen time.
      </p>

      {permission === "unsupported" ? (
        <p className="mt-3 text-sm font-bold text-foreground">
          This browser does not support notifications, so the reminder is unavailable here.
        </p>
      ) : pref.enabled ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-bold text-foreground">
            Remind me at
            <select
              value={pref.hour}
              onChange={(e) => {
                const next = { ...pref, hour: parseInt(e.target.value, 10) };
                setPref(next);
                saveReminderPref(next);
              }}
              className="rounded-lg border border-input bg-card px-3 py-2 text-sm font-bold"
              aria-label="Reminder hour"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={test}
            className="rounded-full border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground transition-colors hover:border-steel/40"
          >
            Send a test
          </button>
          <button
            type="button"
            onClick={disable}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Turn off
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={enable}
          className="mt-4 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Remind me daily
        </button>
      )}
      {note && <p className="mt-3 text-sm font-bold text-steel">{note}</p>}
    </section>
  );
}

/**
 * Mounted on the home page: on every load, if the reminder is on,
 * permission is granted, it is past the chosen hour, today has not
 * been played yet and today's reminder has not fired, show one
 * notification and mark the day. Renders nothing.
 */
export function HomeReminderCheck() {
  useEffect(() => {
    try {
      const pref = loadReminderPref();
      if (!pref.enabled) return;
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      if (new Date().getHours() < pref.hour) return;
      if (reminderFiredToday()) return;
      if (playedAnythingToday()) return;
      new Notification("Krillion Unblocked — time for today's dive", {
        body: "A fresh daily puzzle is waiting. One attempt, seven prompts.",
        tag: `krillion-reminder-${todayKey()}`,
      });
      markReminderFired();
    } catch {
      // Notifications are best-effort; a failure never breaks the page.
    }
  }, []);
  return null;
}
