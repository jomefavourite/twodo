import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { plusDays } from "./routines";
import { buildCalendar, type CalEvent } from "./ics";
import { ZONE } from "./lib";

/*
 * Calendar sync. Each person can turn on a private feed of their to-dos and goal deadlines: an
 * address with a secret in it that Google Calendar, Apple Calendar or Outlook subscribe to, and
 * check for changes by themselves (see http.ts). Turning it off, or getting a new address, makes
 * the old address stop working.
 */

/** How far back the feed goes: older days aren't worth sending every time a calendar checks. */
const PAST_DAYS = 60;
/** The most events in one feed. */
const MAX_EVENTS = 1500;
/** Reminder before a timed to-do, in minutes. */
const ALARM = 10;

const TOKEN = /^[A-Za-z0-9_-]{32,64}$/;

async function me(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("NOT_SIGNED_IN");
  const user = await ctx.db.get("users", userId);
  if (!user) throw new ConvexError("NOT_SIGNED_IN");
  return user;
}

/** The caller's feed: its secret and time zone, or null while it's off. Only ever shown to them. */
export const status = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (!user?.calToken) return null;
    return { token: user.calToken, tz: user.tz ?? "" };
  },
});

/**
 * Turns the feed on with a new secret, or swaps the secret for a new one (the old address stops
 * working). The app makes the secret with the browser's cryptographic random numbers.
 */
export const enable = mutation({
  args: { token: v.string(), tz: v.string() },
  handler: async (ctx, args) => {
    const user = await me(ctx);
    if (!TOKEN.test(args.token)) throw new ConvexError("BAD_TOKEN");
    const taken = await ctx.db.query("users").withIndex("by_calToken", (q) => q.eq("calToken", args.token)).first();
    if (taken && taken._id !== user._id) throw new ConvexError("BAD_TOKEN");
    await ctx.db.patch("users", user._id, { calToken: args.token, ...(ZONE.test(args.tz) ? { tz: args.tz } : {}) });
  },
});

/** Turns the feed off: its address stops working, and subscribed calendars empty out. */
export const disable = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await me(ctx);
    await ctx.db.patch("users", user._id, { calToken: undefined });
  },
});

/** "Ada" from "Ada Lovelace". */
const first = (name: string | undefined) => name?.trim().split(/\s+/)[0] ?? "";

/** The feed for this secret, as an iCalendar file, or null when no feed has it. */
export const feed = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!TOKEN.test(args.token)) return null;
    const user = await ctx.db.query("users").withIndex("by_calToken", (q) => q.eq("calToken", args.token)).first();
    if (!user?.boardId) return null;
    const board = await ctx.db.get("boards", user.boardId);
    if (!board || !board.members.includes(user._id)) return null;
    const tz = user.tz;
    const now = new Date();
    const from = plusDays(now.toISOString().slice(0, 10), -PAST_DAYS);

    const partnerId = board.members.find((id) => id !== user._id);
    const partner = partnerId ? await ctx.db.get("users", partnerId) : null;
    const paName = partner?.displayName || first(partner?.name) || "your partner";

    const [tasks, goals] = await Promise.all([
      ctx.db.query("tasks").withIndex("by_board", (q) => q.eq("boardId", board._id)).collect(),
      ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", board._id)).collect(),
    ]);
    const goalTitle = new Map(goals.map((g) => [g._id, g.title]));
    const site = (process.env.SITE_ORIGINS ?? "").split(",")[0]?.trim();

    const events: CalEvent[] = [];
    for (const t of tasks) {
      // Theirs and joint ones, planned on a day.
      if (!t.day || t.day < from || (t.by !== user._id && !t.joint)) continue;
      const about = [
        t.done ? "Done ✓" : t.missed ? "Marked as missed" : "",
        t.joint ? `Joint with ${paName}` : "",
        t.goalId && goalTitle.has(t.goalId) ? `A step of your goal: ${goalTitle.get(t.goalId)}` : "",
        site ? `Open twodo: ${site}` : "",
      ].filter(Boolean);
      events.push({
        uid: `${t._id}@twodo`,
        title: `${t.done ? "✓ " : ""}${t.title}`,
        day: t.day,
        time: t.time,
        minutes: t.minutes,
        description: about.join("\n"),
        alarm: t.done ? undefined : ALARM,
      });
    }
    for (const g of goals) {
      // Their goals and shared ones that have a deadline and aren't done yet.
      if (!g.end || g.doneOn || g.end < from || (g.by !== user._id && g.by !== "both")) continue;
      events.push({
        uid: `${g._id}-deadline@twodo`,
        title: `🎯 Goal deadline: ${g.title}`,
        day: g.end,
        description: [g.reward ? `Reward: ${g.reward}` : "", site ? `Open twodo: ${site}` : ""].filter(Boolean).join("\n"),
      });
    }
    events.sort((a, b) => (a.day + (a.time ?? "")).localeCompare(b.day + (b.time ?? "")));
    const name = `twodo · ${user.displayName || first(user.name) || "my to-dos"}`;
    return buildCalendar({ name, tz, events: events.slice(-MAX_EVENTS), now });
  },
});
