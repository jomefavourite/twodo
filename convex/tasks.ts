import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { clean, dropWins, own, requireMember } from "./lib";
import { renameRoutine, skipDay } from "./routines";

const vDay = v.union(v.string(), v.null());


/**
 * Ticks or unticks a to-do. Ticking a goal's last open step finishes the goal and logs a win;
 * unticking a step reopens the goal and takes the win back. `today` and `doneOn` come from the
 * ticker's own calendar, since the server runs in UTC.
 */
export const toggle = mutation({
  args: { id: v.id("tasks"), today: v.string(), doneOn: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    const goal = task.goalId ? await ctx.db.get("goals", task.goalId) : null;

    if (task.done) {
      await ctx.db.patch("tasks", task._id, { done: false, doneOn: null });
      if (goal?.doneOn) {
        await ctx.db.patch("goals", goal._id, { doneOn: null });
        await dropWins(ctx, m.boardId, { goalId: goal._id });
      }
      return;
    }

    await ctx.db.patch("tasks", task._id, { done: true, doneOn: args.doneOn, seq: Date.now() });
    if (!goal || goal.doneOn) return;
    const steps = await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goalId", goal._id)).collect();
    if (steps.every((s) => s.done || s._id === task._id)) {
      await ctx.db.patch("goals", goal._id, { doneOn: args.today });
      await ctx.db.insert("wins", { boardId: m.boardId, date: args.today, text: `Finished: ${goal.title}`, by: task.by, goalId: goal._id });
    }
  },
});

/** Plans a to-do for a day, or with `day: null` puts it in the list of `week`. */
export const setDay = mutation({
  args: { id: v.id("tasks"), day: vDay, week: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    // A repeating to-do's copy moved off its day: don't make that day's copy again.
    if (task.day !== args.day) await skipDay(ctx, task);
    await ctx.db.patch("tasks", task._id, { day: args.day, week: args.week, done: false, doneOn: null });
  },
});

/** Puts a goal step in a week's list (`null` takes it back off the board). */
export const sendStep = mutation({
  args: { id: v.id("tasks"), week: vDay },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    await ctx.db.patch("tasks", task._id, { week: args.week, day: null });
  },
});

export const remove = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    // Deleting one day of a repeating to-do skips that day; the rest keep coming.
    await skipDay(ctx, task);
    await ctx.db.delete("tasks", task._id);
  },
});

export const add = mutation({
  args: { title: v.string(), day: vDay, week: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title);
    if (!title) return;
    await ctx.db.insert("tasks", { boardId: m.boardId, title, day: args.day, week: args.week, done: false, by: m.userId, notes: [] });
  },
});

/**
 * Renames a to-do. A repeating to-do's copy renames the routine too, with its copies from `today` on
 * that aren't ticked yet, so next week's copies carry the new name; ticked days keep the name they
 * were done under. An empty title is ignored.
 */
export const rename = mutation({
  args: { id: v.id("tasks"), title: v.string(), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    const title = clean(args.title);
    if (!title || title === task.title) return;
    await ctx.db.patch("tasks", task._id, { title });
    if (task.routineId) await renameRoutine(ctx, task.routineId, title, args.today);
  },
});

export const addNote = mutation({
  args: { id: v.id("tasks"), text: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    const text = clean(args.text, 2000);
    if (!text) return;
    await ctx.db.patch("tasks", task._id, { notes: [...task.notes, { by: m.userId, text }] });
  },
});
