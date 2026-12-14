import { v } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server";
import { clean, dropWins, own, personFor, requireMember, type Member, resolveOwner, resolveWho, vOwnerArg, vWho } from "./lib";

// ---- year: word and bucket list ----

export const setWord = mutation({
  args: { year: v.number(), word: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const word = args.word.slice(0, 80);
    const row = await ctx.db
      .query("years")
      .withIndex("by_board_year", (q) => q.eq("boardId", m.boardId).eq("year", args.year))
      .unique();
    if (row) await ctx.db.patch("years", row._id, { word });
    else await ctx.db.insert("years", { boardId: m.boardId, year: args.year, word });
  },
});

export const addBucket = mutation({
  args: { year: v.number(), text: v.string(), by: vOwnerArg },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const text = clean(args.text);
    if (!text) return;
    await ctx.db.insert("bucket", { boardId: m.boardId, year: args.year, text, by: resolveOwner(m, args.by), done: false });
  },
});

/**
 * Edits a bucket-list item's text or whose it is. An empty text is ignored, so the old one stays.
 * A ticked item's win follows along: renamed with it, and credited to the new owner.
 */
export const updateBucket = mutation({
  args: { id: v.id("bucket"), text: v.optional(v.string()), by: v.optional(vOwnerArg) },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const item = await own(ctx, m, "bucket", args.id);
    const text = args.text === undefined ? "" : clean(args.text);
    const change = { ...(text ? { text } : {}), ...(args.by ? { by: resolveOwner(m, args.by) } : {}) };
    if (!change.text && !change.by) return;
    await ctx.db.patch("bucket", item._id, change);
    if (!item.done) return;
    // Only a change of owner re-credits the win, so renaming a shared item doesn't hand it to the editor.
    const win = { ...(change.text ? { text: `Bucket list: ${change.text}` } : {}), ...(change.by ? { by: personFor(m, change.by) } : {}) };
    const wins = await ctx.db.query("wins").withIndex("by_board", (q) => q.eq("boardId", m.boardId)).collect();
    for (const w of wins) {
      if (w.bucketId === item._id) await ctx.db.patch("wins", w._id, win);
    }
  },
});

/** Ticking a bucket-list item logs a win; unticking takes it back. */
export const toggleBucket = mutation({
  args: { id: v.id("bucket"), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const item = await own(ctx, m, "bucket", args.id);
    await ctx.db.patch("bucket", item._id, { done: !item.done });
    if (item.done) return await dropWins(ctx, m.boardId, { bucketId: item._id });
    await ctx.db.insert("wins", {
      boardId: m.boardId, date: args.today, text: `Bucket list: ${item.text}`, by: personFor(m, item.by), bucketId: item._id,
    });
  },
});

export const removeBucket = mutation({
  args: { id: v.id("bucket") },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const item = await own(ctx, m, "bucket", args.id);
    await dropWins(ctx, m.boardId, { bucketId: item._id });
    await ctx.db.delete("bucket", item._id);
  },
});

// ---- habits: one per person per month ----

const habitRow = async (ctx: MutationCtx, m: Member, month: string, who: "me" | "pa") => {
  const by = resolveWho(m, who);
  const row = await ctx.db
    .query("habits")
    .withIndex("by_board_month_by", (q) => q.eq("boardId", m.boardId).eq("month", month).eq("by", by))
    .unique();
  return { by, row };
};

export const setHabit = mutation({
  args: { month: v.string(), by: vWho, title: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const { by, row } = await habitRow(ctx, m, args.month, args.by);
    const title = args.title.slice(0, 120);
    if (row) await ctx.db.patch("habits", row._id, { title });
    else await ctx.db.insert("habits", { boardId: m.boardId, month: args.month, by, title, days: [] });
  },
});

export const toggleHabitDay = mutation({
  args: { month: v.string(), by: vWho, day: v.number() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const { by, row } = await habitRow(ctx, m, args.month, args.by);
    if (!row) return void (await ctx.db.insert("habits", { boardId: m.boardId, month: args.month, by, title: "", days: [args.day] }));
    const days = row.days.includes(args.day) ? row.days.filter((d) => d !== args.day) : [...row.days, args.day].sort((a, b) => a - b);
    await ctx.db.patch("habits", row._id, { days });
  },
});

// ---- wins ----

export const addWin = mutation({
  args: { text: v.string(), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const text = clean(args.text);
    if (!text) return;
    await ctx.db.insert("wins", { boardId: m.boardId, date: args.today, text, by: m.userId });
  },
});

export const removeWin = mutation({
  args: { id: v.id("wins") },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const win = await own(ctx, m, "wins", args.id);
    await ctx.db.delete("wins", win._id);
  },
});

// ---- reflections: one per year ----

export const setReflection = mutation({
  args: {
    year: v.number(),
    lessons: v.optional(v.string()),
    grateful: v.optional(v.array(v.string())),
    grown: v.optional(v.array(v.string())),
    carry: v.optional(v.string()),
  },
  handler: async (ctx, { year, ...change }) => {
    const m = await requireMember(ctx);
    const row = await ctx.db
      .query("reflections")
      .withIndex("by_board_year", (q) => q.eq("boardId", m.boardId).eq("year", year))
      .unique();
    if (row) await ctx.db.patch("reflections", row._id, change);
    else
      await ctx.db.insert("reflections", {
        boardId: m.boardId, year, lessons: "", grateful: ["", "", "", "", ""], grown: ["", "", "", "", ""], carry: "", ...change,
      });
  },
});
