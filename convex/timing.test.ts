/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

// As in board.test.ts: the test identity's subject is the user id.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: { auth: { getUserIdentity: () => Promise<{ subject: string } | null> } }) =>
    (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./auth.ts", "!./users.ts"]);

const today = "2026-11-19";
const week = "2026-11-16";
const TOKEN = "abcdefghijklmnopqrstuvwxyz012345";

async function pair() {
  const t = convexTest(schema, modules);
  const [a, b] = await t.run(async (ctx) => Promise.all(["Ada Lovelace", "Tolu Ade"].map((name) => ctx.db.insert("users", { name }))));
  const ada = t.withIdentity({ subject: a });
  const tolu = t.withIdentity({ subject: b });
  const key = await ada.mutation(api.boards.create, {});
  await tolu.mutation(api.boards.join, { key });
  return { t, ada, tolu };
}

const tasksOf = async (who: Awaited<ReturnType<typeof pair>>["ada"]) => (await who.query(api.boards.get, {}))!.tasks!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${today}T12:00:00Z`));
});
afterEach(() => vi.useRealTimers());

describe("times on to-dos", () => {
  test("a to-do can be added at a time, moved to another and cleared", async () => {
    const { ada } = await pair();
    await ada.mutation(api.tasks.add, { title: "Gym", day: today, week, time: "07:00", minutes: 60 });
    const [gym] = await tasksOf(ada);
    expect(gym).toMatchObject({ time: "07:00", minutes: 60 });

    await ada.mutation(api.tasks.setTime, { id: gym._id, time: "18:30", minutes: 45, today });
    expect((await tasksOf(ada))[0]).toMatchObject({ time: "18:30", minutes: 45 });

    // No time takes the length with it.
    await ada.mutation(api.tasks.setTime, { id: gym._id, time: null, minutes: 45, today });
    const [cleared] = await tasksOf(ada);
    expect(cleared.time).toBeUndefined();
    expect(cleared.minutes).toBeUndefined();
  });

  test("a time that isn't one is turned down, and only who may change a to-do can time it", async () => {
    const { ada, tolu } = await pair();
    await ada.mutation(api.tasks.add, { title: "Gym", day: today, week });
    const [gym] = await tasksOf(ada);
    await expect(ada.mutation(api.tasks.setTime, { id: gym._id, time: "25:00", today })).rejects.toThrow(/BAD_TIME/);
    await expect(ada.mutation(api.tasks.add, { title: "X", day: today, week, time: "7am" })).rejects.toThrow(/BAD_TIME/);
    await expect(tolu.mutation(api.tasks.setTime, { id: gym._id, time: "08:00", today })).rejects.toThrow(/NOT_YOURS/);
  });

  test("a repeating to-do's time goes on every copy, and changing one copy changes the rest from today", async () => {
    const { ada } = await pair();
    await ada.mutation(api.routines.add, { title: "Read", days: [0, 1, 2, 3, 4, 5, 6], start: today, time: "21:00", minutes: 30 });
    const copies = (await tasksOf(ada)).filter((t) => t.routineId).sort((a, b) => a.day!.localeCompare(b.day!));
    expect(copies.map((t) => t.time)).toEqual(["21:00", "21:00", "21:00", "21:00"]);

    await ada.mutation(api.tasks.setTime, { id: copies[1]._id, time: "06:30", today: copies[1].day! });
    const after = (await tasksOf(ada)).filter((t) => t.routineId).sort((a, b) => a.day!.localeCompare(b.day!));
    expect(after.map((t) => t.time)).toEqual(["21:00", "06:30", "06:30", "06:30"]);
    const view = await ada.query(api.boards.get, {});
    expect(view!.routines![0]).toMatchObject({ time: "06:30" });
  });
});

describe("calendar feed", () => {
  test("off until turned on; the feed has your to-dos, joint ones and goal deadlines, not your partner's own", async () => {
    const { t, ada, tolu } = await pair();
    expect(await ada.query(api.calendar.status, {})).toBeNull();
    expect((await t.fetch(`/calendar/${TOKEN}.ics`)).status).toBe(404);

    await ada.mutation(api.tasks.add, { title: "Gym", day: today, week, time: "07:00", minutes: 60 });
    await ada.mutation(api.tasks.add, { title: "Groceries, milk; eggs", day: "2026-11-20", week });
    await ada.mutation(api.tasks.add, { title: "Date night", day: today, week, joint: true, time: "19:00" });
    await tolu.mutation(api.tasks.add, { title: "Tolu's swim", day: today, week });
    await ada.mutation(api.tasks.add, { title: "Someday", day: null, week });
    await ada.mutation(api.goals.add, { month: "2026-11", title: "Run 5k", by: "me" });
    const goal = (await ada.query(api.boards.get, {}))!.goals![0];
    await ada.mutation(api.goals.update, { id: goal._id, end: "2026-11-30" });

    await ada.mutation(api.calendar.enable, { token: TOKEN, tz: "Africa/Lagos" });
    expect(await ada.query(api.calendar.status, {})).toEqual({ token: TOKEN, tz: "Africa/Lagos" });

    const res = await t.fetch(`/calendar/${TOKEN}.ics`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toMatch(/text\/calendar/);
    const ics = await res.text();
    expect(ics).toContain("BEGIN:VCALENDAR");
    // 07:00 in Lagos (UTC+1) is 06:00 UTC, for an hour.
    expect(ics).toContain("DTSTART:20261119T060000Z");
    expect(ics).toContain("DTEND:20261119T070000Z");
    expect(ics).toContain("SUMMARY:Gym");
    expect(ics).toContain("SUMMARY:Groceries\\, milk\\; eggs");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261120");
    expect(ics).toContain("SUMMARY:Date night");
    expect(ics).toContain("Joint with Tolu");
    expect(ics).toContain("SUMMARY:🎯 Goal deadline: Run 5k");
    expect(ics).not.toContain("Tolu's swim");
    expect(ics).not.toContain("Someday");

    // A new link stops the old one; turning it off stops it altogether.
    const fresh = "ZYXWVUTSRQPONMLKJIHGFEDCBA_-9876";
    await ada.mutation(api.calendar.enable, { token: fresh, tz: "Africa/Lagos" });
    expect((await t.fetch(`/calendar/${TOKEN}.ics`)).status).toBe(404);
    expect((await t.fetch(`/calendar/${fresh}.ics`)).status).toBe(200);
    await ada.mutation(api.calendar.disable, {});
    expect((await t.fetch(`/calendar/${fresh}.ics`)).status).toBe(404);
    expect(await ada.query(api.calendar.status, {})).toBeNull();
  });

  test("a weak or someone else's secret is turned down", async () => {
    const { ada, tolu } = await pair();
    await expect(ada.mutation(api.calendar.enable, { token: "short", tz: "UTC" })).rejects.toThrow(/BAD_TOKEN/);
    await ada.mutation(api.calendar.enable, { token: TOKEN, tz: "UTC" });
    await expect(tolu.mutation(api.calendar.enable, { token: TOKEN, tz: "UTC" })).rejects.toThrow(/BAD_TOKEN/);
  });
});
