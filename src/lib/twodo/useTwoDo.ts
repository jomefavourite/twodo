"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useAuthActions } from "@convex-dev/auth/react";
import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { emptyReflection, isFor, type Board, type Goal, type Note, type Owner, type Reflection, type Task, type When, type Who } from "./data";
import { takeStarter } from "./starter";
import { addDays, addMonths, dayDate, fromIso, mondayOf, monthKey, todayIso, weekDays, weekLabel, yearOf } from "./dates";
import { cachedBoard, clearBoardCache, readBoardCache, writeBoardCache } from "./boardCache";
import { edit, idFor, isLoaded, isTemp, partnerOf, tempId, toBoard, type Loaded } from "./sync";
import { GOAL_PATH, goalTabOf, VIEW_PATH, viewOf, type GoalTab } from "./routes";
import { copy } from "./copy";
import { repeatPhrase, weekdayIndex } from "./repeat";
import { squarePhoto } from "./photo";
import { deviceZone, whenLabel } from "./time";

export type Screen = "loading" | "lock" | "create" | "app";
export type { GoalTab, View } from "./routes";

/** What lives on this device only: the month you were planning, and passing UI state. */
type Ui = {
  /** The screen asked for; the real one also depends on sign-in and board (see `screen` below). */
  screen: Exclude<Screen, "loading">;
  keyInput: string;
  lockError: string;
  shakeN: number;
  copied: boolean;
  /** ISO Monday of the week the board is showing. */
  viewWeek: string;
  /** ISO date of the day panel. */
  selDay: string;
  /** "2026-11": the month open in the goal planner. */
  goalMonth: string;
  /** Sink checked to-dos to the bottom of each day's list. */
  doneLast: boolean;
  openNote: string | null;
  noteInput: string;
  burst: number;
  justDone: string | null;
  toast: string;
  toastN: number;
  toastOn: boolean;
};

const PREFS_KEY = "twodo-prefs";
/** The local-only board kept its tabs here; they carry over once. */
const OLD_KEY = "twodo-board-v2";
const PREFS = ["goalMonth", "doneLast"] as const satisfies readonly (keyof Ui)[];

const EMPTY: Board = { tasks: [], unplanned: [], goals: [], years: {}, habits: [], wins: [], reflections: {}, routines: [] };

function initialUi(): Ui {
  const today = todayIso();
  const base: Ui = {
    screen: "lock",
    keyInput: "",
    lockError: "",
    shakeN: 0,
    copied: false,
    viewWeek: mondayOf(today),
    selDay: today,
    goalMonth: monthKey(today),
    doneLast: false,
    openNote: null,
    noteInput: "",
    burst: 0,
    justDone: null,
    toast: "",
    toastN: 0,
    toastOn: false,
  };
  // This hook only runs in the browser (the app is loaded with ssr: false).
  try {
    const raw = window.localStorage.getItem(PREFS_KEY) ?? window.localStorage.getItem(OLD_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Ui>;
      for (const k of PREFS) if (saved[k] !== undefined) (base as Record<string, unknown>)[k] = saved[k];
    }
  } catch {}
  return base;
}

/** Days in a row, counting back from yesterday, where everything planned for `who` got done. */
function streakFor(tasks: Task[], who: Who, today: string) {
  const byDay = new Map<string, { n: number; done: number }>();
  for (const t of tasks) {
    if (!isFor(t, who) || !t.day || t.day >= today) continue;
    const d = byDay.get(t.day) ?? { n: 0, done: 0 };
    d.n += 1;
    if (t.done) d.done += 1;
    byDay.set(t.day, d);
  }
  let streak = 0;
  // Days with nothing planned neither count nor break the streak.
  for (let day = addDays(today, -1), i = 0; i < 366; i++, day = addDays(day, -1)) {
    const d = byDay.get(day);
    if (!d) continue;
    if (d.done < d.n) break;
    streak += 1;
  }
  return streak;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function useTwoDo() {
  const [ui, setUi] = useState<Ui>(initialUi);
  const router = useRouter();
  const pathname = usePathname();
  const view = viewOf(pathname);
  const goalTab = goalTabOf(pathname);
  // Timers read the latest state through this ref.
  const uiRef = useRef(ui);
  useEffect(() => {
    uiRef.current = ui;
  }, [ui]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const today = todayIso();
  const thisWeek = mondayOf(today);

  // ---- server state ----
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  // Asked for straight away rather than once sign-in is confirmed: the server takes the saved token
  // before this query, so the board comes back with the sign-in instead of a round trip after it.
  // Signed out, it just returns null.
  const live = useQuery(api.boards.get, {});
  // The board saved last time draws straight away while the connection and sign-in finish; the
  // live one takes over as soon as it arrives (see boardCache.ts).
  const [cached] = useState(readBoardCache);
  const waiting = authLoading || (isAuthenticated && live === undefined);
  // Signing out drops the saved copy (cachedBoard() turns null), so a sign-in on this same page can't show it.
  const hasCache = !!cached && cachedBoard() !== null;
  const fromCache = hasCache && waiting && !isLoaded(live);
  const data = fromCache ? cached : live;
  // A tap before the live board arrives lays its change over the saved board (see `edit` in
  // sync.ts), which counts as a result: keep showing the board rather than the loading screen.
  const early = hasCache && waiting;
  const loaded = isLoaded(data) ? data : null;
  useEffect(() => {
    if (isLoaded(live)) {
      // Saved a moment after it settles, not on every keystroke's optimistic change.
      const id = setTimeout(() => writeBoardCache(live), 400);
      return () => clearTimeout(id);
    }
    // Signed out, or signed in without a board: nothing to show next time.
    if (!authLoading && (!isAuthenticated || live !== undefined)) clearBoardCache();
  }, [live, authLoading, isAuthenticated]);
  const board = useMemo(() => (loaded ? toBoard(loaded) : EMPTY), [loaded]);
  // Once signed in, tell the server this device's time zone: reminders and the calendar feed read
  // to-dos' times in it. It skips the write when nothing changed.
  const sendZone = useMutation(api.profile.setZone);
  const signedIn = isLoaded(live);
  useEffect(() => {
    const tz = deviceZone();
    if (signedIn && tz) sendZone({ tz }).catch(() => {});
  }, [signedIn, sendZone]);
  const { signOut } = useAuthActions();
  const { signIn: googleSignIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();

  const patch = useCallback((p: Partial<Ui> | ((prev: Ui) => Partial<Ui>)) => {
    setUi((prev) => ({ ...prev, ...(typeof p === "function" ? p(prev) : p) }));
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    try {
      const out: Record<string, unknown> = {};
      for (const k of PREFS) out[k] = ui[k];
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(out));
    } catch {}
  }, [ui]);

  const say = useCallback(
    (msg: string) => {
      const n = uiRef.current.toastN + 1;
      patch({ toast: msg, toastN: n, toastOn: true });
      later(() => {
        if (uiRef.current.toastN === n) patch({ toastOn: false });
      }, 2200);
    },
    [patch, later],
  );

  /** Runs a mutation; if the server turns it down, says why instead of failing silently. */
  const run = (p: Promise<unknown>) =>
    p.catch((e: unknown) => {
      const code = e instanceof ConvexError ? String(e.data) : "";
      if (code === "NO_PARTNER") return say("Your partner hasn't joined yet");
      if (code === "NOT_YOURS") return say("Only the one who added it can change that");
      if (code === "BAD_TIME") return say("That time didn't look right. Try again.");
      say("Couldn't save that. Check your connection and try again.");
    });

  // ---- mutations, each drawn on screen before the server answers ----
  const m = {
    toggle: useMutation(api.tasks.toggle).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        tasks: r.tasks.map((t) =>
          t._id === a.id
            ? { ...t, done: !t.done, doneOn: t.done ? null : a.doneOn, seq: t.done ? t.seq : Date.now(), missed: t.done ? t.missed : undefined, unplanned: t.done ? undefined : t.unplanned }
            : t,
        ),
      })),
    ),
    setDay: useMutation(api.tasks.setDay).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ tasks: r.tasks.map((t) => (t._id === a.id ? { ...t, day: a.day, week: a.week, done: false, doneOn: null, missed: undefined, unplanned: undefined, order: t.day !== a.day || t.week !== a.week ? Date.now() : t.order } : t)) })),
    ),
    reorder: useMutation(api.tasks.reorder).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const place = new Map(a.ids.map((id, i) => [id, i]));
        return { tasks: r.tasks.map((t) => (place.has(t._id) ? { ...t, order: place.get(t._id) } : t)) };
      }),
    ),
    setMissed: useMutation(api.tasks.setMissed).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        tasks: r.tasks.map((t) => (t._id !== a.id ? t : a.missed ? { ...t, missed: true, done: false, doneOn: null } : { ...t, missed: undefined })),
      })),
    ),
    sendStep: useMutation(api.tasks.sendStep).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ tasks: r.tasks.map((t) => (t._id === a.id ? { ...t, week: a.week, day: null, order: Date.now() } : t)) })),
    ),
    removeTask: useMutation(api.tasks.remove).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ tasks: r.tasks.filter((t) => t._id !== a.id) })),
    ),
    photoUploadUrl: useMutation(api.profile.photoUploadUrl),
    setPhoto: useMutation(api.profile.setPhoto),
    removePhoto: useMutation(api.profile.removePhoto).withOptimisticUpdate((st) =>
      edit(st, (r) => ({
        me: { ...r.me, photo: "" },
        board: { ...r.board, members: r.board.members.map((x) => (x.id === r.me.id ? { ...x, photo: "" } : x)) },
      })),
    ),
    setName: useMutation(api.profile.setName).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const displayName = a.name.trim().replace(/\s+/g, " ").slice(0, 40);
        return {
          me: { ...r.me, displayName },
          board: { ...r.board, members: r.board.members.map((x) => (x.id === r.me.id ? { ...x, displayName } : x)) },
        };
      }),
    ),
    addRoutine: useMutation(api.routines.add).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const id = tempId<"routines">();
        const title = a.title.trim();
        const routine = { _id: id, _creationTime: Date.now(), boardId: r.board.id, title, by: r.me.id, days: a.days, start: a.start, skipped: [], joint: a.joint, time: a.time, minutes: a.time ? a.minutes : undefined };
        // Its first day shows straight away; the rest of the week arrives from the server a moment later.
        const first = a.days.includes(weekdayIndex(a.start))
          ? [{ _id: tempId<"tasks">(), _creationTime: Date.now(), boardId: r.board.id, title, day: a.start, week: mondayOf(a.start), done: false, by: r.me.id, notes: [], routineId: id, joint: a.joint, time: routine.time, minutes: routine.minutes }]
          : [];
        return { routines: [...r.routines, routine], tasks: [...r.tasks, ...first] };
      }),
    ),
    setRoutineDays: useMutation(api.routines.setDays).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        routines: r.routines.map((x) => (x._id === a.id ? { ...x, days: a.days } : x)),
        tasks: r.tasks.filter((t) => !(t.routineId === a.id && !t.done && t.day && t.day >= a.today && !a.days.includes(weekdayIndex(t.day)))),
      })),
    ),
    stopRoutine: useMutation(api.routines.stop).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        routines: r.routines.filter((x) => x._id !== a.id),
        tasks: r.tasks.filter((t) => !(t.routineId === a.id && !t.done && (t.day ?? "") >= a.today)),
      })),
    ),
    addTask: useMutation(api.tasks.add).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        tasks: [
          ...r.tasks,
          { _id: tempId<"tasks">(), _creationTime: Date.now(), boardId: r.board.id, title: a.title.trim(), day: a.day, week: a.week, done: false, by: r.me.id, notes: [], joint: a.joint, time: a.time, minutes: a.time ? a.minutes : undefined },
        ],
      })),
    ),
    logTask: useMutation(api.tasks.log).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        tasks: [
          ...r.tasks,
          {
            _id: tempId<"tasks">(), _creationTime: Date.now(), boardId: r.board.id, title: a.title.trim(), day: a.day, week: a.week,
            done: true, doneOn: a.doneOn, seq: Date.now(), by: r.me.id, notes: [], unplanned: true,
          },
        ],
      })),
    ),
    renameTask: useMutation(api.tasks.rename).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const title = a.title.trim().slice(0, 300);
        const routineId = r.tasks.find((t) => t._id === a.id)?.routineId;
        const renamed = (t: Loaded["tasks"][number]) =>
          t._id === a.id || (routineId !== undefined && t.routineId === routineId && !t.done && (t.day ?? "") >= a.today);
        return {
          tasks: r.tasks.map((t) => (renamed(t) ? { ...t, title } : t)),
          routines: routineId ? r.routines.map((x) => (x._id === routineId ? { ...x, title } : x)) : r.routines,
        };
      }),
    ),
    setTime: useMutation(api.tasks.setTime).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const when = { time: a.time ?? undefined, minutes: a.time ? a.minutes : undefined };
        const routineId = r.tasks.find((t) => t._id === a.id)?.routineId;
        const follows = (t: Loaded["tasks"][number]) =>
          t._id === a.id || (routineId !== undefined && t.routineId === routineId && !t.done && (t.day ?? "") >= a.today);
        return {
          tasks: r.tasks.map((t) => (follows(t) ? { ...t, ...when } : t)),
          routines: routineId ? r.routines.map((x) => (x._id === routineId ? { ...x, ...when } : x)) : r.routines,
        };
      }),
    ),
    addNote: useMutation(api.tasks.addNote).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const task = r.tasks.find((t) => t._id === a.id);
        const text = a.text.trim();
        // A repeating to-do's copy on a day: the note goes on the routine (see convex/tasks.ts).
        if (task?.routineId && task.day && r.routines.some((x) => x._id === task.routineId)) {
          const note = { by: r.me.id, text, day: task.day };
          return { routines: r.routines.map((x) => (x._id === task.routineId ? { ...x, notes: [...(x.notes ?? []), note] } : x)) };
        }
        return { tasks: r.tasks.map((t) => (t._id === a.id ? { ...t, notes: [...t.notes, { by: r.me.id, text }] } : t)) };
      }),
    ),
    setJoint: useMutation(api.tasks.setJoint).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const joint = a.joint || undefined;
        const routineId = r.tasks.find((t) => t._id === a.id)?.routineId;
        const follows = (t: Loaded["tasks"][number]) =>
          t._id === a.id || (routineId !== undefined && t.routineId === routineId && !t.done && (t.day ?? "") >= a.today);
        return {
          tasks: r.tasks.map((t) => (follows(t) ? { ...t, joint } : t)),
          routines: routineId ? r.routines.map((x) => (x._id === routineId ? { ...x, joint } : x)) : r.routines,
        };
      }),
    ),
    removeNote: useMutation(api.tasks.removeNote).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        if (a.routine) {
          const routineId = r.tasks.find((t) => t._id === a.id)?.routineId;
          return {
            routines: r.routines.map((x) =>
              x._id === routineId && x.notes?.[a.index]?.text === a.text ? { ...x, notes: x.notes.filter((_, i) => i !== a.index) } : x,
            ),
          };
        }
        return {
          tasks: r.tasks.map((t) =>
            t._id === a.id && t.notes[a.index]?.text === a.text ? { ...t, notes: t.notes.filter((_, i) => i !== a.index) } : t,
          ),
        };
      }),
    ),
    addGoal: useMutation(api.goals.add).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        goals: [
          ...r.goals,
          {
            _id: tempId<"goals">(), _creationTime: Date.now(), boardId: r.board.id, month: a.month, title: a.title.trim(), by: idFor(r, a.by),
            priority: r.goals.filter((g) => g.month === a.month).length + 1,
          },
        ],
      })),
    ),
    updateGoal: useMutation(api.goals.update).withOptimisticUpdate((st, { id, by, ...change }) =>
      edit(st, (r) => ({ goals: r.goals.map((g) => (g._id === id ? { ...g, ...change, ...(by ? { by: idFor(r, by) } : {}) } : g)) })),
    ),
    removeGoal: useMutation(api.goals.remove).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ goals: r.goals.filter((g) => g._id !== a.id) })),
    ),
    moveGoal: useMutation(api.goals.move).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const goal = r.goals.find((g) => g._id === a.id);
        const other = goal && r.goals.find((g) => g.month === goal.month && g.priority === goal.priority + a.dir);
        if (!goal || !other) return {};
        return {
          goals: r.goals.map((g) =>
            g._id === goal._id ? { ...g, priority: other.priority } : g._id === other._id ? { ...g, priority: goal.priority } : g,
          ),
        };
      }),
    ),
    addStep: useMutation(api.goals.addStep).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const goal = r.goals.find((g) => g._id === a.goalId);
        if (!goal) return {};
        const by = goal.by === "both" ? r.me.id : goal.by;
        return {
          tasks: [
            ...r.tasks,
            { _id: tempId<"tasks">(), _creationTime: Date.now(), boardId: r.board.id, title: a.title.trim(), day: null, week: null, done: false, by, notes: [], goalId: goal._id },
          ],
          goals: r.goals.map((g) => (g._id === goal._id ? { ...g, doneOn: null } : g)),
        };
      }),
    ),
    carryGoal: useMutation(api.goals.carry),
    setWord: useMutation(api.plans.setWord).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const has = r.years.some((y) => y.year === a.year);
        return {
          years: has
            ? r.years.map((y) => (y.year === a.year ? { ...y, word: a.word } : y))
            : [...r.years, { _id: tempId<"years">(), _creationTime: Date.now(), boardId: r.board.id, year: a.year, word: a.word }],
        };
      }),
    ),
    addBucket: useMutation(api.plans.addBucket).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        bucket: [
          ...r.bucket,
          { _id: tempId<"bucket">(), _creationTime: Date.now(), boardId: r.board.id, year: a.year, text: a.text.trim(), by: idFor(r, a.by), done: false },
        ],
      })),
    ),
    updateBucket: useMutation(api.plans.updateBucket).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const text = a.text?.trim();
        const by = a.by ? idFor(r, a.by) : undefined;
        const ticked = r.bucket.some((b) => b._id === a.id && b.done);
        return {
          bucket: r.bucket.map((b) => (b._id === a.id ? { ...b, ...(text ? { text } : {}), ...(by ? { by } : {}) } : b)),
          ...(ticked && text ? { wins: r.wins.map((w) => (w.bucketId === a.id ? { ...w, text: `Bucket list: ${text}` } : w)) } : {}),
        };
      }),
    ),
    toggleBucket: useMutation(api.plans.toggleBucket).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ bucket: r.bucket.map((b) => (b._id === a.id ? { ...b, done: !b.done } : b)) })),
    ),
    removeBucket: useMutation(api.plans.removeBucket).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ bucket: r.bucket.filter((b) => b._id !== a.id), wins: r.wins.filter((w) => w.bucketId !== a.id) })),
    ),
    setHabit: useMutation(api.plans.setHabit).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const by = idFor(r, a.by) as (typeof r.habits)[number]["by"];
        const has = r.habits.some((h) => h.month === a.month && h.by === by);
        return {
          habits: has
            ? r.habits.map((h) => (h.month === a.month && h.by === by ? { ...h, title: a.title } : h))
            : [...r.habits, { _id: tempId<"habits">(), _creationTime: Date.now(), boardId: r.board.id, month: a.month, by, title: a.title, days: [] }],
        };
      }),
    ),
    toggleHabitDay: useMutation(api.plans.toggleHabitDay).withOptimisticUpdate((st, a) =>
      edit(st, (r) => {
        const by = idFor(r, a.by) as (typeof r.habits)[number]["by"];
        const has = r.habits.some((h) => h.month === a.month && h.by === by);
        const list = has
          ? r.habits
          : [...r.habits, { _id: tempId<"habits">(), _creationTime: Date.now(), boardId: r.board.id, month: a.month, by, title: "", days: [] }];
        return {
          habits: list.map((h) =>
            h.month === a.month && h.by === by
              ? { ...h, days: h.days.includes(a.day) ? h.days.filter((d) => d !== a.day) : [...h.days, a.day].sort((x, y) => x - y) }
              : h,
          ),
        };
      }),
    ),
    addWin: useMutation(api.plans.addWin).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({
        wins: [...r.wins, { _id: tempId<"wins">(), _creationTime: Date.now(), boardId: r.board.id, date: a.today, text: a.text.trim(), by: r.me.id }],
      })),
    ),
    removeWin: useMutation(api.plans.removeWin).withOptimisticUpdate((st, a) =>
      edit(st, (r) => ({ wins: r.wins.filter((w) => w._id !== a.id) })),
    ),
    setReflection: useMutation(api.plans.setReflection).withOptimisticUpdate((st, { year, ...change }) =>
      edit(st, (r) => {
        const has = r.reflections.some((x) => x.year === year);
        return {
          reflections: has
            ? r.reflections.map((x) => (x.year === year ? { ...x, ...change } : x))
            : [...r.reflections, { _id: tempId<"reflections">(), _creationTime: Date.now(), boardId: r.board.id, year, ...emptyReflection(), ...change }],
        };
      }),
    ),
    create: useMutation(api.boards.create),
    reroll: useMutation(api.boards.reroll),
    join: useMutation(api.boards.join),
  };

  /** Stamps the ticked row (by `justDone`), with a toast. */
  const celebrate = (id: string | null, toast: string) => {
    const n = ui.burst + 1;
    patch({ burst: n, justDone: id });
    say(toast);
    later(() => {
      if (uiRef.current.burst === n) patch({ justDone: null });
    }, copy.burstMs);
    return n;
  };

  // ---- the goal picked on the landing page, added once there is a board to put it on ----
  const startGoal = useMutation(api.goals.start);
  const boardId = loaded?.board.id;
  useEffect(() => {
    if (!boardId) return;
    const starter = takeStarter();
    if (!starter) return;
    startGoal({ month: monthKey(today), week: thisWeek, ...starter })
      .then((added) => added && say(`“${starter.title}” is on this month's goals, with its steps in this week`))
      .catch(() => say("Couldn't add your first goal. You can add it under Goals."));
    // Runs once per board: `takeStarter` forgets the goal as soon as it is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  // ---- sign-in and board key ----
  const fail = (msg: string) => patch({ lockError: msg, shakeN: ui.shakeN + 1 });

  const signIn = async () => {
    patch({ lockError: "" });
    const res = await googleSignIn();
    if ("error" in res && res.error) fail("Couldn't reach Google. Check your connection and try again.");
  };

  // A failed Google round trip comes back as a flow error after the redirect.
  const googleError =
    flowError?.error === "ACCESS_DENIED"
      ? "Google sign-in was cancelled."
      : flowError
        ? "Google sign-in didn't finish. Try again."
        : "";

  /** Joins the partner's board with the key typed on the lock screen. */
  const unlock = async () => {
    const k = ui.keyInput.trim();
    if (!k) return fail(copy.lockErrors.empty);
    try {
      const res = await m.join({ key: k });
      if (res === "ok") return patch({ screen: "app", lockError: "", keyInput: "" });
      fail(res === "full" ? copy.lockErrors.full : res === "own" ? copy.lockErrors.own : copy.lockErrors.unknown);
    } catch {
      fail("Couldn't reach the board. Check your connection and try again.");
    }
  };

  /**
   * Joins the board your partner made, from a board of your own you're still alone on. With
   * `bring`, your to-dos, goals, repeats and the rest move across with you. Returns an error to show,
   * or "" once you're in.
   */
  const joinPartner = async (key: string, bring: boolean) => {
    const k = key.trim();
    if (!k) return copy.lockErrors.empty;
    try {
      const res = await m.join({ key: k, bring });
      if (res === "ok") {
        patch({ screen: "app" });
        say(bring ? "You're on your partner's board, with your things" : "You're on your partner's board");
        return "";
      }
      return res === "full" ? copy.lockErrors.full : res === "own" ? copy.lockErrors.own : copy.lockErrors.unknown;
    } catch {
      return "Couldn't reach the board. Check your connection and try again.";
    }
  };

  /** Makes a board and its key, or a new key while nobody else has joined. */
  const generate = () => {
    patch({ copied: false });
    run(loaded ? m.reroll() : m.create());
  };

  const newKey = loaded?.board.key ?? "";
  const copyKey = () => {
    navigator.clipboard?.writeText(newKey).catch(() => {});
    patch({ copied: true });
    later(() => patch({ copied: false }), 1800);
  };

  /** Opens the key screen again from the board, to share the key or check who holds it. */
  const showKey = () => patch({ screen: "create", copied: false });

  const logOut = async () => {
    clearBoardCache();
    await signOut();
    patch({ screen: "lock", keyInput: "", lockError: "", openNote: null });
  };

  // ---- week navigation ----
  const showWeek = (monday: string) =>
    patch({ viewWeek: monday, selDay: monday === thisWeek ? today : monday, openNote: null, noteInput: "" });
  const stepWeek = (n: number) => showWeek(addDays(ui.viewWeek, 7 * n));
  const goToday = () => showWeek(thisWeek);

  // ---- tasks ----
  const goalOf = (t?: Task) => (t?.goalId ? board.goals.find((g) => g.id === t.goalId) : undefined);

  /**
   * Whether you may change a to-do (tick, mark missed, edit, move, reorder, delete): yours, joint, or
   * a step of a goal you share. The server checks the same (convex/lib.ts). Notes are open to both.
   */
  const canChange = (t: Task) => t.by === "me" || !!t.joint || goalOf(t)?.by === "both";
  /** Checks `id` can be changed; if it's your partner's, says so and returns false. */
  const mayChange = (id: string) => {
    const t = board.tasks.find((x) => x.id === id) ?? board.unplanned.find((x) => x.id === id);
    if (!t || isTemp(id)) return false;
    if (canChange(t)) return true;
    say(`That's ${paName}'s to-do`);
    return false;
  };

  const toggle = (id: string) => {
    const t = board.tasks.find((x) => x.id === id);
    if (!t || !mayChange(id)) return;
    run(m.toggle({ id: t.id as Id<"tasks">, today, doneOn: dayDate(today) }));
    if (t.done) return;

    const goal = goalOf(t);
    const steps = goal ? board.tasks.filter((x) => x.goalId === goal.id) : [];
    if (goal && !goal.doneOn && steps.every((x) => x.done || x.id === id)) {
      celebrate(id, copy.goalDone(goal.title, goal.reward));
      return;
    }
    const todays = board.tasks.filter((x) => x.day === today);
    const cleared = t.day === today && todays.every((x) => x.done || x.id === id);
    celebrate(id, copy.celebrate({ n: ui.burst + 1, cleared, streak }));
  };

  /** Plans a to-do for a day, or with `null` puts it back in the list of the week being shown. */
  const setDay = (id: string, day: string | null) => {
    if (!mayChange(id)) return;
    run(m.setDay({ id: id as Id<"tasks">, day, week: day ? mondayOf(day) : ui.viewWeek }));
  };

  const assign = (id: string, day: string) => {
    setDay(id, day);
    say(copy.planned(fromIso(day).toLocaleDateString("en-US", { weekday: "long" })));
  };

  const remove = (id: string) => {
    if (mayChange(id)) run(m.removeTask({ id: id as Id<"tasks"> }));
  };

  /** Sets the name you go by on the board; an empty name goes back to your Google first name. */
  const setName = (name: string) => {
    run(m.setName({ name }));
    say(name.trim() ? "Name saved" : "Back to your Google name");
  };

  /**
   * Crops and shrinks a picked photo, uploads it and makes it your avatar. Resolves true when it's
   * on, false (after saying why) when it couldn't be used.
   */
  const uploadPhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      say("Pick a photo (JPG, PNG or HEIC)");
      return false;
    }
    let blob: Blob;
    try {
      blob = await squarePhoto(file);
    } catch {
      say("That photo couldn't be opened. Try another one.");
      return false;
    }
    try {
      const url = await m.photoUploadUrl({});
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
      if (!res.ok) throw new Error(String(res.status));
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      if ((await m.setPhoto({ storageId })) !== "ok") {
        say("That photo couldn't be used. Try another one.");
        return false;
      }
      say("Photo updated");
      return true;
    } catch {
      say("Couldn't upload that. Check your connection and try again.");
      return false;
    }
  };
  const removePhoto = () => {
    run(m.removePhoto({}));
    say("Photo removed");
  };

  // ---- repeating to-dos ----
  const routineOf = (t: Task) => (t.routineId ? board.routines.find((r) => r.id === t.routineId) : undefined);

  /** Starts a to-do that repeats on `days` (0 is Monday) from `start`, at `when` if given. True when it was added. */
  const addRoutine = (title: string, days: number[], start: string, joint = false, when?: When | null) => {
    if (!title.trim() || days.length === 0) return false;
    run(m.addRoutine({ title, days, start, joint, ...(when ? { time: when.time, minutes: when.minutes } : {}) }));
    say(`Repeats ${repeatPhrase(days)}${when ? ` at ${whenLabel({ time: when.time })}` : ""}`);
    return true;
  };
  const routineMine = (id: string) => {
    const r = board.routines.find((x) => x.id === id);
    if (!r || isTemp(id)) return false;
    if (r.by === "me" || r.joint) return true;
    say(`That's ${paName}'s to-do`);
    return false;
  };
  const setRoutineDays = (id: string, days: number[]) => {
    if (!routineMine(id) || days.length === 0) return;
    run(m.setRoutineDays({ id: id as Id<"routines">, days, today }));
  };
  const stopRoutine = (id: string) => {
    if (!routineMine(id)) return;
    run(m.stopRoutine({ id: id as Id<"routines">, today }));
    say("Stopped repeating");
  };

  // Each week's copies of the repeating to-dos are made when that week is opened (this week or
  // later; past weeks stay as they were). The server never makes a day twice, so calling again is safe.
  const fillWeek = useMutation(api.routines.fillWeek);
  const routineKey = board.routines.map((r) => `${r.id}:${r.days.join("")}`).join("|");
  const hasBoard = !!loaded;
  useEffect(() => {
    if (!hasBoard || !routineKey || ui.viewWeek < thisWeek) return;
    fillWeek({ week: ui.viewWeek, today }).catch(() => {});
  }, [hasBoard, routineKey, ui.viewWeek, thisWeek, today, fillWeek]);

  /** Returns true when a task was added, so the caller can clear its field. `when` plans it for a time of its day. */
  const addTask = (title: string, day: string | null, joint = false, when?: When | null) => {
    if (!title.trim()) return false;
    run(m.addTask({ title, day, week: day ? mondayOf(day) : ui.viewWeek, joint, ...(when && day ? { time: when.time, minutes: when.minutes } : {}) }));
    return true;
  };

  /**
   * Plans a to-do for a time of its day, or with `null` for any time that day. A repeating to-do's
   * later days follow, as renaming does.
   */
  const setTime = (id: string, when: When | null) => {
    if (!mayChange(id)) return;
    run(m.setTime({ id: id as Id<"tasks">, time: when?.time ?? null, ...(when?.minutes ? { minutes: when.minutes } : {}), today }));
    say(when ? `Planned for ${whenLabel(when)}` : "Any time that day");
  };

  /**
   * Logs something you just had to do, already done, on `day` (today or earlier). It stays out of
   * the day's list and progress. Returns true when it was logged, so the caller can clear its field.
   */
  const logUnplanned = (title: string, day: string) => {
    if (!title.trim()) return false;
    if (day > today) {
      say("You can log what you did today or earlier");
      return false;
    }
    run(m.logTask({ title, day, week: mondayOf(day), doneOn: dayDate(day) }));
    say(copy.unplannedLogged);
    return true;
  };

  /** Gives a to-do a new title; an empty one is ignored. A repeating to-do's later days follow. */
  const renameTask = (id: string, title: string) => {
    const t = board.tasks.find((x) => x.id === id);
    if (!t || !title.trim() || title.trim() === t.title || !mayChange(id)) return;
    run(m.renameTask({ id: id as Id<"tasks">, title, today }));
  };

  const addNote = (id: string) => {
    const text = ui.noteInput.trim();
    if (!text || isTemp(id)) return;
    run(m.addNote({ id: id as Id<"tasks">, text }));
    patch({ noteInput: "" });
  };

  /** Deletes one of your own notes from a to-do. */
  const removeNote = (id: string, note: Note) => {
    if (note.by !== "me" || isTemp(id)) return;
    run(m.removeNote({ id: id as Id<"tasks">, index: note.index, text: note.text, routine: note.routine }));
  };

  /** Saves a list's new order after a drag: `ids` is the whole list, top to bottom. */
  const reorder = (ids: string[]) => {
    if (!ids.every(mayChange)) return;
    run(m.reorder({ ids: ids as Id<"tasks">[] }));
  };

  /** Marks a to-do as missed, or takes that back. */
  const setMissed = (id: string, missed: boolean) => {
    if (!mayChange(id)) return;
    run(m.setMissed({ id: id as Id<"tasks">, missed }));
  };

  /** Makes a to-do joint, or just yours again. Only the one who added it can. */
  const setJoint = (id: string, joint: boolean) => {
    const t = board.tasks.find((x) => x.id === id);
    if (!t || isTemp(id) || t.by !== "me") return;
    run(m.setJoint({ id: id as Id<"tasks">, joint, today }));
    say(joint ? `Now a joint to-do with ${paName}` : "Now just yours");
  };

  const toggleNote = (id: string) => patch((p) => ({ openNote: p.openNote === id ? null : id, noteInput: "" }));

  // ---- goals ----
  const openMonth = (month: string) => {
    patch({ goalMonth: month });
    if (pathname !== GOAL_PATH.month) router.push(GOAL_PATH.month);
  };
  /** Opens the profile at its calendar sync settings. */
  const openProfile = () => router.push(`${VIEW_PATH.profile}#calendar`);
  /** Opens a goal-planner page: year, month, wins or reflections. */
  const openGoalTab = (tab: GoalTab) => router.push(GOAL_PATH[tab]);

  /** Shows a week on the board page, with `day` selected if given. */
  const openWeek = (monday: string, day?: string) => {
    showWeek(monday);
    if (day) patch({ selDay: day });
    router.push(VIEW_PATH.week);
  };
  const stepMonth = (n: number) => patch((p) => ({ goalMonth: addMonths(p.goalMonth, n) }));

  const addGoal = (month: string, title: string, by: Owner) => {
    if (!title.trim()) return false;
    run(m.addGoal({ month, title, by }));
    return true;
  };

  const updateGoal = (id: string, change: Partial<Goal>) => {
    if (isTemp(id)) return;
    const { title, by, start, end, reward } = change;
    // Only the fields being changed are sent.
    const fields = Object.fromEntries(Object.entries({ title, by, start, end, reward }).filter(([, v]) => v !== undefined));
    run(m.updateGoal({ id: id as Id<"goals">, ...fields }));
  };

  /** Deleting a goal drops its unscheduled steps; planned or done ones stay as plain to-dos. */
  const removeGoal = (id: string) => {
    if (!isTemp(id)) run(m.removeGoal({ id: id as Id<"goals"> }));
  };

  /** Swaps a goal with its neighbour in the month's priority order. */
  const moveGoal = (id: string, dir: -1 | 1) => {
    if (!isTemp(id)) run(m.moveGoal({ id: id as Id<"goals">, dir }));
  };

  const addStep = (goalId: string, title: string) => {
    if (!title.trim() || isTemp(goalId) || !board.goals.some((g) => g.id === goalId)) return false;
    run(m.addStep({ goalId: goalId as Id<"goals">, title }));
    return true;
  };

  /** Puts a step in a week's list (`null` takes it back off the board). */
  const sendStep = (id: string, week: string | null) => {
    if (!mayChange(id)) return;
    run(m.sendStep({ id: id as Id<"tasks">, week }));
    if (week) say(`Added to the week of ${weekLabel(week)}`);
  };

  // ---- year, habits, wins, reflections ----
  const yearPlan = (year: number) => board.years[String(year)] ?? { word: "", bucket: [] };

  const setWord = (year: number, word: string) => run(m.setWord({ year, word }));

  const addBucket = (year: number, text: string, by: Owner) => {
    if (!text.trim()) return false;
    run(m.addBucket({ year, text, by }));
    return true;
  };

  /** Changes a bucket-list item's text or whose it is. An empty text keeps the old one. */
  const updateBucket = (id: string, change: { text?: string; by?: Owner }) => {
    if (isTemp(id)) return;
    const item = Object.values(board.years).flatMap((y) => y.bucket).find((b) => b.id === id);
    if (!item) return;
    const text = change.text?.trim();
    const fields = {
      ...(text && text !== item.text ? { text } : {}),
      ...(change.by && change.by !== item.by ? { by: change.by } : {}),
    };
    if (Object.keys(fields).length) run(m.updateBucket({ id: id as Id<"bucket">, ...fields }));
  };

  const toggleBucket = (year: number, id: string) => {
    const item = yearPlan(year).bucket.find((b) => b.id === id);
    if (!item || isTemp(id)) return;
    run(m.toggleBucket({ id: id as Id<"bucket">, today }));
    if (!item.done) celebrate(id, copy.goalDone(item.text));
  };

  const removeBucket = (_year: number, id: string) => {
    if (!isTemp(id)) run(m.removeBucket({ id: id as Id<"bucket"> }));
  };

  const habitFor = (month: string, by: Who) => board.habits.find((h) => h.month === month && h.by === by);
  const setHabit = (month: string, by: Who, title: string) => run(m.setHabit({ month, by, title }));
  const toggleHabitDay = (month: string, by: Who, day: number) => run(m.toggleHabitDay({ month, by, day }));

  const addWin = (text: string) => {
    if (!text.trim()) return false;
    run(m.addWin({ text, today }));
    return true;
  };
  const removeWin = (id: string) => {
    if (!isTemp(id)) run(m.removeWin({ id: id as Id<"wins"> }));
  };

  const reflectionFor = (year: number) => board.reflections[String(year)] ?? emptyReflection();
  const setReflection = (year: number, change: Partial<Reflection>) => run(m.setReflection({ year, ...change }));

  /** Copies an unfinished goal, with its open steps, into January of the next year. */
  const carryGoal = (id: string) => {
    if (isTemp(id)) return;
    run(m.carryGoal({ id: id as Id<"goals"> }).then((month) => say(`Carried into January ${yearOf(`${month}-01`)}`)));
  };

  // ---- derived ----
  const partner = loaded ? partnerOf(loaded) : undefined;
  // The name each chose on their profile, else the first name from their Google account.
  const meName = data?.me.displayName || firstName(data?.me.name ?? "") || "You";
  const paName = partner?.displayName || firstName(partner?.name ?? "") || "Partner";
  const people = {
    me: { name: meName, initial: meName.charAt(0).toUpperCase(), image: data?.me.image ?? "", photo: data?.me.photo ?? "" },
    pa: { name: paName, initial: paName.charAt(0).toUpperCase(), image: partner?.image ?? "", photo: partner?.photo ?? "" },
  };
  const holders = loaded?.board.members.length ?? 0;
  const streak = streakFor(board.tasks, "me", today);
  const partnerStreak = streakFor(board.tasks, "pa", today);

  // Which screen to show follows from sign-in and the board, not only from what was asked for.
  const screen: Screen =
    early
      ? ui.screen === "create"
        ? "create"
        : "app"
      : waiting
      ? "loading"
      : !isAuthenticated
        ? "lock"
        : ui.screen === "create"
          ? "create"
          : loaded
            ? "app"
            : "lock";

  const s = {
    ...board,
    ...ui,
    view,
    goalTab,
    screen,
    lockError: ui.lockError || googleError,
    newKey,
    holders,
    myName: meName,
    /** Whether you chose your own name, and the first name from your Google account. */
    nameChosen: !!data?.me.displayName,
    googleName: firstName(data?.me.name ?? ""),
    partnerName: paName,
    streak,
    partnerStreak,
  };

  const todays = board.tasks.filter((t) => t.day === today);
  const todayCleared = todays.length > 0 && todays.every((t) => t.done);

  const days = weekDays(ui.viewWeek).map((d) => {
    const list = board.tasks.filter((t) => t.day === d.id);
    const done = list.filter((t) => t.done).length;
    const allDone = list.length > 0 && done === list.length;
    let dot: "hit" | "miss" | "future" = "future";
    if (d.id < today) dot = allDone ? "hit" : "miss";
    if (d.id === today) dot = todayCleared ? "hit" : "future";
    return {
      ...d,
      on: d.id === ui.selDay,
      isToday: d.id === today,
      done,
      count: list.length,
      pct: list.length ? Math.round((done / list.length) * 100) : 0,
      dot,
    };
  });

  const sel = days.find((d) => d.on) ?? days[0];
  const dayTasks = board.tasks.filter((t) => t.day === sel.id);
  const backlog = board.tasks.filter((t) => t.day === null && t.week === ui.viewWeek);
  const archive = [...board.tasks.filter((t) => t.done), ...board.unplanned].sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0));
  /** What was logged as done without being planned, on the chosen day. */
  const dayUnplanned = board.unplanned.filter((t) => t.day === sel.id).sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));

  /** Steps, progress and owner details for a goal. */
  const goalInfo = (g: Goal) => {
    const steps = board.tasks.filter((t) => t.goalId === g.id);
    const done = steps.filter((t) => t.done).length;
    return {
      ...g,
      steps,
      done,
      pct: steps.length ? Math.round((done / steps.length) * 100) : 0,
      finished: !!g.doneOn,
    };
  };
  const goalsFor = (month: string) =>
    board.goals.filter((g) => g.month === month).sort((a, b) => a.priority - b.priority).map(goalInfo);

  const left = todays.filter((t) => !t.done).length;

  return {
    s,
    patch,
    today,
    thisWeek,
    /** Signed in with Google (the board may still be missing). */
    signedIn: isAuthenticated,
    isThisWeek: ui.viewWeek === thisWeek,
    weekLabel: weekLabel(ui.viewWeek),
    people,
    days,
    sel,
    dayTasks,
    dayUnplanned,
    backlog,
    archive,
    /** The repeating to-do a task is a copy of, if any. */
    routineOf,
    canChange,
    /** Every repeating to-do on the board, yours and your partner's, oldest first. */
    routines: board.routines,
    streakShown: streak + (todayCleared ? 1 : 0),
    todayCleared,
    streakHint: copy.streakHint(todayCleared, left),
    holdersLine: copy.holdersLine(holders, paName),
    goal: {
      month: ui.goalMonth,
      year: yearOf(`${ui.goalMonth}-01`),
      goalsFor,
      goalOf,
      yearPlan,
      habitFor,
      reflectionFor,
      /** Everything logged as done without being planned. */
      unplanned: board.unplanned,
      wins: [...board.wins].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1)),
    },
    actions: {
      signIn, signOut: logOut, unlock, generate, copyKey, showKey, joinPartner,
      toggle, setDay, assign, remove, renameTask, addTask, setTime, logUnplanned, addNote, removeNote, toggleNote, setMissed, reorder, setJoint,
      stepWeek, goToday, showWeek, openWeek, openGoalTab, openProfile,
      openMonth, stepMonth, addGoal, updateGoal, removeGoal, moveGoal, addStep, sendStep,
      setWord, addBucket, updateBucket, toggleBucket, removeBucket, setHabit, toggleHabitDay, addWin, removeWin, setReflection, carryGoal,
      addRoutine, setRoutineDays, stopRoutine, setName, uploadPhoto, removePhoto,
      /** Shows a short message in the toast. */
      say,
    },
  };
}

export type TwoDo = ReturnType<typeof useTwoDo>;
export type GoalInfo = ReturnType<TwoDo["goal"]["goalsFor"]>[number];
