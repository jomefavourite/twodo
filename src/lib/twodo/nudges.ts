import type { Goal, Owner, Task } from "./data";
import { addDays, fromIso } from "./dates";

/**
 * Smart reminders: for each goal this month, the one thing most worth doing about it right now,
 * with a one-tap action. Pure, so it can be tested and reused by any screen.
 */

export type NudgeKind = "missed" | "deadline" | "unplanned" | "unscheduled" | "empty";

export type NudgeAction =
  | { label: string; kind: "day"; stepId: string; day: string }
  | { label: string; kind: "open"; month: string };

export type Nudge = {
  key: string;
  kind: NudgeKind;
  goalId: string;
  goalTitle: string;
  by: Owner;
  pct: number;
  /** One line saying what's up. */
  text: string;
  /** Why it matters, or what the next step is. */
  detail: string;
  actions: NudgeAction[];
};

export type NudgeGoal = Goal & { steps: Task[]; pct: number; finished: boolean };

const RANK: Record<NudgeKind, number> = { missed: 0, deadline: 1, unplanned: 2, unscheduled: 3, empty: 4 };

const daysBetween = (a: string, b: string) => Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 86_400_000);
const weekday = (day: string) => fromIso(day).toLocaleDateString("en-US", { weekday: "long" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Nudges for `goals`, most urgent first, at most one per goal.
 * `today` is an ISO date and `thisWeek` its Monday.
 */
export function goalNudges(goals: NudgeGoal[], today: string, thisWeek: string): Nudge[] {
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(thisWeek, 6);
  const out: Nudge[] = [];

  for (const g of goals) {
    if (g.finished) continue;
    const open = g.steps.filter((t) => !t.done);
    const base = { goalId: g.id, goalTitle: g.title, by: g.by, pct: g.pct };
    const today_ = (stepId: string): NudgeAction => ({ label: "Do it today", kind: "day", stepId, day: today });
    const tomorrow_ = (stepId: string): NudgeAction | null =>
      tomorrow <= weekEnd ? { label: "Tomorrow", kind: "day", stepId, day: tomorrow } : null;
    const both = (stepId: string) => [today_(stepId), tomorrow_(stepId)].filter((a): a is NudgeAction => !!a);

    // A step planned for an earlier day that didn't get done.
    const missed = open.find((t) => t.day && t.day < today);
    if (missed) {
      out.push({
        ...base,
        key: `missed-${missed.id}`,
        kind: "missed",
        text: `“${missed.title}” was planned for ${weekday(missed.day!)}`,
        detail: `It's a step towards ${g.title}. Give it another go.`,
        actions: both(missed.id),
      });
      continue;
    }

    // A goal that is nearly out of time.
    const left = g.end ? daysBetween(today, g.end) : null;
    const next = open.find((t) => t.day !== today) ?? null;
    if (left !== null && left >= 0 && left <= 7 && open.length > 0) {
      out.push({
        ...base,
        key: `deadline-${g.id}`,
        kind: "deadline",
        text: `${g.title} ends ${left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}`,
        detail: `${g.pct}% done, ${plural(open.length, "step")} to go.${next ? ` Next: ${next.title}.` : ""}`,
        actions: next ? both(next.id) : [],
      });
      continue;
    }

    if (g.steps.length === 0) {
      out.push({
        ...base,
        key: `empty-${g.id}`,
        kind: "empty",
        text: `${g.title} has no steps yet`,
        detail: "Break it into small steps so it shows up in your days.",
        actions: [{ label: "Add steps", kind: "open", month: g.month }],
      });
      continue;
    }

    const thisWeeks = open.filter((t) => t.week === thisWeek);
    // Nothing left for this goal this week: suggest its next step from the planner. If a step was
    // already ticked this week, it's momentum to keep rather than a gap to fill.
    if (thisWeeks.length === 0 && open.length > 0) {
      const step = open.find((t) => !t.week || t.week < thisWeek) ?? open[0];
      const moving = g.steps.some((t) => t.done && t.week === thisWeek);
      out.push({
        ...base,
        key: `unplanned-${g.id}`,
        kind: "unplanned",
        text: moving ? `Keep ${g.title} going` : `Nothing planned for ${g.title} this week`,
        detail: `Next step: ${step.title}.`,
        actions: both(step.id),
      });
      continue;
    }

    // In this week's list but on no day yet, and nothing for this goal today.
    const floating = thisWeeks.find((t) => !t.day);
    if (floating && !thisWeeks.some((t) => t.day === today)) {
      out.push({
        ...base,
        key: `unscheduled-${floating.id}`,
        kind: "unscheduled",
        text: `“${floating.title}” has no day yet`,
        detail: `Pick one so ${g.title} keeps moving.`,
        actions: both(floating.id),
      });
    }
  }

  return out.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
}
