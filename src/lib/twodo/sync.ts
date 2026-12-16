import type { OptimisticLocalStore } from "convex/browser";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import type { Id, TableNames } from "../../../convex/_generated/dataModel";
import { emptyReflection, type Board, type Owner, type Who } from "./data";
import { cachedBoard } from "./boardCache";

export type Raw = NonNullable<FunctionReturnType<typeof api.boards.get>>;
/** The query result once the person is on a board. */
export type Loaded = Raw & { board: NonNullable<Raw["board"]> };

export const isLoaded = (r: Raw | null | undefined): r is Loaded => !!r?.board;

/** The partner's user id, if they have joined. */
export const partnerOf = (r: Loaded) => r.board.members.find((m) => m.id !== r.me.id);

/** Maps the stored user ids to "me" / "pa" from the viewer's side. */
export function toBoard(r: Loaded): Board {
  const who = (id: Id<"users">): Who => (id === r.me.id ? "me" : "pa");
  const owner = (by: Id<"users"> | "both"): Owner => (by === "both" ? "both" : who(by));

  const years: Board["years"] = {};
  for (const y of r.years) years[y.year] = { word: y.word, bucket: [] };
  for (const b of r.bucket) {
    years[b.year] ??= { word: "", bucket: [] };
    years[b.year].bucket.push({ id: b._id, text: b.text, by: owner(b.by), done: b.done });
  }
  const reflections: Board["reflections"] = {};
  for (const x of r.reflections) {
    reflections[x.year] = { ...emptyReflection(), lessons: x.lessons, grateful: x.grateful, grown: x.grown, carry: x.carry };
  }

  const routineNotes = new Map<string, NonNullable<Loaded["routines"][number]["notes"]>>(r.routines.map((x) => [x._id, x.notes ?? []]));

  // Lists dragged into order keep it; to-dos added or moved in since follow, by when (see schema.ts).
  const tasks = [...r.tasks].sort((a, b) => (a.order ?? a._creationTime) - (b.order ?? b._creationTime)).map((t) => ({
    id: t._id,
    title: t.title,
    day: t.day,
    week: t.week,
    done: t.done,
    missed: t.missed,
    doneOn: t.doneOn,
    seq: t.seq,
    by: who(t.by),
    joint: t.joint,
    notes: [
      ...t.notes.map((n, index) => ({ by: who(n.by), text: n.text, index })),
      // A repeating to-do's notes show from the day they were written on.
      ...(t.routineId && t.day ? (routineNotes.get(t.routineId) ?? []) : []).flatMap((n, index) =>
        n.day <= t.day! ? [{ by: who(n.by), text: n.text, index, routine: true }] : [],
      ),
    ],
    goalId: t.goalId,
    routineId: t.routineId,
    time: t.time,
    minutes: t.minutes,
    unplanned: t.unplanned,
  }));

  return {
    tasks: tasks.filter((t) => !t.unplanned),
    unplanned: tasks.filter((t) => t.unplanned),
    goals: r.goals.map((g) => ({
      id: g._id,
      month: g.month,
      title: g.title,
      by: owner(g.by),
      priority: g.priority,
      start: g.start,
      end: g.end,
      reward: g.reward,
      doneOn: g.doneOn,
    })),
    years,
    habits: r.habits.map((h) => ({ month: h.month, by: who(h.by), title: h.title, days: h.days })),
    wins: r.wins.map((w) => ({ id: w._id, date: w.date, text: w.text, by: who(w.by), goalId: w.goalId, bucketId: w.bucketId })),
    reflections,
    routines: r.routines.map((x) => ({ id: x._id, title: x.title, by: who(x.by), days: x.days, start: x.start, joint: x.joint, time: x.time, minutes: x.minutes })),
  };
}

/**
 * Applies a change to the cached board straight away, so a tick or a keystroke shows before the
 * server answers. Convex swaps in the real result when the mutation lands. Before the live board
 * has arrived it works on the board saved from last time (boardCache.ts); Convex runs the change
 * again on the live board when that comes in, so nothing is lost or done twice.
 */
export function edit(store: OptimisticLocalStore, fn: (r: Loaded) => Partial<Loaded>) {
  const r = store.getQuery(api.boards.get, {}) ?? cachedBoard();
  if (!isLoaded(r)) return;
  store.setQuery(api.boards.get, {}, { ...r, ...fn(r) });
}

/** Resolves "me" / "pa" / "both" to what the server stores, for optimistic rows. */
export function idFor(r: Loaded, by: Owner): Id<"users"> | "both" {
  if (by === "both") return "both";
  if (by === "me") return r.me.id;
  return partnerOf(r)?.id ?? r.me.id;
}

/** A placeholder id for a row the server has not created yet. */
export const tempId = <T extends TableNames>() =>
  `tmp-${Math.random().toString(36).slice(2)}` as Id<T>;

/** True for a row that only exists in the optimistic cache so far; the server would reject its id. */
export const isTemp = (id: string) => id.startsWith("tmp-");
