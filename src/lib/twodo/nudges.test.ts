import { describe, expect, test } from "vitest";
import type { Task } from "./data";
import { goalNudges, type NudgeGoal } from "./nudges";

const today = "2026-12-04"; // a Friday
const week = "2026-11-30";

const step = (id: string, over: Partial<Task> = {}): Task => ({ id, title: id, day: null, week: null, done: false, by: "me", goalId: "g", ...over });
const goal = (steps: Task[], over: Partial<NudgeGoal> = {}): NudgeGoal => ({
  id: "g", month: "2026-12", title: "Run 10k", by: "me", priority: 1, steps,
  pct: steps.length ? Math.round((steps.filter((s) => s.done).length / steps.length) * 100) : 0, finished: false, ...over,
});

describe("goal nudges", () => {
  test("a missed step comes first and can move to today or tomorrow", () => {
    const [n] = goalNudges([goal([step("Run 5k", { day: "2026-12-02", week })])], today, week);
    expect(n.kind).toBe("missed");
    expect(n.text).toBe("“Run 5k” was planned for Wednesday");
    expect(n.actions.map((a) => a.label)).toEqual(["Do it today", "Tomorrow"]);
  });

  test("a goal ending soon says how long is left and offers the next step", () => {
    const [n] = goalNudges([goal([step("a", { done: true, week }), step("b")], { end: "2026-12-07" })], today, week);
    expect(n).toMatchObject({ kind: "deadline", text: "Run 10k ends in 3 days", detail: "50% done, 1 step to go. Next: b." });
  });

  test("nothing this week suggests the next unscheduled step", () => {
    const [n] = goalNudges([goal([step("Long run")])], today, week);
    expect(n).toMatchObject({ kind: "unplanned", detail: "Next step: Long run." });
    expect(n.actions[0]).toMatchObject({ kind: "day", stepId: "Long run", day: today });
  });

  test("a step ticked this week turns 'nothing planned' into 'keep it going'", () => {
    const [n] = goalNudges([goal([step("Read 30 pages", { week, day: today, done: true }), step("Pick next book")])], today, week);
    expect(n).toMatchObject({ kind: "unplanned", text: "Keep Run 10k going", detail: "Next step: Pick next book." });
  });

  test("a step floating in this week's list asks for a day", () => {
    const [n] = goalNudges([goal([step("Buy socks", { week })])], today, week);
    expect(n.kind).toBe("unscheduled");
  });

  test("a goal already moving today, finished goals and empty goals", () => {
    expect(goalNudges([goal([step("a", { week, day: today }), step("b", { week })])], today, week)).toEqual([]);
    expect(goalNudges([goal([step("a")], { finished: true })], today, week)).toEqual([]);
    expect(goalNudges([goal([])], today, week)[0]).toMatchObject({ kind: "empty", actions: [{ kind: "open", month: "2026-12" }] });
  });

  test("on Sunday there is no tomorrow inside the week", () => {
    const [n] = goalNudges([goal([step("x")])], "2026-12-06", week);
    expect(n.actions.map((a) => a.label)).toEqual(["Do it today"]);
  });
});
