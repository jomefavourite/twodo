export type Who = "me" | "pa";
/** Goals and bucket-list items can belong to one of you or to both. */
export type Owner = Who | "both";

/**
 * A note on a to-do. `index` is its place where it is stored: in the to-do's own notes, or with
 * `routine`, in its repeating to-do's notes (which carry on to later days).
 */
export type Note = { by: Who; text: string; index: number; routine?: boolean };

/**
 * A to-do. `day` is the ISO date it is planned for, or `null` while it sits in a week's list.
 * `week` is the ISO Monday of its week, or `null` for a goal step that is not scheduled yet.
 */
export type Task = {
  id: string;
  title: string;
  day: string | null;
  week: string | null;
  done: boolean;
  /** Marked as missed: the day went by without it. Never true together with `done`. */
  missed?: boolean;
  doneOn?: string | null;
  seq?: number;
  by: Who;
  /** Both of yours: it shows in both lists and either of you can change it. */
  joint?: boolean;
  notes?: Note[];
  /** Set when this to-do is an action step of a goal. */
  goalId?: string;
  /** Set when this to-do is one day's copy of a repeating to-do. */
  routineId?: string;
  /** "09:30" (24-hour): when on its day it's planned. Unset, it's any time that day. */
  time?: string;
  /** How long it takes, in minutes; only set with a `time`. */
  minutes?: number;
  /** Logged after the fact: done without being planned. Kept in `Board.unplanned`, not `tasks`. */
  unplanned?: boolean;
};

/** A time of day and how long it takes, for planning a to-do. */
export type When = { time: string; minutes?: number };

/** A to-do that comes back on set days of the week; `days` runs 0 (Monday) to 6 (Sunday). */
export type Routine = { id: string; title: string; by: Who; days: number[]; start: string; joint?: boolean; time?: string; minutes?: number };

export type Goal = {
  id: string;
  /** "2026-11" */
  month: string;
  title: string;
  by: Owner;
  /** 1 is the top priority. */
  priority: number;
  start?: string;
  end?: string;
  reward?: string;
  /** ISO date the last step was ticked; cleared if a step is unticked. */
  doneOn?: string | null;
};

export type BucketItem = { id: string; text: string; by: Owner; done: boolean };
export type YearPlan = { word: string; bucket: BucketItem[] };
/** One habit per person per month; `days` holds the ticked day numbers. */
export type Habit = { month: string; by: Who; title: string; days: number[] };
export type Win = { id: string; date: string; text: string; by: Who; goalId?: string; bucketId?: string };
export type Reflection = { lessons: string; grateful: string[]; grown: string[]; carry: string };

export const emptyReflection = (): Reflection => ({ lessons: "", grateful: ["", "", "", "", ""], grown: ["", "", "", "", ""], carry: "" });

/** Whether a to-do belongs in `who`'s list: theirs, or joint. */
export const isFor = (t: Pick<Task, "by" | "joint">, who: Who) => t.by === who || !!t.joint;

export const ACCENT = "#FF6A3D";

/** The board as one person sees it: "me" is them, "pa" their partner. */
export type Board = {
  /** The planned to-dos: on a day, in a week's list, or goal steps. */
  tasks: Task[];
  /** Things logged as done without being planned. They stay out of the day's lists, progress and streaks. */
  unplanned: Task[];
  goals: Goal[];
  years: Record<string, YearPlan>;
  habits: Habit[];
  wins: Win[];
  reflections: Record<string, Reflection>;
  routines: Routine[];
};
