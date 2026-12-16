"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { deviceZone, feedUrl, newFeedToken } from "@/lib/twodo/time";
import { CalendarIcon, CopyIcon } from "../icons";

/**
 * Calendar sync, in the profile: a private feed of your to-dos (with their times) and goal
 * deadlines that Google Calendar, Apple Calendar or Outlook subscribe to and keep up to date by
 * themselves. See convex/calendar.ts.
 */
export function CalendarSync({ app }: { app: TwoDo }) {
  const status = useQuery(api.calendar.status, {});
  const enable = useMutation(api.calendar.enable);
  const disable = useMutation(api.calendar.disable);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const say = app.actions.say;

  // Times are read in this device's zone (the app keeps it in step each time it opens: useTwoDo.ts).
  const zone = deviceZone();

  // Opened from a to-do's "turn on calendar sync": bring this section into view.
  useEffect(() => {
    if (window.location.hash === "#calendar") document.getElementById("calendar")?.scrollIntoView({ block: "start" });
  }, []);

  const turnOn = async (fresh: boolean) => {
    setBusy(true);
    try {
      await enable({ token: newFeedToken(), tz: zone });
      say(fresh ? "New link made. The old one has stopped working." : "Calendar sync is on");
    } catch {
      say("Couldn't turn on calendar sync. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      await disable({});
      say("Calendar sync is off");
    } catch {
      say("Couldn't turn off calendar sync. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const url = status ? feedUrl(status.token) : "";
  const webcal = url.replace(/^https?:\/\//, "webcal://");
  const copy = () => {
    navigator.clipboard?.writeText(url).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      },
      () => say("Couldn't copy. Select the link and copy it."),
    );
  };

  const btn = "rounded-full border-2 border-ink px-4 py-2 text-[14px] font-bold disabled:opacity-60";
  return (
    <section id="calendar" aria-labelledby="calendar-h" className="flex scroll-mt-6 flex-col gap-3">
      <div>
        <span className="font-hand text-[20px] leading-none font-bold text-coral">your to-dos, on your calendar</span>
        <h2 id="calendar-h" className="m-0 text-[24px] font-bold">Calendar sync</h2>
      </div>
      <div className="flex flex-col gap-3 rounded-[18px] border-2 border-line bg-white p-4">
        {status === undefined ? (
          <p className="m-0 text-[15px] font-bold text-muted">Checking…</p>
        ) : status === null ? (
          // Text first, then the button under it, so the words get the card's full width on a phone.
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 flex-none place-items-center rounded-full bg-butter text-ink">
                <CalendarIcon size={20} />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="m-0 text-[16px] leading-snug font-bold text-ink">See your to-dos and goal deadlines in Google, Apple or Outlook calendar.</p>
                <p className="m-0 text-[14px] leading-normal text-muted">
                  Timed to-dos show at their time with a reminder; the rest show as all-day. Changes here reach your calendar by themselves.
                </p>
              </div>
            </div>
            <button type="button" disabled={busy} onClick={() => turnOn(false)} className={`${btn} w-full bg-coral text-white hover:brightness-105 sm:ml-[52px] sm:w-auto sm:self-start`}>
              {busy ? "One moment…" : "Turn on calendar sync"}
            </button>
          </div>
        ) : (
          <>
            <p className="m-0 text-[15px] leading-snug font-bold text-ink" role="status">
              On. Add it to your calendar once, and it keeps itself up to date (calendar apps check every few hours).
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btn} flex items-center gap-1.5 bg-sun hover:bg-coral hover:text-white`}
              >
                <CalendarIcon size={16} /> Add to Google Calendar
              </a>
              <a href={webcal} className={`${btn} flex items-center gap-1.5 bg-white hover:bg-butter`}>
                <CalendarIcon size={16} /> Apple Calendar &amp; Outlook
              </a>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <label htmlFor="cal-url" className="sr-only">Your calendar link</label>
              <input
                id="cal-url"
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
                className="h-10 min-w-0 flex-1 rounded-[12px] border-2 border-line bg-[#fbfaf6] px-2.5 font-mono text-[13px] text-muted outline-none focus:border-coral"
              />
              <button type="button" onClick={copy} className={`${btn} flex flex-none items-center gap-1.5 bg-white py-1.5 hover:bg-butter`}>
                <CopyIcon size={16} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="m-0 text-[13px] leading-snug text-muted">
              On a phone, the Apple link adds it to the iPhone Calendar; on Android, add it to Google Calendar and it shows on your phone. Keep the link to
              yourself: anyone with it can see your to-dos.
            </p>
            <div className="flex flex-wrap gap-2 border-t-2 border-line pt-3">
              <button type="button" disabled={busy} onClick={() => turnOn(true)} className={`${btn} bg-white hover:bg-butter`}>
                Make a new link
              </button>
              <button type="button" disabled={busy} onClick={turnOff} className={`${btn} border-line bg-white text-muted hover:border-ink hover:text-ink`}>
                Turn off
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
