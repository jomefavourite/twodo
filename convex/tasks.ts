import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type MutationCtx } from "./_generated/server";
import { changeable, clean, cleanWhen, dropWins, own, requireMember, vWhen } from "./lib";
import { openCopiesFrom, renameRoutine, retimeRoutine, skipDay } from "./routines";
import { notifyPartner } from "./push";

const vDay = v.union(v.string(), v.null());

/** A step was unticked: if its goal was finished, it isn't any more, and its win goes. */
async function reopenGoal(ctx: MutationCtx, boardId: Id<"boards">, goal: Doc<"goals"> | null) {
  if (!goal?.doneOn) return;
  await ctx.db.patch("goals", goal._id, { doneOn: null });
  await dropWins(ctx, boardId, { goalId: goal._id });
}


/**
 * Ticks or unticks a to-do. Ticking a goal's last open step finishes the goal and logs a win;
 * unticking a step reopens the goal and takes the win back. `today` and `doneOn` come from the
 * ticker's own calendar, since the server runs in UTC.
 */
export const toggle = mutation({
  args: { id: v.id("tasks"), today: v.string(), doneOn: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    const goal = task.goalId ? await ctx.db.get("goals", task.goalId) : null;

    if (task.done) {
      // Unticked, a logged unplanned to-do becomes an ordinary one on its day.
      await ctx.db.patch("tasks", task._id, { done: false, doneOn: null, unplanned: undefined });
      await reopenGoal(ctx, m.boardId, goal);
      return;
    }

    // Ticking a missed to-do means it got done after all.
    await ctx.db.patch("tasks", task._id, { done: true, doneOn: args.doneOn, seq: Date.now(), missed: undefined });
    await notifyPartner(ctx, m, "done", task.title, task.joint);
    if (!goal || goal.doneOn) return;
    const steps = await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goalId", goal._id)).collect();
    if (steps.every((s) => s.done || s._id === task._id)) {
      await ctx.db.patch("goals", goal._id, { doneOn: args.today });
      await ctx.db.insert("wins", { boardId: m.boardId, date: args.today, text: `Finished: ${goal.title}`, by: task.by, goalId: goal._id });
    }
  },
});

/**
 * Marks a to-do as missed, or with `missed: false` takes that back. A ticked to-do marked missed is
 * unticked first (reopening its goal, as unticking does).
 */
export const setMissed = mutation({
  args: { id: v.id("tasks"), missed: v.boolean() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    if (!args.missed) {
      await ctx.db.patch("tasks", task._id, { missed: undefined });
      return;
    }
    await ctx.db.patch("tasks", task._id, { missed: true, done: false, doneOn: null, unplanned: undefined });
    if (task.done && task.goalId) await reopenGoal(ctx, m.boardId, await ctx.db.get("goals", task.goalId));
  },
});

/** Plans a to-do for a day, or with `day: null` puts it in the list of `week`. */
export const setDay = mutation({
  args: { id: v.id("tasks"), day: vDay, week: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    // A repeating to-do's copy moved off its day: don't make that day's copy again.
    if (task.day !== args.day) await skipDay(ctx, task);
    // Moved to another list, it goes to the end there (`order` sorts against creation times).
    const moved = task.day !== args.day || task.week !== args.week;
    // Restored from the done pile, a logged unplanned to-do becomes an ordinary one.
    await ctx.db.patch("tasks", task._id, {
      day: args.day, week: args.week, done: false, doneOn: null, missed: undefined, unplanned: undefined, ...(moved ? { order: Date.now() } : {}),
    });
  },
});

/** Puts a goal step in a week's list (`null` takes it back off the board). */
export const sendStep = mutation({
  args: { id: v.id("tasks"), week: vDay },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    await ctx.db.patch("tasks", task._id, { week: args.week, day: null, order: Date.now() });
  },
});

/**
 * Saves the order of one list (a person's day, or the week's list), dragged into place: `ids` in
 * their new order (0, 1, 2…, so they sort ahead of to-dos added since, which sort by time). A to-do
 * moved to another list goes to the end there.
 */
export const reorder = mutation({
  args: { ids: v.array(v.id("tasks")) },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    if (args.ids.length > 300) throw new ConvexError("TOO_MANY");
    const tasks = await Promise.all(args.ids.map((id) => changeable(ctx, m, id)));
    await Promise.all(tasks.map((t, i) => (t.order === i ? null : ctx.db.patch("tasks", t._id, { order: i }))));
  },
});

export const remove = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    // Deleting one day of a repeating to-do skips that day; the rest keep coming.
    await skipDay(ctx, task);
    await ctx.db.delete("tasks", task._id);
  },
});

/** Adds a to-do for the caller; `joint` makes it both of yours, and `time` plans it for a time of its day. */
export const add = mutation({
  args: { title: v.string(), day: vDay, week: v.string(), joint: v.optional(v.boolean()), ...vWhen },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title);
    if (!title) return;
    const when = cleanWhen(args.time, args.minutes);
    await ctx.db.insert("tasks", {
      boardId: m.boardId, title, day: args.day, week: args.week, done: false, by: m.userId, notes: [],
      ...(args.joint ? { joint: true } : {}),
      ...(when.time ? when : {}),
    });
    await notifyPartner(ctx, m, "added", title, args.joint);
  },
});

/**
 * Logs something the caller just had to do, already done, on `day` (today or earlier). It's kept
 * apart from the planned to-dos: it doesn't count towards the day's list, progress or streak.
 * `doneOn` comes from the caller's own calendar, since the server runs in UTC.
 */
export const log = mutation({
  args: { title: v.string(), day: v.string(), week: v.string(), doneOn: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title);
    if (!title) return;
    await ctx.db.insert("tasks", {
      boardId: m.boardId, title, day: args.day, week: args.week, done: true, doneOn: args.doneOn, seq: Date.now(),
      by: m.userId, notes: [], unplanned: true,
    });
    await notifyPartner(ctx, m, "done", title);
  },
});

/**
 * Makes a to-do joint, or with `joint: false` just the adder's again. Only the person who added it
 * can. For a repeating to-do's copy it changes the routine, and its copies from `today` on.
 */
export const setJoint = mutation({
  args: { id: v.id("tasks"), joint: v.boolean(), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    if (task.by !== m.userId) throw new ConvexError("NOT_YOURS");
    const joint = args.joint ? true : undefined;
    await ctx.db.patch("tasks", task._id, { joint });
    const routine = task.routineId ? await ctx.db.get("routines", task.routineId) : null;
    if (!routine) return;
    await ctx.db.patch("routines", routine._id, { joint });
    for (const t of await openCopiesFrom(ctx, routine._id, args.today)) await ctx.db.patch("tasks", t._id, { joint });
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
    const task = await changeable(ctx, m, args.id);
    const title = clean(args.title);
    if (!title || title === task.title) return;
    await ctx.db.patch("tasks", task._id, { title });
    if (task.routineId) await renameRoutine(ctx, task.routineId, title, args.today);
  },
});

/**
 * Plans a to-do for a time of its day (`"09:30"`) taking `minutes`, or with `time: null` for any
 * time that day. A repeating to-do's copy changes the routine too, with its copies from `today` on
 * that aren't ticked yet, as renaming does.
 */
export const setTime = mutation({
  args: { id: v.id("tasks"), time: v.union(v.string(), v.null()), minutes: v.optional(v.number()), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await changeable(ctx, m, args.id);
    const when = cleanWhen(args.time, args.minutes);
    await ctx.db.patch("tasks", task._id, when);
    if (task.routineId) await retimeRoutine(ctx, task.routineId, when, args.today);
  },
});

/** The routine a to-do's notes go to: a repeating to-do's copy that is on a day carries them forward. */
async function notesRoutine(ctx: MutationCtx, task: Doc<"tasks">) {
  if (!task.routineId || !task.day) return null;
  return await ctx.db.get("routines", task.routineId);
}

/**
 * Adds a note. Either of you can, on any to-do. On a repeating to-do's copy it goes on the routine,
 * so it shows on that day and every later one while it keeps repeating.
 */
export const addNote = mutation({
  args: { id: v.id("tasks"), text: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    const text = clean(args.text, 2000);
    if (!text) return;
    const routine = await notesRoutine(ctx, task);
    if (routine) {
      await ctx.db.patch("routines", routine._id, { notes: [...(routine.notes ?? []), { by: m.userId, text, day: task.day! }] });
      return;
    }
    await ctx.db.patch("tasks", task._id, { notes: [...task.notes, { by: m.userId, text }] });
  },
});

/**
 * Deletes one of your own notes on a to-do. `text` must match the note at `index`, so a note that
 * moved (the other one deleted a note first) is never deleted by mistake.
 */
export const removeNote = mutation({
  args: { id: v.id("tasks"), index: v.number(), text: v.string(), routine: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const task = await own(ctx, m, "tasks", args.id);
    // `routine`: the note is one of the repeating to-do's, at `index` in the routine's notes.
    if (args.routine) {
      const routine = await notesRoutine(ctx, task);
      const notes = routine?.notes ?? [];
      const note = notes[args.index];
      if (!routine || !note || note.text !== args.text || note.by !== m.userId) return;
      await ctx.db.patch("routines", routine._id, { notes: notes.filter((_, i) => i !== args.index) });
      return;
    }
    const note = task.notes[args.index];
    if (!note || note.text !== args.text || note.by !== m.userId) return;
    await ctx.db.patch("tasks", task._id, { notes: task.notes.filter((_, i) => i !== args.index) });
  },
});
