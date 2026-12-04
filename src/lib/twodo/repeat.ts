import { fromIso } from "./dates";

/*
 * Repeating to-dos: which days of the week they come back on (0 is Monday, 6 is Sunday), how that
 * reads in words, and spotting a repeat in what someone types ("Read every day").
 */

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [0, 1, 2, 3, 4];
export const WEEKENDS = [5, 6];

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

/** The day of the week of an ISO date, 0 for Monday through 6 for Sunday. */
export const weekdayIndex = (day: string) => (fromIso(day).getDay() + 6) % 7;

const same = (a: number[], b: number[]) => a.length === b.length && a.every((d, i) => d === b[i]);
export const sortDays = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

/** "Every day", "Weekdays", "Weekends", "Every Monday" or "Mon, Wed, Fri". */
export function repeatLabel(days: number[]) {
  const d = sortDays(days);
  if (same(d, EVERY_DAY)) return "Every day";
  if (same(d, WEEKDAYS)) return "Weekdays";
  if (same(d, WEEKENDS)) return "Weekends";
  if (d.length === 1) return `Every ${DAY_NAMES[d[0]]}`;
  return d.map((i) => DAY_SHORT[i]).join(", ");
}

/** The same, inside a sentence: "every day", "on weekdays", "every Monday", "on Mon, Wed, Fri". */
export function repeatPhrase(days: number[]) {
  const label = repeatLabel(days);
  if (label.startsWith("Every")) return `every ${label.slice(6)}`;
  return `on ${label === "Weekdays" || label === "Weekends" ? label.toLowerCase() : label}`;
}

const DAY_WORDS: [RegExp, number][] = [
  [/^mon(day)?s?$/, 0],
  [/^tue(s|sday)?s?$/, 1],
  [/^wed(nesday)?s?$/, 2],
  [/^thu(r|rs|rsday)?s?$/, 3],
  [/^fri(day)?s?$/, 4],
  [/^sat(urday)?s?$/, 5],
  [/^sun(day)?s?$/, 6],
];
const dayOf = (word: string) => DAY_WORDS.find(([re]) => re.test(word.toLowerCase()))?.[1];
const DAY = "(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day)?s?|(?:tues|wednes|thurs|satur)days?";

// Each pattern is matched against the end of the text, so "Read every day" keeps "Read" as its title.
const PATTERNS: [RegExp, (m: RegExpMatchArray) => number[] | null][] = [
  [/\s*(?:,|-)?\s*\b(?:every\s*day|each\s+day|daily)\s*$/i, () => EVERY_DAY],
  [/\s*(?:,|-)?\s*\b(?:every\s+weekday|(?:on\s+)?weekdays)\s*$/i, () => WEEKDAYS],
  [/\s*(?:,|-)?\s*\b(?:every\s+weekend|(?:on\s+)?weekends)\s*$/i, () => WEEKENDS],
  [
    new RegExp(`\\s*(?:,|-)?\\s*\\bevery\\s+((?:${DAY})(?:\\s*(?:,|and|&)\\s*(?:${DAY}))*)\\s*$`, "i"),
    (m) => {
      const days = m[1].split(/\s*(?:,|and|&)\s*/i).map(dayOf);
      return days.every((d) => d !== undefined) ? sortDays(days as number[]) : null;
    },
  ],
  // "Gym on Mondays and Thursdays": plural days, without "every". A single "on Monday" is a one-off.
  [
    new RegExp(`\\s*(?:,|-)?\\s*\\b(?:on\\s+)?((?:${DAY})s(?:\\s*(?:,|and|&)\\s*(?:${DAY})s)*)\\s*$`, "i"),
    (m) => {
      const days = m[1].split(/\s*(?:,|and|&)\s*/i).map(dayOf);
      return days.every((d) => d !== undefined) ? sortDays(days as number[]) : null;
    },
  ],
];

/**
 * Spots a repeat at the end of a to-do as typed: "Read every day", "Gym every Mon and Thu",
 * "Stand-up weekdays". Returns the days and the title without those words, or null.
 */
export function parseRepeat(text: string): { days: number[]; title: string } | null {
  for (const [re, toDays] of PATTERNS) {
    const m = text.match(re);
    if (!m || m.index === undefined) continue;
    const days = toDays(m);
    const title = text.slice(0, m.index).trim();
    if (days && title) return { days, title };
  }
  return null;
}
