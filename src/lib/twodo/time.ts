import type { Task, When } from "./data";
import { parseRepeat } from "./repeat";
import { buildCalendar, googleDates } from "../../../convex/ics";

/*
 * Times on to-dos: "09:30" (24-hour, in the planner's own clock) plus how many minutes it takes.
 * How they read ("9:30 AM · 30 min"), spotting one in what's typed ("Gym at 7am"), and putting a
 * to-do on a calendar.
 */

/** The lengths offered when planning a time, in minutes. */
export const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];

/** "9:30 AM" from "09:30". */
export function timeLabel(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "15 min", "1 hr", "1 hr 30 min". */
export function lengthLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** "9:30 AM · 30 min", or just "9:30 AM". */
export const whenLabel = (w: { time: string; minutes?: number }) => (w.minutes ? `${timeLabel(w.time)} · ${lengthLabel(w.minutes)}` : timeLabel(w.time));

/** When it ends, as "10:00 AM" (wrapping past midnight). */
export function endLabel(w: When) {
  const [h, m] = w.time.split(":").map(Number);
  const end = (h * 60 + m + (w.minutes ?? 0)) % (24 * 60);
  return timeLabel(`${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`);
}

/** Timed to-dos first, earliest first; the rest after, in their own order. */
export function byTime<T extends Pick<Task, "time">>(list: T[]) {
  return [...list.filter((t) => t.time).sort((a, b) => a.time!.localeCompare(b.time!)), ...list.filter((t) => !t.time)];
}

const hhmm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

const LENGTH = String.raw`(?:\s+for\s+(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|m|mins?|minutes?))?`;
// Each matched against the end of the text, with an optional length after it ("at 7am for 1 hr").
const TIMES: [RegExp, (m: RegExpMatchArray) => string | null][] = [
  // "at 7am", "7:30 pm", "@ 9a.m."
  [
    new RegExp(String.raw`\s*(?:,|-)?\s*(?:\b(?:at|by)\s+|@\s*)?\b(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\.?` + LENGTH + String.raw`\s*$`, "i"),
    (m) => {
      const h = Number(m[1]);
      if (h < 1 || h > 12) return null;
      return hhmm((h % 12) + (m[3].toLowerCase() === "p" ? 12 : 0), Number(m[2] ?? 0));
    },
  ],
  // "at 19:30", "14:00"
  [
    new RegExp(String.raw`\s*(?:,|-)?\s*(?:\b(?:at|by)\s+|@\s*)?\b([01]?\d|2[0-3]):([0-5]\d)` + LENGTH + String.raw`\s*$`, "i"),
    (m) => hhmm(Number(m[1]), Number(m[2])),
  ],
  // "at noon", "at midnight"
  [new RegExp(String.raw`\s*(?:,|-)?\s*\b(?:at\s+)?(noon|midday|midnight)` + LENGTH + String.raw`\s*$`, "i"), (m) => (/^mid(?!day)/i.test(m[1]) ? "00:00" : "12:00")],
];

/** Minutes from a spotted length ("1.5", "h"), or undefined. */
function lengthOf(n: string | undefined, unit: string | undefined) {
  if (!n || !unit) return undefined;
  const minutes = Math.round(Number(n) * (unit.toLowerCase().startsWith("h") ? 60 : 1));
  return minutes >= 5 && minutes <= 24 * 60 ? minutes : undefined;
}

/**
 * Spots a time at the end of a to-do as typed: "Gym at 7am", "Call the bank 2:30pm",
 * "Stand-up at 09:15 for 15 min". Returns the time, any length, and the title without those words.
 */
export function parseTime(text: string): (When & { title: string }) | null {
  for (const [re, toTime] of TIMES) {
    const m = text.match(re);
    if (!m || m.index === undefined) continue;
    const time = toTime(m);
    const title = text.slice(0, m.index).trim();
    // The length's two groups are the last two in each pattern.
    const minutes = lengthOf(m[m.length - 2], m[m.length - 1]);
    if (time && title) return { time, minutes, title };
  }
  return null;
}

/**
 * Spots a time and a repeat at the end of what's typed, in either order ("Gym every weekday at
 * 7am", "Gym at 7am every weekday"). Only the kinds asked for are looked for; the title loses the
 * words that were spotted.
 */
export function parseWhen(text: string, look: { time: boolean; repeat: boolean }) {
  let title = text;
  let when: When | null = null;
  let days: number[] | null = null;
  for (let progress = true; progress; ) {
    progress = false;
    if (look.time && !when) {
      const t = parseTime(title);
      if (t) {
        when = { time: t.time, ...(t.minutes ? { minutes: t.minutes } : {}) };
        title = t.title;
        progress = true;
      }
    }
    if (look.repeat && !days) {
      const r = parseRepeat(title);
      if (r) {
        days = r.days;
        title = r.title;
        progress = true;
      }
    }
  }
  return { title, when, days };
}

/** This device's time zone, like "Africa/Lagos", or "" if the browser won't say. */
export function deviceZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/** A link that opens Google Calendar with the to-do filled in, ready to save. */
export function googleCalendarLink(t: Pick<Task, "title" | "day" | "time" | "minutes">, details: string) {
  if (!t.day) return "";
  const q = new URLSearchParams({ action: "TEMPLATE", text: t.title, dates: googleDates({ day: t.day, time: t.time, minutes: t.minutes }), details });
  const zone = deviceZone();
  if (t.time && zone) q.set("ctz", zone);
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Downloads a one-event .ics file for the to-do, which Apple Calendar, Outlook and others open. */
export function downloadIcs(t: Pick<Task, "id" | "title" | "day" | "time" | "minutes">, details: string) {
  if (!t.day) return;
  const body = buildCalendar({
    name: "twodo",
    tz: deviceZone() || undefined,
    events: [{ uid: `${t.id}@twodo`, title: t.title, day: t.day, time: t.time, minutes: t.minutes, description: details, alarm: t.time ? 10 : undefined }],
  });
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${t.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "to-do"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The calendar feed's address on the Convex site, from the deployment's address. */
export function feedUrl(token: string) {
  const site =
    process.env.NEXT_PUBLIC_CONVEX_SITE_URL ?? (process.env.NEXT_PUBLIC_CONVEX_URL ?? "").replace(/\.convex\.cloud\/?$/, ".convex.site");
  return `${site.replace(/\/$/, "")}/calendar/${token}.ics`;
}

/** A new secret for a calendar feed: 32 characters from the browser's cryptographic random numbers. */
export function newFeedToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
