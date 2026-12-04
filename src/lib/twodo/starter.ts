/**
 * The goal a visitor picks on the landing page, kept in the browser across the Google sign-in
 * round trip, then added to their board once they have one.
 */
export type Starter = { title: string; steps: string[] };

const KEY = "twodo-starter-goal";

export function saveStarter(s: Starter) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage can be off (private mode); the visitor simply starts with an empty board.
  }
}

/** Reads and forgets the saved goal, so it is only ever added once. */
export function takeStarter(): Starter | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    const { title, steps } = v as Record<string, unknown>;
    if (typeof title !== "string" || !title.trim() || !Array.isArray(steps)) return null;
    return { title, steps: steps.filter((x): x is string => typeof x === "string").slice(0, 5) };
  } catch {
    return null;
  }
}
