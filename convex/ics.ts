/*
 * Builds an iCalendar file (RFC 5545) from to-dos and goal deadlines, for the calendar feed
 * (calendar.ts) and for adding one to-do to a calendar from the app. No database access here, so
 * the app can use it too.
 */

/** One thing to put on a calendar. `day` is an ISO date; with `time` ("09:30") it is timed, else all-day. */
export type CalEvent = {
  uid: string;
  title: string;
  day: string;
  time?: string;
  minutes?: number;
  description?: string;
  /** Remind this many minutes before a timed event. */
  alarm?: number;
};

/** How long a timed to-do runs when no length was set. */
export const DEFAULT_MINUTES = 30;

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** "20261216" */
const dateStamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
/** "20261216T093000Z" */
const utcStamp = (d: Date) => `${dateStamp(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
/** "20261216T093000": a wall-clock time with no zone, from a Date whose UTC fields hold it. */
const wallStamp = (d: Date) => `${dateStamp(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`;

/** The wall-clock time `day` `time` as a Date whose UTC fields hold it (no zone applied). */
const wall = (day: string, time = "00:00") => {
  const [y, m, d] = day.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, min));
};

/** How far `tz` is ahead of UTC at the instant `ms`, in milliseconds. Throws for an unknown zone. */
function offsetAt(ms: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/**
 * The instant a wall-clock time in `tz` happens, so the calendar shows it at the right hour wherever
 * it's opened. Null when the zone isn't known here; the caller then leaves the time floating.
 */
export function zonedToUtc(day: string, time: string, tz: string): Date | null {
  try {
    const guess = wall(day, time).getTime();
    // Twice, so a time near a daylight-saving change uses the offset in force at that time.
    const first = guess - offsetAt(guess, tz);
    return new Date(guess - offsetAt(first, tz));
  } catch {
    return null;
  }
}

/** Escapes text for a property value. */
const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line at 75 bytes, as the standard asks, without splitting a character. */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    // Continuation lines start with a space, which counts toward their 75.
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** The lines of one event. `tz` places timed events; without a usable one their times float. */
function eventLines(e: CalEvent, tz: string | undefined, now: Date) {
  const lines = [`UID:${e.uid}`, `DTSTAMP:${utcStamp(now)}`];
  if (e.time) {
    const minutes = e.minutes ?? DEFAULT_MINUTES;
    const start = tz ? zonedToUtc(e.day, e.time, tz) : null;
    if (start) {
      lines.push(`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(new Date(start.getTime() + minutes * 60_000))}`);
    } else {
      const from = wall(e.day, e.time);
      lines.push(`DTSTART:${wallStamp(from)}`, `DTEND:${wallStamp(new Date(from.getTime() + minutes * 60_000))}`);
    }
  } else {
    const from = wall(e.day);
    lines.push(`DTSTART;VALUE=DATE:${dateStamp(from)}`, `DTEND;VALUE=DATE:${dateStamp(new Date(from.getTime() + 86_400_000))}`);
    // An all-day to-do shouldn't show you as busy the whole day.
    lines.push("TRANSP:TRANSPARENT");
  }
  lines.push(`SUMMARY:${text(e.title)}`);
  if (e.description) lines.push(`DESCRIPTION:${text(e.description)}`);
  if (e.time && e.alarm !== undefined) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(e.title)}`, `TRIGGER:-PT${e.alarm}M`, "END:VALARM");
  }
  return ["BEGIN:VEVENT", ...lines, "END:VEVENT"];
}

/** A whole calendar file. `name` is what calendar apps call it; `tz` is the zone the times are in. */
export function buildCalendar({ name, tz, events, now = new Date() }: { name: string; tz?: string; events: CalEvent[]; now?: Date }) {
  const head = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//twodo//twodo calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${text(name)}`,
    ...(tz ? [`X-WR-TIMEZONE:${tz}`] : []),
    // Asks calendar apps to check for changes hourly (most decide for themselves).
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  const lines = [...head, ...events.flatMap((e) => eventLines(e, tz, now)), "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** The `dates` of a Google Calendar link: "20261216T090000/20261216T093000", or two days for an all-day one. */
export function googleDates(e: Pick<CalEvent, "day" | "time" | "minutes">) {
  if (!e.time) {
    const from = wall(e.day);
    return `${dateStamp(from)}/${dateStamp(new Date(from.getTime() + 86_400_000))}`;
  }
  const from = wall(e.day, e.time);
  const to = new Date(from.getTime() + (e.minutes ?? DEFAULT_MINUTES) * 60_000);
  return `${wallStamp(from)}/${wallStamp(to)}`;
}
