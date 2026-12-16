/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

// Google sign-in can't run here, so the session lookup is replaced: the test identity's
// subject is the user id. Everything below it (boards, tasks, goals, plans) runs for real.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: { auth: { getUserIdentity: () => Promise<{ subject: string } | null> } }) =>
    (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./auth.ts", "!./users.ts"]);

async function setup() {
  const t = convexTest(schema, modules);
  const [ada, tolu, eve] = await t.run(async (ctx) =>
    Promise.all(["Ada Lovelace", "Tolu Ade", "Eve Stranger"].map((name) => ctx.db.insert("users", { name }))),
  );
  return { t, ada: t.withIdentity({ subject: ada }), tolu: t.withIdentity({ subject: tolu }), eve: t.withIdentity({ subject: eve }) };
}

type Caller = Awaited<ReturnType<typeof setup>>["ada"];

/** The board as `who` sees it; fails the test if they are not on one. */
async function load(who: Caller) {
  const view = await who.query(api.boards.get, {});
  if (!view?.board) throw new Error("expected a board");
  return view;
}

const today = "2026-11-19";
const week = "2026-11-16";

describe("boards", () => {
  test("signed out sees nothing; signed in without a board sees no board", async () => {
    const { t, ada } = await setup();
    expect(await t.query(api.boards.get, {})).toBeNull();
    const view = await ada.query(api.boards.get, {});
    expect(view?.me.name).toBe("Ada Lovelace");
    expect(view?.board).toBeNull();
  });

  test("create, join with the key, and a third person is turned away", async () => {
    const { ada, tolu, eve } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    expect(key).toMatch(/^[A-Z]+-\d{4}-[A-Z]+$/);
    // Creating again while still alone hands back the same key.
    expect(await ada.mutation(api.boards.create, {})).toBe(key);

    expect(await tolu.mutation(api.boards.join, { key: "NOPE-0000-KEY" })).toBe("unknown");
    expect(await tolu.mutation(api.boards.join, { key: ` ${key.toLowerCase()} ` })).toBe("ok");
    expect(await eve.mutation(api.boards.join, { key })).toBe("full");

    const view = await ada.query(api.boards.get, {});
    expect(view?.board?.members.map((m) => m.name)).toEqual(["Ada Lovelace", "Tolu Ade"]);
    // The key can't be rerolled once both are in.
    expect(await ada.mutation(api.boards.reroll, {})).toBe(key);
    expect((await eve.query(api.boards.get, {}))?.board).toBeNull();
  });

  test("someone who made their own board can join their partner's and bring everything", async () => {
    const { ada, tolu } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    await ada.mutation(api.tasks.add, { title: "Ada's run", day: today, week });
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Ada's goal", by: "me" });
    await ada.mutation(api.plans.setWord, { year: 2026, word: "Focus" });

    // Tolu started alone before getting Ada's key.
    const tolusKey = await tolu.mutation(api.boards.create, {});
    await tolu.mutation(api.tasks.add, { title: "Tolu's read", day: today, week });
    await tolu.mutation(api.goals.add, { month: "2026-11", title: "Tolu's goal", by: "me" });
    await tolu.mutation(api.plans.setWord, { year: 2026, word: "Calm" });
    await tolu.mutation(api.routines.add, { title: "Stretch", days: [0, 1, 2, 3, 4, 5, 6], start: today });

    expect(await tolu.mutation(api.boards.join, { key, bring: true })).toBe("ok");
    const view = await load(ada);
    expect(view.board.members).toHaveLength(2);
    expect(view.tasks.map((t) => t.title).sort()).toEqual(["Ada's run", "Stretch", "Stretch", "Stretch", "Stretch", "Tolu's read"]);
    expect(view.goals.map((g) => [g.title, g.priority])).toEqual([["Ada's goal", 1], ["Tolu's goal", 2]]);
    expect(view.years.map((y) => y.word)).toEqual(["Focus"]);
    expect(view.routines.map((r) => r.title)).toEqual(["Stretch"]);
    // Tolu's own board is gone, so its key opens nothing now.
    expect(await ada.mutation(api.boards.join, { key: tolusKey })).toBe("unknown");
  });

  test("joining without bringing leaves your old things behind; your own key says so", async () => {
    const { ada, tolu } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    expect(await ada.mutation(api.boards.join, { key })).toBe("own");
    await tolu.mutation(api.boards.create, {});
    await tolu.mutation(api.tasks.add, { title: "Old", day: today, week });
    expect(await tolu.mutation(api.boards.join, { key })).toBe("ok");
    expect((await load(tolu)).tasks).toHaveLength(0);
  });

  test("reroll changes the key while alone", async () => {
    const { ada } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    expect(await ada.mutation(api.boards.reroll, {})).not.toBe(key);
  });
});

describe("shared board", () => {
  async function pair() {
    const s = await setup();
    const key = await s.ada.mutation(api.boards.create, {});
    await s.tolu.mutation(api.boards.join, { key });
    return s;
  }

  test("a task one adds shows up for the other", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.add, { title: "  Morning run  ", day: today, week });
    const seen = await load(tolu);
    expect(seen.tasks).toHaveLength(1);
    expect(seen.tasks[0]).toMatchObject({ title: "Morning run", day: today, done: false });
    expect(seen.tasks[0].by).toBe(seen.board.members[0].id);
  });

  test("you can rename your own to-do; an empty name is ignored", async () => {
    const { ada, eve } = await pair();
    await ada.mutation(api.tasks.add, { title: "Morning run", day: today, week });
    const id = (await load(ada)).tasks[0]._id;
    await ada.mutation(api.tasks.rename, { id, title: "  Evening run ", today });
    expect((await load(ada)).tasks[0].title).toBe("Evening run");
    await ada.mutation(api.tasks.rename, { id, title: "   ", today });
    expect((await load(ada)).tasks[0].title).toBe("Evening run");
    await eve.mutation(api.boards.create, {});
    await expect(eve.mutation(api.tasks.rename, { id, title: "Mine now", today })).rejects.toThrow(/NOT_FOUND/);
  });

  test("outsiders can't touch the board", async () => {
    const { ada, eve } = await pair();
    await ada.mutation(api.tasks.add, { title: "Private", day: today, week });
    const id = (await load(ada)).tasks[0]._id;
    await expect(eve.mutation(api.tasks.toggle, { id, today, doneOn: "Thu, Nov 19" })).rejects.toThrow(/NO_BOARD/);
    // Even on a board of their own, someone else's task is out of reach.
    await eve.mutation(api.boards.create, {});
    await expect(eve.mutation(api.tasks.remove, { id })).rejects.toThrow(/NOT_FOUND/);
  });

  test("ticking the last step finishes the goal and logs a win; unticking takes it back", async () => {
    const { ada, tolu } = await pair();
    // A goal for both, so either of you can tick its steps.
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Write 2 articles", by: "both" });
    let view = await load(ada);
    const goalId = view.goals[0]._id;
    await ada.mutation(api.goals.addStep, { goalId, title: "Article 1" });
    await ada.mutation(api.goals.addStep, { goalId, title: "Article 2" });
    view = await load(ada);
    const [s1, s2] = view.tasks;

    await ada.mutation(api.tasks.toggle, { id: s1._id, today, doneOn: "Thu, Nov 19" });
    view = await load(tolu);
    expect(view.goals[0].doneOn).toBeFalsy();
    expect(view.wins).toHaveLength(0);

    await tolu.mutation(api.tasks.toggle, { id: s2._id, today, doneOn: "Thu, Nov 19" });
    view = await load(ada);
    expect(view.goals[0].doneOn).toBe(today);
    expect(view.wins.map((w) => w.text)).toEqual(["Finished: Write 2 articles"]);

    await ada.mutation(api.tasks.toggle, { id: s2._id, today, doneOn: "Thu, Nov 19" });
    view = await load(ada);
    expect(view.goals[0].doneOn).toBeNull();
    expect(view.wins).toHaveLength(0);
  });

  test("a month holds as many goals as you like, and carrying one into a busy January still works", async () => {
    const { ada } = await pair();
    for (let i = 1; i <= 12; i++) await ada.mutation(api.goals.add, { month: "2027-01", title: `Goal ${i}`, by: "me" });
    let goals = (await load(ada)).goals;
    expect(goals).toHaveLength(12);
    expect(goals.map((g) => g.priority)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

    await ada.mutation(api.goals.add, { month: "2026-12", title: "Unfinished", by: "me" });
    const open = (await load(ada)).goals.find((g) => g.month === "2026-12")!;
    expect(await ada.mutation(api.goals.carry, { id: open._id })).toBe("2027-01");
    goals = (await load(ada)).goals.filter((g) => g.month === "2027-01");
    expect(goals).toHaveLength(13);
    expect(goals.find((g) => g.title === "Unfinished")?.priority).toBe(13);
  });

  test("logging an unplanned to-do saves it done; restoring it makes it an ordinary to-do", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.log, { title: "  Fixed the leaking tap ", day: today, week, doneOn: "Thu, Nov 19" });
    await ada.mutation(api.tasks.log, { title: "   ", day: today, week, doneOn: "Thu, Nov 19" });
    const [t] = (await load(tolu)).tasks;
    expect((await load(tolu)).tasks).toHaveLength(1);
    expect(t).toMatchObject({ title: "Fixed the leaking tap", day: today, week, done: true, doneOn: "Thu, Nov 19", unplanned: true });
    expect(typeof t.seq).toBe("number");

    // Only the person who logged it can change it.
    await expect(tolu.mutation(api.tasks.setDay, { id: t._id, day: null, week })).rejects.toThrow();
    await ada.mutation(api.tasks.setDay, { id: t._id, day: null, week });
    const back = (await load(ada)).tasks[0];
    expect(back).toMatchObject({ done: false, day: null, week });
    expect(back.unplanned).toBeUndefined();
  });

  test("marking a to-do missed unticks it and reopens its goal; ticking or moving it clears missed", async () => {
    const { ada } = await pair();
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Run", by: "me" });
    const goalId = (await load(ada)).goals[0]._id;
    await ada.mutation(api.goals.addStep, { goalId, title: "Run 5k" });
    const id = (await load(ada)).tasks[0]._id;
    await ada.mutation(api.tasks.setDay, { id, day: today, week });
    await ada.mutation(api.tasks.toggle, { id, today, doneOn: "Thu, Nov 19" });
    expect((await load(ada)).goals[0].doneOn).toBe(today);

    await ada.mutation(api.tasks.setMissed, { id, missed: true });
    let view = await load(ada);
    expect(view.tasks[0]).toMatchObject({ missed: true, done: false, doneOn: null });
    expect(view.goals[0].doneOn).toBeNull();
    expect(view.wins).toHaveLength(0);

    await ada.mutation(api.tasks.setMissed, { id, missed: false });
    expect((await load(ada)).tasks[0].missed).toBeUndefined();

    await ada.mutation(api.tasks.setMissed, { id, missed: true });
    await ada.mutation(api.tasks.toggle, { id, today, doneOn: "Thu, Nov 19" });
    view = await load(ada);
    expect(view.tasks[0]).toMatchObject({ done: true });
    expect(view.tasks[0].missed).toBeUndefined();

    await ada.mutation(api.tasks.setMissed, { id, missed: true });
    await ada.mutation(api.tasks.setDay, { id, day: "2026-11-20", week });
    expect((await load(ada)).tasks[0].missed).toBeUndefined();
  });

  test("a day's to-dos keep the order they were dragged into; moving one to another day sends it to the end", async () => {
    const { ada, eve } = await pair();
    for (const title of ["A", "B", "C"]) await ada.mutation(api.tasks.add, { title, day: today, week });
    const [a, b, c] = (await load(ada)).tasks.map((x) => x._id);
    await ada.mutation(api.tasks.reorder, { ids: [c, a, b] });
    const sorted = (ts: { title: string; order?: number; _creationTime: number }[]) =>
      [...ts].sort((x, y) => (x.order ?? x._creationTime) - (y.order ?? y._creationTime)).map((x) => x.title);
    expect(sorted((await load(ada)).tasks)).toEqual(["C", "A", "B"]);

    // A new one goes to the end; one moved away and back loses its place.
    await ada.mutation(api.tasks.add, { title: "D", day: today, week });
    await new Promise((r) => setTimeout(r, 5)); // so the move isn't in the same millisecond as D
    await ada.mutation(api.tasks.setDay, { id: c, day: "2026-11-20", week });
    await ada.mutation(api.tasks.setDay, { id: c, day: today, week });
    expect(sorted((await load(ada)).tasks)).toEqual(["A", "B", "D", "C"]);

    await eve.mutation(api.boards.create, {});
    await expect(eve.mutation(api.tasks.reorder, { ids: [a] })).rejects.toThrow(/NOT_FOUND/);
  });

  test("your partner's own to-do is read-only to you, apart from notes", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.add, { title: "Ada's run", day: today, week });
    await tolu.mutation(api.tasks.add, { title: "Tolu's swim", day: today, week });
    const [mine, theirs] = (await load(ada)).tasks.map((x) => x._id);
    const tries = [
      () => tolu.mutation(api.tasks.toggle, { id: mine, today, doneOn: "Thu, Nov 19" }),
      () => tolu.mutation(api.tasks.setMissed, { id: mine, missed: true }),
      () => tolu.mutation(api.tasks.rename, { id: mine, title: "Mine now", today }),
      () => tolu.mutation(api.tasks.setDay, { id: mine, day: null, week }),
      () => tolu.mutation(api.tasks.remove, { id: mine }),
      () => tolu.mutation(api.tasks.reorder, { ids: [theirs, mine] }),
      () => tolu.mutation(api.tasks.setJoint, { id: mine, joint: true, today }),
    ];
    for (const t of tries) await expect(t()).rejects.toThrow(/NOT_YOURS/);
    // Notes are for both of you.
    await tolu.mutation(api.tasks.addNote, { id: mine, text: "Go Ada!" });
    expect((await load(ada)).tasks[0]).toMatchObject({ title: "Ada's run", done: false, notes: [{ text: "Go Ada!" }] });
  });

  test("a joint to-do can be changed by either of you; only the adder can make it theirs again", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.add, { title: "Date night", day: today, week, joint: true });
    await ada.mutation(api.tasks.add, { title: "Groceries", day: today, week });
    const [date, groceries] = (await load(ada)).tasks.map((x) => x._id);
    await tolu.mutation(api.tasks.toggle, { id: date, today, doneOn: "Thu, Nov 19" });
    await tolu.mutation(api.tasks.rename, { id: date, title: "Dinner out", today });
    expect((await load(ada)).tasks[0]).toMatchObject({ title: "Dinner out", done: true, joint: true });

    await ada.mutation(api.tasks.setJoint, { id: groceries, joint: true, today });
    await tolu.mutation(api.tasks.setMissed, { id: groceries, missed: true });
    await expect(tolu.mutation(api.tasks.setJoint, { id: groceries, joint: false, today })).rejects.toThrow(/NOT_YOURS/);
    await ada.mutation(api.tasks.setJoint, { id: groceries, joint: false, today });
    await expect(tolu.mutation(api.tasks.remove, { id: groceries })).rejects.toThrow(/NOT_YOURS/);
  });

  test("you can delete your own notes but not your partner's", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.add, { title: "Groceries", day: today, week });
    const id = (await load(ada)).tasks[0]._id;
    await ada.mutation(api.tasks.addNote, { id, text: "Milk" });
    await tolu.mutation(api.tasks.addNote, { id, text: "Eggs" });
    await ada.mutation(api.tasks.addNote, { id, text: "Bread" });

    // Tolu's note stays; a stale index (text doesn't match) does nothing.
    await ada.mutation(api.tasks.removeNote, { id, index: 1, text: "Eggs" });
    await ada.mutation(api.tasks.removeNote, { id, index: 0, text: "Bread" });
    expect((await load(ada)).tasks[0].notes.map((n) => n.text)).toEqual(["Milk", "Eggs", "Bread"]);

    await ada.mutation(api.tasks.removeNote, { id, index: 0, text: "Milk" });
    await tolu.mutation(api.tasks.removeNote, { id, index: 0, text: "Eggs" });
    expect((await load(tolu)).tasks[0].notes.map((n) => n.text)).toEqual(["Bread"]);
  });

  test("moving swaps priorities, and deleting closes the gap", async () => {
    const { ada } = await pair();
    for (const title of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) await ada.mutation(api.goals.add, { month: "2026-11", title, by: "both" });
    let goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => g.title)).toEqual(["A", "B", "C", "D", "E", "F", "G", "H", "I"]);
    await ada.mutation(api.goals.move, { id: goals[0]._id, dir: 1 });
    goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => g.title).slice(0, 3)).toEqual(["B", "A", "C"]);
    await ada.mutation(api.goals.remove, { id: goals[0]._id });
    goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => [g.title, g.priority]).slice(0, 3)).toEqual([["A", 1], ["C", 2], ["D", 3]]);
    expect(goals).toHaveLength(8);
  });

  test("the landing page's goal lands with its steps in this week, once", async () => {
    const { ada } = await pair();
    const starter = { month: "2026-11", week, title: "Read 24 books", steps: ["Read 100 pages", "  ", "Pick next month's books"] };
    expect(await ada.mutation(api.goals.start, starter)).toBe(true);
    // Signing up again with the same goal adds nothing.
    expect(await ada.mutation(api.goals.start, starter)).toBe(false);
    const view = await load(ada);
    expect(view.goals.map((g) => [g.title, g.month, g.by])).toEqual([["Read 24 books", "2026-11", view.board.members[0].id]]);
    expect(view.tasks.map((x) => [x.title, x.week, x.day, x.goalId])).toEqual([
      ["Read 100 pages", week, null, view.goals[0]._id],
      ["Pick next month's books", week, null, view.goals[0]._id],
    ]);
  });

  test("goal owner 'pa' resolves to the partner from each side", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Run 3x a week", by: "pa" });
    const view = await load(tolu);
    expect(view.goals[0].by).toBe(view.me.id);
  });

  test("habits, bucket list, year word and reflections", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.plans.setHabit, { month: "2026-11", by: "me", title: "Read 20 pages" });
    await ada.mutation(api.plans.toggleHabitDay, { month: "2026-11", by: "me", day: 3 });
    await ada.mutation(api.plans.toggleHabitDay, { month: "2026-11", by: "me", day: 1 });
    await ada.mutation(api.plans.toggleHabitDay, { month: "2026-11", by: "me", day: 3 });
    await ada.mutation(api.plans.setWord, { year: 2026, word: "Brutal Execution" });
    await ada.mutation(api.plans.setWord, { year: 2026, word: "Focus" });
    await ada.mutation(api.plans.addBucket, { year: 2026, text: "Half marathon", by: "both" });
    await ada.mutation(api.plans.setReflection, { year: 2026, lessons: "Ship small" });

    let view = await load(tolu);
    expect(view.habits).toEqual([expect.objectContaining({ title: "Read 20 pages", days: [1] })]);
    expect(view.years.map((y) => y.word)).toEqual(["Focus"]);
    expect(view.reflections[0]).toMatchObject({ lessons: "Ship small", grateful: ["", "", "", "", ""] });

    await tolu.mutation(api.plans.toggleBucket, { id: view.bucket[0]._id, today });
    view = await load(ada);
    expect(view.bucket[0].done).toBe(true);
    expect(view.wins.map((w) => w.text)).toEqual(["Bucket list: Half marathon"]);
    await ada.mutation(api.plans.removeBucket, { id: view.bucket[0]._id });
    view = await load(ada);
    expect(view.bucket).toHaveLength(0);
    expect(view.wins).toHaveLength(0);
  });

  test("editing a bucket-list item renames it and its win, and can change whose it is", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.plans.addBucket, { year: 2026, text: "Half marathon", by: "both" });
    let view = await load(ada);
    const id = view.bucket[0]._id;
    await tolu.mutation(api.plans.toggleBucket, { id, today });
    const credited = (await load(ada)).wins[0].by;

    await ada.mutation(api.plans.updateBucket, { id, text: "  Full marathon " });
    await ada.mutation(api.plans.updateBucket, { id, text: "   " });
    view = await load(tolu);
    expect(view.bucket[0]).toMatchObject({ text: "Full marathon", by: "both", done: true });
    // Renaming alone keeps the win credited to whoever ticked it.
    expect(view.wins).toEqual([expect.objectContaining({ text: "Bucket list: Full marathon", by: credited })]);

    await ada.mutation(api.plans.updateBucket, { id, by: "me" });
    view = await load(ada);
    expect(view.bucket[0].by).toBe(view.me.id);
    expect(view.wins[0].by).toBe(view.me.id);
  });

  test("carrying a goal copies its open steps into next January", async () => {
    const { ada } = await pair();
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Learn Rust", by: "me" });
    let view = await load(ada);
    const goalId = view.goals[0]._id;
    await ada.mutation(api.goals.addStep, { goalId, title: "Read the book" });
    await ada.mutation(api.goals.addStep, { goalId, title: "Build a CLI" });
    view = await load(ada);
    await ada.mutation(api.tasks.toggle, { id: view.tasks[0]._id, today, doneOn: "Thu, Nov 19" });

    expect(await ada.mutation(api.goals.carry, { id: goalId })).toBe("2027-01");
    view = await load(ada);
    const copy = view.goals.find((g) => g.month === "2027-01")!;
    expect(view.tasks.filter((t) => t.goalId === copy._id).map((t) => t.title)).toEqual(["Build a CLI"]);
  });
});

describe("repeating to-dos", () => {
  // `today` is Thursday 2026-11-19 in the week of Monday 2026-11-16.
  const nextWeek = "2026-11-23";
  const days = (tasks: { day: string | null; routineId?: unknown }[]) =>
    tasks.filter((t) => t.routineId).map((t) => t.day).sort();

  async function board() {
    const s = await setup();
    const key = await s.ada.mutation(api.boards.create, {});
    await s.tolu.mutation(api.boards.join, { key });
    return s;
  }

  test("every day makes a copy for each day from the start, a week at a time, never twice", async () => {
    const { ada, tolu } = await board();
    await ada.mutation(api.routines.add, { title: " Read ", days: [0, 1, 2, 3, 4, 5, 6], start: today });
    expect(days((await load(ada)).tasks)).toEqual(["2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);

    await ada.mutation(api.routines.fillWeek, { week: nextWeek, today });
    await tolu.mutation(api.routines.fillWeek, { week: nextWeek, today });
    await ada.mutation(api.routines.fillWeek, { week, today });
    const view = await load(tolu);
    expect(days(view.tasks)).toHaveLength(11);
    expect(view.tasks.every((t) => t.title === "Read" && t.by === view.board.members[0].id)).toBe(true);
    expect(view.routines).toHaveLength(1);

    // Weeks already gone by are left alone.
    await ada.mutation(api.routines.fillWeek, { week: "2026-11-09", today });
    expect(days((await load(ada)).tasks)).toHaveLength(11);
  });

  test("weekdays only lands on Monday to Friday", async () => {
    const { ada } = await board();
    await ada.mutation(api.routines.add, { title: "Stand-up", days: [0, 1, 2, 3, 4], start: today });
    await ada.mutation(api.routines.fillWeek, { week: nextWeek, today });
    expect(days((await load(ada)).tasks)).toEqual(["2026-11-19", "2026-11-20", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"]);
  });

  test("deleting or moving one day's copy skips that day only", async () => {
    const { ada } = await board();
    await ada.mutation(api.routines.add, { title: "Read", days: [0, 1, 2, 3, 4, 5, 6], start: today });
    let tasks = (await load(ada)).tasks;
    await ada.mutation(api.tasks.remove, { id: tasks.find((t) => t.day === "2026-11-20")!._id });
    await ada.mutation(api.tasks.setDay, { id: tasks.find((t) => t.day === "2026-11-21")!._id, day: null, week });
    await ada.mutation(api.routines.fillWeek, { week, today });
    tasks = (await load(ada)).tasks;
    expect(days(tasks)).toEqual([null, "2026-11-19", "2026-11-22"].sort());
  });

  test("changing the days drops open copies on old days and adds new ones; stopping keeps ticked ones", async () => {
    const { ada } = await board();
    const id = (await ada.mutation(api.routines.add, { title: "Gym", days: [3, 4], start: today }))!;
    const thursday = (await load(ada)).tasks.find((t) => t.day === today)!;
    await ada.mutation(api.tasks.toggle, { id: thursday._id, today, doneOn: "Thu, Nov 19" });

    await ada.mutation(api.routines.setDays, { id, days: [5, 6], today });
    // Thursday was already ticked, so it stays; Friday goes; the weekend arrives.
    expect(days((await load(ada)).tasks)).toEqual(["2026-11-19", "2026-11-21", "2026-11-22"]);

    await ada.mutation(api.routines.stop, { id, today });
    const view = await load(ada);
    expect(view.routines).toHaveLength(0);
    expect(view.tasks.map((t) => [t.day, t.done])).toEqual([[today, true]]);
  });

  test("renaming one day's copy renames the routine and its open days from today; ticked ones keep their name", async () => {
    const { ada } = await board();
    await ada.mutation(api.routines.add, { title: "Read", days: [0, 1, 2, 3, 4, 5, 6], start: today });
    let tasks = (await load(ada)).tasks;
    await ada.mutation(api.tasks.toggle, { id: tasks.find((t) => t.day === today)!._id, today, doneOn: "Thu, Nov 19" });
    await ada.mutation(api.tasks.rename, { id: tasks.find((t) => t.day === "2026-11-21")!._id, title: "Read 20 pages", today });
    await ada.mutation(api.routines.fillWeek, { week: nextWeek, today });

    const view = await load(ada);
    expect(view.routines[0].title).toBe("Read 20 pages");
    tasks = view.tasks;
    expect(tasks.find((t) => t.day === today)!.title).toBe("Read");
    expect(tasks.filter((t) => t.day !== today).every((t) => t.title === "Read 20 pages")).toBe(true);
    expect(tasks.filter((t) => t.day! > "2026-11-22")).toHaveLength(7);
  });

  test("a note on one day of a repeating to-do shows on that day and later ones, and stays when it stops", async () => {
    const { ada, tolu } = await board();
    await ada.mutation(api.routines.add, { title: "Read", days: [0, 1, 2, 3, 4, 5, 6], start: today });
    let view = await load(ada);
    const copy = (day: string) => view.tasks.find((t) => t.day === day)!;
    await tolu.mutation(api.tasks.addNote, { id: copy("2026-11-20")._id, text: "Chapter 3 next" });
    view = await load(ada);
    expect(view.routines[0].notes?.map((n) => [n.text, n.day])).toEqual([["Chapter 3 next", "2026-11-20"]]);
    // The partner can't change how it repeats.
    await expect(tolu.mutation(api.routines.stop, { id: view.routines[0]._id, today })).rejects.toThrow(/NOT_YOURS/);

    // Tick Friday, then stop from Saturday: Thursday (before the note) and Friday stay; Friday keeps the note.
    await ada.mutation(api.tasks.toggle, { id: copy("2026-11-20")._id, today, doneOn: "Fri, Nov 20" });
    await ada.mutation(api.routines.stop, { id: view.routines[0]._id, today: "2026-11-21" });
    view = await load(ada);
    expect(view.tasks.map((t) => [t.day, t.notes.map((n) => n.text)])).toEqual([
      ["2026-11-19", []],
      ["2026-11-20", ["Chapter 3 next"]],
    ]);
  });

  test("a joint repeating to-do makes joint copies either of you can change", async () => {
    const { ada, tolu } = await board();
    await ada.mutation(api.routines.add, { title: "Walk together", days: [3, 4], start: today, joint: true });
    const view = await load(tolu);
    expect(view.tasks.every((t) => t.joint)).toBe(true);
    await tolu.mutation(api.tasks.toggle, { id: view.tasks[0]._id, today, doneOn: "Thu, Nov 19" });
    await tolu.mutation(api.routines.setDays, { id: view.routines[0]._id, days: [3], today });
    expect((await load(ada)).routines[0].days).toEqual([3]);
  });

  test("no days is refused, and outsiders can't touch someone's routine", async () => {
    const { ada, eve } = await board();
    await expect(ada.mutation(api.routines.add, { title: "Nothing", days: [], start: today })).rejects.toThrow(/NO_DAYS/);
    const id = (await ada.mutation(api.routines.add, { title: "Read", days: [0], start: today }))!;
    await eve.mutation(api.boards.create, {});
    await expect(eve.mutation(api.routines.stop, { id, today })).rejects.toThrow(/NOT_FOUND/);
  });
});

describe("profile", () => {
  test("a chosen name is what both see; empty goes back to the Google name", async () => {
    const { ada, tolu } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    await tolu.mutation(api.boards.join, { key });

    await ada.mutation(api.profile.setName, { name: "  Ada   L.  " });
    expect((await load(ada)).me.displayName).toBe("Ada L.");
    expect((await load(tolu)).board.members.find((m) => m.name === "Ada Lovelace")?.displayName).toBe("Ada L.");

    await ada.mutation(api.profile.setName, { name: "x".repeat(60) });
    expect((await load(ada)).me.displayName).toHaveLength(40);

    await ada.mutation(api.profile.setName, { name: "   " });
    expect((await load(ada)).me.displayName).toBe("");
  });

  test("a photo shows for both; a new one replaces and deletes the old; only images are kept", async () => {
    const { t, ada, tolu } = await setup();
    const key = await ada.mutation(api.boards.create, {});
    await tolu.mutation(api.boards.join, { key });
    const store = (type: string) => t.run((ctx) => ctx.storage.store(new Blob(["x"], { type })));
    const exists = (id: Id<"_storage">) => t.run(async (ctx) => !!(await ctx.db.system.get("_storage", id)));

    const first = await store("image/jpeg");
    expect(await ada.mutation(api.profile.setPhoto, { storageId: first })).toBe("ok");
    expect((await load(ada)).me.photo).not.toBe("");
    expect((await load(tolu)).board.members.find((m) => m.name === "Ada Lovelace")?.photo).not.toBe("");

    const second = await store("image/png");
    await ada.mutation(api.profile.setPhoto, { storageId: second });
    expect(await exists(first)).toBe(false);

    const notAPhoto = await store("application/pdf");
    expect(await ada.mutation(api.profile.setPhoto, { storageId: notAPhoto })).toBe("bad");
    expect(await exists(notAPhoto)).toBe(false);
    expect(await exists(second)).toBe(true);

    await ada.mutation(api.profile.removePhoto, {});
    expect((await load(ada)).me.photo).toBe("");
    expect(await exists(second)).toBe(false);
  });
});

describe("push notifications", () => {
  async function pair() {
    const s = await setup();
    const key = await s.ada.mutation(api.boards.create, {});
    await s.tolu.mutation(api.boards.join, { key });
    return s;
  }
  const sub = { endpoint: "https://push.example/abc", p256dh: "p", auth: "a" };

  test("a device subscribes and unsubscribes; turning a kind off means no devices for it", async () => {
    const { t, tolu, eve } = await pair();
    await tolu.mutation(api.push.subscribe, sub);
    const settings = await tolu.query(api.push.settings, {});
    expect(settings).toMatchObject({ notify: { added: true, done: true }, endpoints: [sub.endpoint] });
    const toluId = (await load(tolu)).me.id;
    expect(await t.query(internal.push.targets, { userId: toluId, kind: "done" })).toHaveLength(1);

    await tolu.mutation(api.push.setNotify, { kind: "done", on: false });
    expect(await t.query(internal.push.targets, { userId: toluId, kind: "done" })).toHaveLength(0);
    expect(await t.query(internal.push.targets, { userId: toluId, kind: "added" })).toHaveLength(1);

    // Someone else can't take another's device off.
    await eve.mutation(api.push.unsubscribe, { endpoint: sub.endpoint });
    expect((await tolu.query(api.push.settings, {}))?.endpoints).toEqual([sub.endpoint]);
    await tolu.mutation(api.push.unsubscribe, { endpoint: sub.endpoint });
    expect((await tolu.query(api.push.settings, {}))?.endpoints).toEqual([]);
  });

  test("adding and finishing a to-do schedules a push to the partner, once keys are set", async () => {
    const { t, ada, tolu } = await pair();
    const scheduled = () => t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
    await ada.mutation(api.tasks.add, { title: "Before setup", day: today, week });
    expect(await scheduled()).toHaveLength(0);

    vi.useFakeTimers();
    vi.stubEnv("VAPID_PRIVATE_KEY", "test");
    try {
      await ada.mutation(api.tasks.add, { title: "Run", day: today, week, joint: true });
      const id = (await load(ada)).tasks[1]._id;
      await tolu.mutation(api.tasks.toggle, { id, today, doneOn: "Thu, Nov 19" });
      // Unticking sends nothing.
      await tolu.mutation(api.tasks.toggle, { id, today, doneOn: "Thu, Nov 19" });
      const jobs = (await scheduled()).map((j) => j.args[0] as { to: string; title: string; body: string });
      const [adaId, toluId] = (await load(ada)).board.members.map((x) => x.id);
      expect(jobs).toEqual([
        { to: toluId, kind: "added", title: "Ada added a joint to-do", body: "Run" },
        { to: adaId, kind: "done", title: "Tolu finished a joint to-do", body: "✓ Run" },
      ]);
    } finally {
      vi.unstubAllEnvs();
      vi.useRealTimers();
    }
  });
});
