import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type MutationCtx } from "./_generated/server";
import { changeableRoutine, clean, cleanWhen, requireMember, vWhen } from "./lib";
import { notifyPartner } from "./push";

/*
 * Repeating to-dos. A routine says what and on which days of the week; each day gets its own copy,
 * an ordinary task with `routineId`, so ticking, notes, the archive and the counts all just work.
 * Copies are made a week at a time when a week is opened (`fillWeek`), never twice for one day,
 * and never for a day whose copy was deleted or moved on purpose (`skipped`).
 */

const vDays = v.array(v.number());

// Dates are plain ISO days ("2026-12-04"); the server runs in UTC, so they're handled in UTC.
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const plusDays = (day: string, n: number) => {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
};
/** 0 for Monday through 6 for Sunday. */
export const weekdayOf = (day: string) => (toDate(day).getUTCDay() + 6) % 7;
export const mondayOf = (day: string) => plusDays(day, -weekdayOf(day));

/** Sorted, unique days of the week; throws for anything outside 0 to 6 or an empty list. */
function cleanDays(days: number[]) {
  const out = [...new Set(days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
  if (out.length === 0) throw new ConvexError("NO_DAYS");
  return out;
}

/** Makes the routine's missing copies for the week starting `week` (a Monday). */
async function fill(ctx: MutationCtx, routine: Doc<"routines">, week: string) {
  for (let i = 0; i < 7; i++) {
    const day = plusDays(week, i);
    if (day < routine.start || !routine.days.includes(i) || routine.skipped.includes(day)) continue;
    const have = await ctx.db
      .query("tasks")
      .withIndex("by_routine_day", (q) => q.eq("routineId", routine._id).eq("day", day))
      .first();
    if (have) continue;
    await ctx.db.insert("tasks", {
      boardId: routine.boardId,
      title: routine.title,
      day,
      week,
      done: false,
      by: routine.by,
      notes: [],
      routineId: routine._id,
      ...(routine.joint ? { joint: true } : {}),
      ...(routine.time ? { time: routine.time, minutes: routine.minutes } : {}),
    });
  }
}

/** The routine's copies from `from` on that aren't ticked yet. */
export async function openCopiesFrom(ctx: MutationCtx, routineId: Id<"routines">, from: string) {
  const copies = await ctx.db
    .query("tasks")
    .withIndex("by_routine_day", (q) => q.eq("routineId", routineId).gte("day", from))
    .collect();
  return copies.filter((t) => !t.done);
}

/** Starts a repeating to-do for the caller (`joint`: for both of you), from `start`, and makes its copies for that week. */
export const add = mutation({
  args: { title: v.string(), days: vDays, start: v.string(), joint: v.optional(v.boolean()), ...vWhen },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const title = clean(args.title);
    if (!title) return null;
    const when = cleanWhen(args.time, args.minutes);
    const id = await ctx.db.insert("routines", {
      boardId: m.boardId,
      title,
      by: m.userId,
      days: cleanDays(args.days),
      start: args.start,
      skipped: [],
      ...(args.joint ? { joint: true } : {}),
      ...(when.time ? when : {}),
    });
    const routine = (await ctx.db.get("routines", id))!;
    await fill(ctx, routine, mondayOf(args.start));
    await notifyPartner(ctx, m, "added", `${title} (repeats)`, args.joint);
    return id;
  },
});

/**
 * Makes sure every routine on the board has its copies in the week starting `week`. Past weeks are
 * left as they were, so history isn't rewritten.
 */
export const fillWeek = mutation({
  args: { week: v.string(), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    if (args.week < mondayOf(args.today)) return;
    const routines = await ctx.db.query("routines").withIndex("by_board", (q) => q.eq("boardId", m.boardId)).collect();
    for (const r of routines) await fill(ctx, r, args.week);
  },
});

/** Changes the days a routine repeats on, from today: open copies on dropped days go, new ones come. */
export const setDays = mutation({
  args: { id: v.id("routines"), days: vDays, today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const r = await changeableRoutine(ctx, m, args.id);
    const days = cleanDays(args.days);
    await ctx.db.patch("routines", r._id, { days });
    for (const t of await openCopiesFrom(ctx, r._id, args.today)) {
      if (t.day && !days.includes(weekdayOf(t.day))) await ctx.db.delete("tasks", t._id);
    }
    await fill(ctx, { ...r, days }, mondayOf(args.today));
  },
});

/**
 * Stops a routine: its open copies from today on go; the ones already ticked stay in the archive.
 * Its notes stop carrying forward: each copy that stays keeps the ones written up to its day.
 */
export const stop = mutation({
  args: { id: v.id("routines"), today: v.string() },
  handler: async (ctx, args) => {
    const m = await requireMember(ctx);
    const r = await changeableRoutine(ctx, m, args.id);
    for (const t of await openCopiesFrom(ctx, r._id, args.today)) await ctx.db.delete("tasks", t._id);
    const notes = r.notes ?? [];
    if (notes.length) {
      const kept = await ctx.db.query("tasks").withIndex("by_routine_day", (q) => q.eq("routineId", r._id)).collect();
      for (const t of kept) {
        const carried = notes.filter((n) => t.day && n.day <= t.day).map(({ by, text }) => ({ by, text }));
        if (carried.length) await ctx.db.patch("tasks", t._id, { notes: [...t.notes, ...carried] });
      }
    }
    await ctx.db.delete("routines", r._id);
  },
});

/** Gives a routine a new title, and its copies from `today` on that aren't ticked yet. */
export async function renameRoutine(ctx: MutationCtx, routineId: Id<"routines">, title: string, today: string) {
  const r = await ctx.db.get("routines", routineId);
  if (!r) return;
  await ctx.db.patch("routines", r._id, { title });
  for (const t of await openCopiesFrom(ctx, r._id, today)) {
    if (t.title !== title) await ctx.db.patch("tasks", t._id, { title });
  }
}

/** Gives a routine a new time (or none), and its copies from `today` on that aren't ticked yet. */
export async function retimeRoutine(ctx: MutationCtx, routineId: Id<"routines">, when: { time?: string; minutes?: number }, today: string) {
  const r = await ctx.db.get("routines", routineId);
  if (!r) return;
  await ctx.db.patch("routines", r._id, when);
  for (const t of await openCopiesFrom(ctx, r._id, today)) await ctx.db.patch("tasks", t._id, when);
}

/** Remembers that a routine's copy for `day` was deleted or moved, so it isn't made again. */
export async function skipDay(ctx: MutationCtx, task: Doc<"tasks">) {
  if (!task.routineId || !task.day) return;
  const r = await ctx.db.get("routines", task.routineId);
  if (r && !r.skipped.includes(task.day)) await ctx.db.patch("routines", r._id, { skipped: [...r.skipped, task.day] });
}
