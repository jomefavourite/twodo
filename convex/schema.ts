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
  }),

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
    /** "Fri, Nov 13": when it was ticked, in the ticker's own calendar. */
    doneOn: v.optional(v.union(v.string(), v.null())),
    /** Tick order, for the archive. */
    seq: v.optional(v.number()),
    by: v.id("users"),
    notes: v.array(v.object({ by: v.id("users"), text: v.string() })),
    goalId: v.optional(v.id("goals")),
    /** Set when this to-do is one day's copy of a repeating to-do. */
    routineId: v.optional(v.id("routines")),
  })
    .index("by_board", ["boardId"])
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
