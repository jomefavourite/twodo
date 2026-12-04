export type Who = "me" | "pa";
/** Goals and bucket-list items can belong to one of you or to both. */
export type Owner = Who | "both";

export type Note = { by: Who; text: string };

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
  doneOn?: string | null;
  seq?: number;
  by: Who;
  notes?: Note[];
  /** Set when this to-do is an action step of a goal. */
  goalId?: string;
  /** Set when this to-do is one day's copy of a repeating to-do. */
  routineId?: string;
};

/** A to-do that comes back on set days of the week; `days` runs 0 (Monday) to 6 (Sunday). */
export type Routine = { id: string; title: string; by: Who; days: number[]; start: string };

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

/** The most goals a month can hold. The server keeps the same limit (convex/goals.ts). */
export const GOALS_PER_MONTH = 8;

export const ACCENT = "#FF6A3D";

/** The board as one person sees it: "me" is them, "pa" their partner. */
export type Board = {
  tasks: Task[];
  goals: Goal[];
  years: Record<string, YearPlan>;
  habits: Habit[];
  wins: Win[];
  reflections: Record<string, Reflection>;
  routines: Routine[];
};
