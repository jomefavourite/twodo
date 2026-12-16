# Goal planning — plan

Based on the paper planner pages (Year resolution and bucket list, Goal overview, Year at a glance,
monthly Goal planner with habit tracker, Win log, Reflections) and these answers:

- Goals belong to **You, Partner or Both**, shown with the Y/P avatars. Both people see everything.
- A goal's **action steps become to-dos**. A step can be sent to a week, then to a day, and ticking
  it moves the goal's progress bar.
- The board moves to **real dates** (today's week, step back and forward through weeks and months).
- The first version includes **Year at a glance, Monthly goal planner, Habit tracker, and Win log with reflections**.
- It is built in **Chunky first**, then copied to Sticker notebook, Pixel arcade and Bubble candy.

## How the pieces fit

```
Year  (word for the year, bucket list)
 └─ Month  (goals in priority order, no limit; 1 habit)
     └─ Goal  (owner, start/end dates, reward, progress = steps done / steps)
         └─ Step = a to-do with goalId
              unscheduled → sent to a week (week list) → put on a day (day panel) → ticked
```

A to-do made from a step shows a small goal chip (e.g. "◎ Tech career") on the week list and the day
panel. To-dos you add by hand work as they do now, with no goal attached.

## Data (in `src/lib/twodo/data.ts`; theme-agnostic, used by all four themes)

```ts
type Owner = Who | "both";

type Task = {            // existing type, extended
  id; title; done; by; notes; doneOn; seq;
  date: string | null;   // ISO day, e.g. "2026-11-12" (replaces the weekday id)
  week: string | null;   // ISO Monday of its week; null = not scheduled yet
  goalId?: number;       // set when the to-do is a goal step
};

type Goal = {
  id; month: string;     // "2026-11"
  title; by: Owner; priority: 1 | 2 | 3 | 4;
  start?: string; end?: string; reward?: string;
  done?: boolean;        // set automatically when all its steps are ticked
};

type YearPlan = { year: number; word: string; bucket: { id; text; done; by: Owner }[] };
type Habit    = { month: string; title: string; by: Owner; days: number[] }; // ticked day numbers
type Win      = { id; date: string; text: string; by: Who; goalId?: number };
type Reflection = { year; lessons: string; grateful: string[]; grown: string[]; carry: string[] };
```

Storage stays in the browser, but moves from sessionStorage to **localStorage**, so goals survive
closing the tab. The existing key is migrated once.

## Screens (Chunky first)

1. **Header tabs:** This week · Goals · Archive · Themes. This needs the phone check: four tabs at 375px.
2. **Week board:** a "‹ Week of Nov 9–15 ›" switcher and a "Today" button. The week list gains a
   "From your goals" group, with that week's steps that are not yet on a day.
3. **Goals → Year:** word for the year (editable), a bucket list (tick, owner), and a 12-month grid. Each
   month card shows its goals with mini progress bars. Tap a month to open it.
4. **Goals → Month planner:** up to 4 goal cards in priority order, each with title, owner, start/end
   dates, a progress bar, a reward and action steps. Each step has a "This week / pick a week" button
   and a due date. The habit tracker sits at the side, below on phones: a habit name and a 1–31 grid
   of tappable days, with today marked.
5. **Win log:** dated wins. A win is added automatically when a goal reaches 100% ("Finished: Start my
   MSc"), and you can add one by hand. It lives under Goals.
6. **Reflections:** lessons learned, 5 grateful, 5 grown, and goals to carry forward. "Carry forward"
   can copy an unfinished goal into January of the next year.
7. **Celebrations:** reuse each theme's stamp or toast when a goal reaches 100%.

## Build order

1. Real calendar foundation in the shared hook: ISO dates, week navigation, rebase the demo data onto
   real dates, archive = earlier weeks. All four themes read from the hook, so all of them keep working.
2. Goal, year, habit, win and reflection state, plus actions in `useTwoDo` (add/edit/delete goal, add
   step, send step to week, auto-complete, auto-win).
3. Chunky Goals tab: Year → Month planner → habit tracker.
4. Chunky goal chips plus "From your goals" on the week board.
5. Chunky Win log and Reflections.
6. Phone check at 375px, then lint, types and build.
7. Port the screens to Notebook, Arcade and Bubble. The logic is shared, so this is only markup and styles.
