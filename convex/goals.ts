import { ConvexError, v } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { clean, dropWins, own, personFor, requireMember, resolveOwner, vOwnerArg } from "./lib";

/** The most goals a month can hold. The app keeps the same limit (GOALS_PER_MONTH in src/lib/twodo/data.ts). */
const GOALS_PER_MONTH = 8;

const monthGoals = async (ctx: MutationCtx, boardId: Id<"boards">, month: string) =>
  (await ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect()).filter((g) => g.month === month);

export const add = mutation({
  args: { month: v.string(), title: v.string(), by: vOwnerArg },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title);
    const count = (await monthGoals(ctx, m.boardId, args.month)).length;
    if (!title || count >= GOALS_PER_MONTH) return;
    await ctx.db.insert("goals", { boardId: m.boardId, month: args.month, title, by: resolveOwner(m, args.by), priority: count + 1 });
  },
});

/**
 * The goal someone picked on the landing page before signing up: it becomes one of this month's goals,
 * with its steps already in this week's list. Adding the same goal again does nothing.
 */
export const start = mutation({
  args: { month: v.string(), week: v.string(), title: v.string(), steps: v.array(v.string()) },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title, 120);
    const goals = await monthGoals(ctx, m.boardId, args.month);
    if (!title || goals.length >= GOALS_PER_MONTH || goals.some((g) => g.title === title)) return false;
    const by = resolveOwner(m, "me");
    const goalId = await ctx.db.insert("goals", { boardId: m.boardId, month: args.month, title, by, priority: goals.length + 1 });
    for (const step of args.steps.slice(0, 5)) {
      const text = clean(step, 120);
      if (!text) continue;
      await ctx.db.insert("tasks", {
        boardId: m.boardId, title: text, day: null, week: args.week, done: false, by: m.userId, notes: [], goalId,
      });
    }
    return true;
  },
});

export const update = mutation({
  args: {
    id: v.id("goals"),
    title: v.optional(v.string()),
    by: v.optional(vOwnerArg),
    start: v.optional(v.string()),
    end: v.optional(v.string()),
    reward: v.optional(v.string()),
  },
  handler: async (ctx, { id, by, title, ...change }) => {
    const m = await requireMember(ctx);
    const goal = await own(ctx, m, "goals", id);
    // A title is tidied like a new goal's, and an empty one is ignored rather than saved.
    const named = title === undefined ? {} : clean(title) ? { title: clean(title) } : {};
    await ctx.db.patch("goals", goal._id, { ...change, ...named, ...(by ? { by: resolveOwner(m, by) } : {}) });
  },
});

/** Deleting a goal drops its unscheduled steps; planned or done ones stay as plain to-dos. */
export const remove = mutation({
  args: { id: v.id("goals") },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const goal = await own(ctx, m, "goals", args.id);
    for (const g of await monthGoals(ctx, m.boardId, goal.month)) {
      if (g.priority > goal.priority) await ctx.db.patch("goals", g._id, { priority: g.priority - 1 });
    }
    const steps = await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goalId", goal._id)).collect();
    for (const t of steps) {
      if (t.week === null) await ctx.db.delete("tasks", t._id);
      else await ctx.db.patch("tasks", t._id, { goalId: undefined });
    }
    await dropWins(ctx, m.boardId, { goalId: goal._id });
    await ctx.db.delete("goals", goal._id);
  },
});

/** Swaps a goal with its neighbour in the month's priority order. */
export const move = mutation({
  args: { id: v.id("goals"), dir: v.union(v.literal(-1), v.literal(1)) },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const goal = await own(ctx, m, "goals", args.id);
    const other = (await monthGoals(ctx, m.boardId, goal.month)).find((g) => g.priority === goal.priority + args.dir);
    if (!other) return;
    await ctx.db.patch("goals", goal._id, { priority: other.priority });
    await ctx.db.patch("goals", other._id, { priority: goal.priority });
  },
});

export const addStep = mutation({
  args: { goalId: v.id("goals"), title: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const goal = await own(ctx, m, "goals", args.goalId);
    const title = clean(args.title);
    if (!title) return;
    await ctx.db.insert("tasks", {
      boardId: m.boardId, title, day: null, week: null, done: false, by: personFor(m, goal.by), notes: [], goalId: goal._id,
    });
    // A new step means the goal is not finished any more.
    if (goal.doneOn) {
      await ctx.db.patch("goals", goal._id, { doneOn: null });
      await dropWins(ctx, m.boardId, { goalId: goal._id });
    }
  },
});

/** Copies an unfinished goal, with its open steps, into January of the next year. */
export const carry = mutation({
  args: { id: v.id("goals") },
  returns: v.string(),
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const goal = await own(ctx, m, "goals", args.id);
    const month = `${Number(goal.month.slice(0, 4)) + 1}-01`;
    const count = (await monthGoals(ctx, m.boardId, month)).length;
    if (count >= GOALS_PER_MONTH) throw new ConvexError("JANUARY_FULL");
    const copy = await ctx.db.insert("goals", {
      boardId: m.boardId, month, title: goal.title, by: goal.by, priority: count + 1, reward: goal.reward,
    });
    const steps = await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goalId", goal._id)).collect();
    for (const t of steps.filter((s) => !s.done)) {
      await ctx.db.insert("tasks", { boardId: m.boardId, title: t.title, day: null, week: null, done: false, by: t.by, notes: [], goalId: copy });
    }
    return month;
  },
});
