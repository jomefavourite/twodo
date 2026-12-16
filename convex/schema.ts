import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** A goal or bucket-list item belongs to one person or to both. */
export const vOwner = v.union(v.id("users"), v.literal("both"));

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
    /** The name they chose to go by. Google's `name` is refreshed on every sign-in; this never is. */
    displayName: v.optional(v.string()),
    /** A photo they uploaded for their avatar; without one, their initial is shown. */
    photo: v.optional(v.id("_storage")),
    /** The one board this person is on. */
    boardId: v.optional(v.id("boards")),
    /**
     * Which pushes they want: about their partner adding or finishing to-dos, and reminders before
     * their own timed to-dos (convex/reminders.ts). Unset means all. Applies to all their devices.
     */
    notify: v.optional(v.object({ added: v.boolean(), done: v.boolean(), remind: v.optional(v.boolean()) })),
    /** How many minutes before a timed to-do its reminder comes; unset is 10. */
    remindLead: v.optional(v.number()),
    /** The time zone their to-dos' times are in, from the device they last opened the app on. */
    tz: v.optional(v.string()),
    /** The secret in their calendar feed's address (convex/calendar.ts): unset while the feed is off. */
    calToken: v.optional(v.string()),
  }).index("by_calToken", ["calToken"]),

  /** A device (browser or installed app) that gets push notifications for this person. */
  pushSubs: defineTable({
    userId: v.id("users"),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_endpoint", ["endpoint"]),

  /** One board for two people. `key` is the invite code the partner types to join. */
  boards: defineTable({
    key: v.string(),
    members: v.array(v.id("users")),
  }).index("by_key", ["key"]),

  tasks: defineTable({
    boardId: v.id("boards"),
    title: v.string(),
    /** ISO date it is planned for, or null while it sits in a week's list. */
    day: v.union(v.string(), v.null()),
    /** ISO Monday of its week, or null for a goal step not scheduled yet. */
    week: v.union(v.string(), v.null()),
    done: v.boolean(),
    /** Set when it was marked as missed: the day went by without it. Never set together with `done`. */
    missed: v.optional(v.boolean()),
    /** "Fri, Nov 13": when it was ticked, in the ticker's own calendar. */
    doneOn: v.optional(v.union(v.string(), v.null())),
    /**
     * Its place in its list: 0, 1, 2… once that list was dragged into order, or the time it was moved
     * there. Unset, its creation time stands in, so new and moved to-dos land at the end.
     */
    order: v.optional(v.number()),
    /** Tick order, for the archive. */
    seq: v.optional(v.number()),
    /** Who added it. Only they can change it, unless it is joint. */
    by: v.id("users"),
    /** A joint to-do is both of yours: it shows in both lists and either of you can change it. */
    joint: v.optional(v.boolean()),
    notes: v.array(v.object({ by: v.id("users"), text: v.string() })),
    goalId: v.optional(v.id("goals")),
    /** Set when this to-do is one day's copy of a repeating to-do. */
    routineId: v.optional(v.id("routines")),
    /** "09:30": when on its day it is planned, in the planner's own clock. Unset, it's any time that day. */
    time: v.optional(v.string()),
    /** How long it takes, in minutes; only kept with a `time`. */
    minutes: v.optional(v.number()),
    /** Who got a reminder for it, and for which "day time", so a new time gets a new reminder. */
    reminded: v.optional(v.object({ at: v.string(), to: v.array(v.id("users")) })),
    /**
     * Logged after the fact: something that came up and got done without being planned. It is done
     * from the start, and stays out of the day's list, progress and streak (see tasks.log).
     */
    unplanned: v.optional(v.boolean()),
  })
    .index("by_board", ["boardId"])
    .index("by_day_time", ["day", "time"])
    .index("by_goal", ["goalId"])
    .index("by_routine_day", ["routineId", "day"]),

  /**
   * A to-do that comes back on set days of the week, like "Read for 20 minutes" every day. Each
   * day's copy is an ordinary task with `routineId`, made a week at a time (see routines.ts).
   */
  routines: defineTable({
    boardId: v.id("boards"),
    title: v.string(),
    by: v.id("users"),
    /** The days of the week it repeats on: 0 is Monday, 6 is Sunday. */
    days: v.array(v.number()),
    /** ISO date of its first day. */
    start: v.string(),
    /** Days whose copy was deleted or moved on purpose, so it isn't made again. */
    skipped: v.array(v.string()),
    /** Joint: every copy is joint (see tasks.joint). */
    joint: v.optional(v.boolean()),
    /**
     * Notes added on one day's copy, which carry on to every later day while it keeps repeating.
     * `day` is the copy's day it was written on. Stopping the routine writes them onto its copies.
     */
    notes: v.optional(v.array(v.object({ by: v.id("users"), text: v.string(), day: v.string() }))),
    /** The time and length every copy gets (see tasks.time and tasks.minutes). */
    time: v.optional(v.string()),
    minutes: v.optional(v.number()),
  }).index("by_board", ["boardId"]),

  goals: defineTable({
    boardId: v.id("boards"),
    month: v.string(),
    title: v.string(),
    by: vOwner,
    priority: v.number(),
    start: v.optional(v.string()),
    end: v.optional(v.string()),
    reward: v.optional(v.string()),
    doneOn: v.optional(v.union(v.string(), v.null())),
  }).index("by_board", ["boardId"]),

  years: defineTable({
    boardId: v.id("boards"),
    year: v.number(),
    word: v.string(),
  }).index("by_board_year", ["boardId", "year"]),

  bucket: defineTable({
    boardId: v.id("boards"),
    year: v.number(),
    text: v.string(),
    by: vOwner,
    done: v.boolean(),
  }).index("by_board", ["boardId"]),

  habits: defineTable({
    boardId: v.id("boards"),
    month: v.string(),
    by: v.id("users"),
    title: v.string(),
    days: v.array(v.number()),
  }).index("by_board_month_by", ["boardId", "month", "by"]),

  wins: defineTable({
    boardId: v.id("boards"),
    date: v.string(),
    text: v.string(),
    by: v.id("users"),
    goalId: v.optional(v.id("goals")),
    bucketId: v.optional(v.id("bucket")),
  }).index("by_board", ["boardId"]),

  reflections: defineTable({
    boardId: v.id("boards"),
    year: v.number(),
    lessons: v.string(),
    grateful: v.array(v.string()),
    grown: v.array(v.string()),
    carry: v.string(),
  }).index("by_board_year", ["boardId", "year"]),
});
