/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { reminderText } from "./reminders";

// As in board.test.ts: the test identity's subject is the user id.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: { auth: { getUserIdentity: () => Promise<{ subject: string } | null> } }) =>
    (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./auth.ts", "!./users.ts"]);

const today = "2026-11-19";
const week = "2026-11-16";
/** Lagos is UTC+1 all year: 13:20 there is 12:20 UTC. */
const at = (utc: string) => vi.setSystemTime(new Date(`${today}T${utc}:00Z`));

async function pair() {
  const t = convexTest(schema, modules);
  const [a, b] = await t.run(async (ctx) => Promise.all(["Ada Lovelace", "Tolu Ade"].map((name) => ctx.db.insert("users", { name }))));
  const ada = t.withIdentity({ subject: a });
  const tolu = t.withIdentity({ subject: b });
  const key = await ada.mutation(api.boards.create, {});
  await tolu.mutation(api.boards.join, { key });
  await ada.mutation(api.profile.setZone, { tz: "Africa/Lagos" });
  await tolu.mutation(api.profile.setZone, { tz: "Africa/Lagos" });
  /** Runs the cron once and returns the reminders it sent, as "who: title | body". */
  const tick = async () => {
    const before = await sent();
    await t.mutation(internal.reminders.tick, {});
    return (await sent()).slice(before.length);
  };
  const sent = async () => {
    const jobs = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
    return jobs
      .map((j) => j.args[0] as { to: string; kind: string; title: string; body: string })
      .filter((p) => p?.kind === "remind")
      .map((p) => `${p.to === a ? "ada" : "tolu"}: ${p.title} | ${p.body}`);
  };
  return { t, ada, tolu, tick };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("12:00");
  process.env.VAPID_PRIVATE_KEY = "test";
});
afterEach(() => {
  vi.useRealTimers();
  delete process.env.VAPID_PRIVATE_KEY;
});

describe("reminders before timed to-dos", () => {
  test("one comes 10 minutes before, once, only to whose to-do it is", async () => {
    const { ada, tick } = await pair();
    await ada.mutation(api.tasks.add, { title: "Gym", day: today, week, time: "13:20", minutes: 60 });
    expect(await tick()).toEqual([]);
    at("12:10");
    expect(await tick()).toEqual(["ada: ⏰ Gym | In 10 min · 1:20 PM · for 1 hr"]);
    at("12:11");
    expect(await tick()).toEqual([]);
  });

  test("a joint to-do reminds both of you, each at your own lead; off means none", async () => {
    const { ada, tolu, tick } = await pair();
    await tolu.mutation(api.push.setLead, { minutes: 30 });
    await ada.mutation(api.tasks.add, { title: "Date night", day: today, week, time: "19:00", joint: true });
    at("17:30");
    expect(await tick()).toEqual(["tolu: ⏰ Date night | In 30 min · 7:00 PM · joint"]);
    at("17:50");
    expect(await tick()).toEqual(["ada: ⏰ Date night | In 10 min · 7:00 PM · joint"]);

    await ada.mutation(api.push.setNotify, { kind: "remind", on: false });
    await ada.mutation(api.tasks.add, { title: "Call mum", day: today, week, time: "19:30", joint: true });
    at("18:20");
    expect(await tick()).toEqual([]);
    await expect(ada.mutation(api.push.setLead, { minutes: 7 })).rejects.toThrow(/BAD_LEAD/);
  });

  test("a new time gets a new reminder; done, late or zone-less ones get none", async () => {
    const { t, ada, tick } = await pair();
    await ada.mutation(api.tasks.add, { title: "Read", day: today, week, time: "13:20" });
    at("12:10");
    expect(await tick()).toHaveLength(1);
    const [read] = (await ada.query(api.boards.get, {}))!.tasks!;
    await ada.mutation(api.tasks.setTime, { id: read._id, time: "14:00", today });
    at("12:50");
    expect(await tick()).toEqual(["ada: ⏰ Read | In 10 min · 2:00 PM"]);

    await ada.mutation(api.tasks.add, { title: "Done", day: today, week, time: "15:00" });
    const done = (await ada.query(api.boards.get, {}))!.tasks!.find((x) => x.title === "Done")!;
    await ada.mutation(api.tasks.toggle, { id: done._id, today, doneOn: "Thu, Nov 19" });
    await ada.mutation(api.tasks.add, { title: "Missed it", day: today, week, time: "14:10" });
    at("13:50");
    expect(await tick()).toEqual([]);

    await t.run(async (ctx) => {
      for (const u of await ctx.db.query("users").collect()) await ctx.db.patch("users", u._id, { tz: undefined });
    });
    await ada.mutation(api.tasks.add, { title: "No zone", day: today, week, time: "15:10" });
    at("14:00");
    expect(await tick()).toEqual([]);
  });

  test("the settings say reminders are on, 10 minutes before, until changed", async () => {
    const { ada } = await pair();
    expect(await ada.query(api.push.settings, {})).toMatchObject({ notify: { added: true, done: true, remind: true }, lead: 10 });
    await ada.mutation(api.push.setLead, { minutes: 0 });
    expect(await ada.query(api.push.settings, {})).toMatchObject({ lead: 0 });
  });

  test("the words", () => {
    expect(reminderText({ title: "Gym", time: "07:00", minutes: 90 }, 0).body).toBe("Starting now · 7:00 AM · for 1 hr 30 min");
    expect(reminderText({ title: "Gym", time: "00:05" }, 60).body).toBe("In 1 hr · 12:05 AM");
  });
});
