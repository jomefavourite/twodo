/** Small helpers for local calendar dates kept as ISO strings ("2026-11-13"). */

const pad = (n: number) => String(n).padStart(2, "0");

export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d || 1);
};

export const todayIso = () => iso(new Date());

export const addDays = (s: string, n: number) => {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};

/** The Monday of the week that contains `s`. Weeks run Monday to Sunday. */
export const mondayOf = (s: string) => addDays(s, -((fromIso(s).getDay() + 6) % 7));

/** "2026-11" for any day in November 2026. */
export const monthKey = (s: string) => s.slice(0, 7);

export const addMonths = (key: string, n: number) => {
  const d = fromIso(`${key}-01`);
  d.setMonth(d.getMonth() + n);
  return monthKey(iso(d));
};

export const yearOf = (s: string) => Number(s.slice(0, 4));

export const monthKeys = (year: number) => Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`);

export const daysInMonth = (key: string) => {
  const d = fromIso(`${key}-01`);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
};

const fmt = (s: string, o: Intl.DateTimeFormatOptions) => fromIso(s).toLocaleDateString("en-US", o);

/** "Nov 13" */
export const shortDate = (s: string) => fmt(s, { month: "short", day: "numeric" });
/** "Fri, Nov 13" */
export const dayDate = (s: string) => fmt(s, { weekday: "short", month: "short", day: "numeric" });
/** "November" or "Nov" */
export const monthName = (key: string, style: "long" | "short" = "long") => fmt(`${key}-01`, { month: style });

/** "Nov 9 – 15", or "Oct 26 – Nov 1" when the week crosses a month. */
export const weekLabel = (monday: string) => {
  const sun = addDays(monday, 6);
  const sameMonth = monthKey(monday) === monthKey(sun);
  return `${shortDate(monday)} – ${sameMonth ? fromIso(sun).getDate() : shortDate(sun)}`;
};

/** Mondays of every week that has at least one day in the month. */
export const weeksOfMonth = (key: string) => {
  const out: string[] = [];
  let w = mondayOf(`${key}-01`);
  const last = `${key}-${pad(daysInMonth(key))}`;
  while (w <= last) {
    out.push(w);
    w = addDays(w, 7);
  }
  return out;
};

export type Day = {
  id: string;
  short: string;
  two: string;
  letter: string;
  long: string;
  date: string;
};

/** The seven days of the week starting at `monday`. */
export const weekDays = (monday: string): Day[] =>
  Array.from({ length: 7 }, (_, i) => {
    const id = addDays(monday, i);
    const long = fmt(id, { weekday: "long" });
    return { id, short: long.slice(0, 3), two: long.slice(0, 2), letter: long[0], long, date: shortDate(id) };
  });
