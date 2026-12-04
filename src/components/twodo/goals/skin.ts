import type { ReactNode } from "react";

/**
 * The look of the goal planner in one theme. The screens in GoalScreens.tsx hold all the layout
 * and behaviour; each theme only fills in these class names and a few small renderers.
 */
export type Skin = {
  /** Prefix for element ids, so two themes never clash. */
  id: string;
  /** Space between the big blocks of a screen. */
  gap: string;

  // Cards
  panel: string;
  panelAlt: string;
  /** Extra classes for a finished goal's card. */
  panelDone: string;
  /** Extra classes for the dashed "add a goal" card. */
  panelAdd: string;
  /** A box that floats over the page, such as the month picker. */
  popup: string;

  // Type
  h1: string;
  h2: string;
  h3: string;
  /** Small uppercase labels such as "Action steps". */
  label: string;
  muted: string;
  strong: string;
  /** Classes for the text of something that is done. */
  doneText: string;

  // Controls
  nav: string;
  tab: string;
  field: string;
  fieldSm: string;
  textarea: string;
  wordField: string;
  titleField: string;
  addBtn: string;
  addBtnSm: string;
  btn: string;
  icon: string;
  /** A small rounded button (dates, weeks, the year's word). */
  pill: string;
  /** The highlighted version of `pill`, used on its own. */
  pillOn: string;
  select: string;
  av: string;
  avPa: string;
  avSm: string;

  // Rows and boxes
  row: string;
  rowDone: string;
  rowAuto: string;
  empty: string;
  badge: string;
  count: string;
  dateTag: string;
  /** The goal tag on a to-do on the week board. */
  chip: string;

  // Progress
  track: string;
  trackThin: string;
  fill: string;
  fillDone: string;

  // Habit grid
  habitOn: string;
  habitOff: string;
  habitToday: string;

  // Year grid
  month: string;
  monthNow: string;
  monthPast: string;
  monthFuture: string;
  monthTag: string;

  /** The tick button, drawn the theme's way. */
  check: (p: { pressed: boolean; label: string; onClick: () => void }) => ReactNode;
  /** Icons; each receives a pixel size. */
  icons: {
    plus: (size: number) => ReactNode;
    close: (size: number) => ReactNode;
    left: (size: number) => ReactNode;
    right: (size: number) => ReactNode;
    up: (size: number) => ReactNode;
    down: (size: number) => ReactNode;
    trophy: (size: number) => ReactNode;
    star: (size: number) => ReactNode;
    target: (size: number) => ReactNode;
    edit: (size: number) => ReactNode;
  };
  /** Words that fit the theme; anything left out uses the plain wording. */
  words?: Partial<Words>;
};

export type Words = {
  goals: string;
  steps: string;
  wins: string;
  winLog: string;
  winLogSub: string;
  habitYou: string;
  addGoal: string;
  stepPlaceholder: string;
  winPlaceholder: string;
  fromGoals: string;
};

export const WORDS: Words = {
  goals: "goals",
  steps: "Action steps",
  wins: "Wins",
  winLog: "Win log",
  winLogSub: "Every win, big or small.",
  habitYou: "Your habit",
  addGoal: "Add another goal",
  stepPlaceholder: "Add a step",
  winPlaceholder: "What went well today?",
  fromGoals: "From your goals",
};
