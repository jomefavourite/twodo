/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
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
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Write 2 articles", by: "me" });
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

  test("a month holds four goals, and moving swaps priorities", async () => {
    const { ada } = await pair();
    for (const title of ["A", "B", "C", "D", "E"]) await ada.mutation(api.goals.add, { month: "2026-11", title, by: "both" });
    let goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => g.title)).toEqual(["A", "B", "C", "D"]);
    await ada.mutation(api.goals.move, { id: goals[0]._id, dir: 1 });
    goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => g.title)).toEqual(["B", "A", "C", "D"]);
    await ada.mutation(api.goals.remove, { id: goals[0]._id });
    goals = (await load(ada)).goals.sort((a, b) => a.priority - b.priority);
    expect(goals.map((g) => [g.title, g.priority])).toEqual([["A", 1], ["C", 2], ["D", 3]]);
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
