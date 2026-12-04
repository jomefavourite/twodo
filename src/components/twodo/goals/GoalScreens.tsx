"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { GOAL_PATH } from "@/lib/twodo/routes";
import { GOALS_PER_MONTH, type Owner, type Task, type Who } from "@/lib/twodo/data";
import {
  dayDate,
  daysInMonth,
  mondayOf,
  monthKey,
  monthKeys,
  monthName,
  shortDate,
  weekLabel,
  weeksOfMonth,
  yearOf,
} from "@/lib/twodo/dates";
import type { GoalInfo, GoalTab, TwoDo } from "@/lib/twodo/useTwoDo";
import { WORDS, type Skin } from "./skin";

type P = { app: TwoDo; k: Skin };

const TABS: [GoalTab, string][] = [
  ["year", "Year"],
  ["month", "Month"],
  ["wins", "Wins"],
  ["reflect", "Reflect"],
];

const w = (k: Skin) => ({ ...WORDS, ...k.words });

/** The Goals tab: year, month planner, win log and reflections, in the look of the active theme. */
export function GoalsView({ app, k }: P) {
  const { s } = app;
  return (
    <div className={`flex flex-col ${k.gap}`}>
      <GoalsBar app={app} k={k} />
      {s.goalTab === "year" && <YearView app={app} k={k} />}
      {s.goalTab === "month" && <MonthPlanner app={app} k={k} />}
      {s.goalTab === "wins" && <WinLog app={app} k={k} />}
      {s.goalTab === "reflect" && <Reflections app={app} k={k} />}
    </div>
  );
}

/**
 * The one bar at the top of every goal page: the period on the left (tap it to jump to any month),
 * the goal pages on the right. The pages are small chips so they don't compete with the main nav.
 */
function GoalsBar({ app, k }: P) {
  const { s, goal, actions } = app;
  const tab = s.goalTab;
  const byYear = tab === "year" || tab === "reflect";
  const thisMonth = monthKey(app.today);
  const goals = goal.goalsFor(goal.month);
  const steps = goals.flatMap((g) => g.steps);
  const done = steps.filter((t) => t.done).length;
  const word = goal.yearPlan(goal.year).word;
  const away = byYear ? goal.year !== yearOf(app.today) : goal.month !== thisMonth;

  return (
    // Raised above the cards below it, so the month picker can open over them.
    <section className={`relative z-20 flex flex-col gap-3 ${k.panelAlt}`} aria-label="Goal planner">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        {tab === "wins" ? (
          <h2 className={`m-0 ${k.h2}`}>{w(k).winLog}</h2>
        ) : (
          // The month picker opens from the start of this group, so it stays on screen on phones.
          <span className="relative flex items-center gap-1">
            <button className={`${k.icon} size-10`} onClick={() => actions.stepMonth(byYear ? -12 : -1)} aria-label={byYear ? "Previous year" : "Previous month"}>
              {k.icons.left(22)}
            </button>
            <PeriodPicker app={app} k={k} label={byYear ? String(goal.year) : `${monthName(goal.month)} ${goal.year}`} />
            <button className={`${k.icon} size-10`} onClick={() => actions.stepMonth(byYear ? 12 : 1)} aria-label={byYear ? "Next year" : "Next month"}>
              {k.icons.right(22)}
            </button>
          </span>
        )}
        {tab !== "wins" && away && (
          <button className={k.pillOn} onClick={() => app.patch({ goalMonth: thisMonth })}>
            {byYear ? "This year" : "This month"}
          </button>
        )}
        <nav aria-label="Goal pages" className="flex gap-1.5 max-sm:order-first max-sm:w-full sm:ml-auto">
          {TABS.map(([id, label]) => (
            <Link
              key={id}
              href={GOAL_PATH[id]}
              className={`inline-flex min-h-10 items-center justify-center whitespace-nowrap no-underline max-sm:flex-1 ${tab === id ? k.pillOn : k.pill}`}
              aria-current={tab === id ? "page" : undefined}
            >
              {id === "wins" ? w(k).wins : label}
            </Link>
          ))}
        </nav>
      </div>
      {tab === "month" && (
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] ${k.strong}`}>
          {word && (
            <button className={k.pill} onClick={() => actions.openGoalTab("year")}>
              {goal.year}: {word}
            </button>
          )}
          <span className="flex items-center gap-1.5">
            {k.icons.target(18)}
            {goals.length} of {GOALS_PER_MONTH} {w(k).goals}
          </span>
          <span className="flex items-center gap-1.5">
            {k.icons.star(18)}
            {done}/{steps.length} steps done
          </span>
        </div>
      )}
    </section>
  );
}

/** The period title as a button; it opens a calendar of months to jump straight to one. */
function PeriodPicker({ app, k, label }: P & { label: string }) {
  const { goal, actions } = app;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(goal.year);
  const root = useRef<HTMLDivElement>(null);
  const current = monthKey(app.today);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  // Closed again when this page is hidden by navigating away.
  useLayoutEffect(() => () => setOpen(false), []);

  const pick = (m: string) => {
    setOpen(false);
    actions.openMonth(m);
  };

  return (
    <div ref={root}>
      <h2 className="m-0">
        <button
          className={`flex items-center gap-1.5 rounded-xl px-1 text-left ${k.h1}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            setYear(goal.year);
            setOpen((o) => !o);
          }}
        >
          {label}
          <span className={`flex-none transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`}>{k.icons.right(22)}</span>
        </button>
      </h2>
      {open && (
        <div role="dialog" aria-label="Jump to a month" className={`absolute top-full left-0 z-30 mt-2 flex w-[min(330px,calc(100vw-56px))] flex-col gap-3 ${k.panel}`}>
          <div className="flex items-center justify-between gap-2">
            <button className={`${k.icon} size-10`} onClick={() => setYear((y) => y - 1)} aria-label="Previous year">
              {k.icons.left(20)}
            </button>
            <span className={k.h3}>{year}</span>
            <button className={`${k.icon} size-10`} onClick={() => setYear((y) => y + 1)} aria-label="Next year">
              {k.icons.right(20)}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {monthKeys(year).map((m) => {
              const n = goal.goalsFor(m).length;
              const on = m === goal.month;
              return (
                <button
                  key={m}
                  className={`flex min-h-12 flex-col items-center justify-center leading-tight ${on ? k.pillOn : k.pill} ${m === current ? k.habitToday : ""}`}
                  aria-current={on ? "date" : undefined}
                  aria-label={`${monthName(m)} ${year}${n ? `, ${n} ${n === 1 ? "goal" : "goals"}` : ""}`}
                  onClick={() => pick(m)}
                >
                  {monthName(m, "short")}
                  <span className={`text-[11px] ${n ? "" : "invisible"}`}>{n} {n === 1 ? "goal" : "goals"}</span>
                </button>
              );
            })}
          </div>
          {goal.month !== current && (
            <button className={`self-center ${k.pill}`} onClick={() => pick(current)}>
              Jump to this month
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- small shared pieces ---------- */

export function OwnerAvatar({ app, k, by, small }: P & { by: Owner; small?: boolean }) {
  const { people } = app;
  const size = small ? k.avSm : "";
  if (by === "both")
    return (
      <span className="flex flex-none" title={`${people.me.name} and ${people.pa.name}`}>
        <span className={`${k.av} ${size}`}>{people.me.initial}</span>
        <span className={`${k.av} ${k.avPa} -ml-2.5 ${size}`}>{people.pa.initial}</span>
      </span>
    );
  return (
    <span className={`${k.av} ${by === "pa" ? k.avPa : ""} ${size}`} title={people[by].name}>
      {people[by].initial}
    </span>
  );
}

function OwnerPicker({ app, k, value, onChange, label }: P & { value: Owner; onChange: (o: Owner) => void; label: string }) {
  const opts: [Owner, string][] = [
    ["me", app.people.me.name],
    ["pa", app.people.pa.name],
    ["both", "Both"],
  ];
  return (
    <div role="group" aria-label={label} className={`flex flex-none gap-0.5 p-0.5 ${k.ownerWrap}`}>
      {opts.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={name}
          title={name}
          onClick={() => onChange(id)}
          className={`grid h-9 min-w-9 place-items-center px-1 ${value === id ? k.ownerOn : ""}`}
        >
          <OwnerAvatar app={app} k={k} by={id} small />
        </button>
      ))}
    </div>
  );
}

function AddLine({
  k,
  id,
  label,
  placeholder,
  onAdd,
  children,
  small,
}: {
  k: Skin;
  id: string;
  label: string;
  placeholder: string;
  onAdd: (text: string) => boolean;
  children?: ReactNode;
  small?: boolean;
}) {
  const [value, setValue] = useState("");
  const submit = () => onAdd(value) && setValue("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id}
        className={`${small ? k.fieldSm : k.field} min-w-0 flex-[1_1_180px]`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder={placeholder}
      />
      <span className="flex flex-none items-center gap-2 max-sm:ml-auto">
        {children}
        <button className={`${small ? k.addBtnSm : k.addBtn} flex-none p-0`} onClick={submit} aria-label={label}>
          {k.icons.plus(small ? 20 : 24)}
        </button>
      </span>
    </div>
  );
}

function Bar({ k, pct, done, thin }: { k: Skin; pct: number; done?: boolean; thin?: boolean }) {
  return (
    <div className={`overflow-hidden ${thin ? k.trackThin : k.track}`}>
      <div className={`h-full transition-[width] duration-500 ${done ? k.fillDone : k.fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** The goal tag on a to-do that came from a goal; tapping it opens that month in the planner. */
export function GoalChip({ app, k, task }: P & { task: Task }) {
  const g = app.goal.goalOf(task);
  if (!g) return null;
  return (
    <button
      className={`inline-flex max-w-full min-w-0 items-start gap-1 self-start text-left ${k.chip}`}
      onClick={() => app.actions.openMonth(g.month)}
      title={`Goal: ${g.title}`}
    >
      <span className="mt-[2px] flex-none">{k.icons.target(14)}</span>
      <span className="min-w-0 leading-tight">{g.title}</span>
    </button>
  );
}

/** Splits a week's list into plain to-dos and goal steps, for the "From your goals" heading. */
export function splitBacklog(list: Task[]) {
  const plain = list.filter((t) => !t.goalId);
  return { plain, fromGoals: list.filter((t) => t.goalId), ordered: [...plain, ...list.filter((t) => t.goalId)] };
}

function Switcher({ k, label, onPrev, onNext, prevLabel, nextLabel }: { k: Skin; label: ReactNode; onPrev: () => void; onNext: () => void; prevLabel: string; nextLabel: string }) {
  return (
    <span className="flex items-center gap-1">
      <button className={`${k.icon} size-10`} onClick={onPrev} aria-label={prevLabel}>
        {k.icons.left(22)}
      </button>
      {label}
      <button className={`${k.icon} size-10`} onClick={onNext} aria-label={nextLabel}>
        {k.icons.right(22)}
      </button>
    </span>
  );
}

function YearView({ app, k }: P) {
  const { goal, actions } = app;
  const year = goal.year;
  const plan = goal.yearPlan(year);
  const [bucketBy, setBucketBy] = useState<Owner>("me");
  const current = monthKey(app.today);
  const ticked = plan.bucket.filter((b) => b.done).length;

  return (
    <div className={`flex flex-col ${k.gap}`}>
      <div className={`flex flex-col min-[961px]:flex-row min-[961px]:items-start ${k.gap}`}>
        <section className={`${k.panelAlt} flex min-w-0 flex-col gap-3 min-[961px]:flex-[1_1_340px]`} aria-labelledby={`${k.id}-word-h`}>
          <h2 id={`${k.id}-word-h`} className={`m-0 ${k.h3}`}>Word for {year}</h2>
          <label htmlFor={`${k.id}-word`} className="sr-only">Word for {year}</label>
          <input
            id={`${k.id}-word`}
            className={k.wordField}
            placeholder="One word or phrase"
            value={plan.word}
            onChange={(e) => actions.setWord(year, e.target.value)}
          />
          <p className={`m-0 text-[15px] ${k.muted}`}>The idea you want to steer {year} by. It shows at the top of every month.</p>
        </section>

        <section className={`${k.panel} flex min-w-0 flex-col gap-3 min-[961px]:flex-[999_1_560px]`} aria-labelledby={`${k.id}-bucket-h`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 id={`${k.id}-bucket-h`} className={`m-0 ${k.h2}`}>Bucket list of the year</h2>
            <span className={k.count}>
              {ticked}/{plan.bucket.length}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {plan.bucket.map((b) => (
              <div key={b.id} className={`flex items-center gap-2.5 p-2 ${b.done ? k.rowDone : k.row}`}>
                {k.check({ pressed: b.done, label: `Mark ${b.text} as ${b.done ? "not done" : "done"}`, onClick: () => actions.toggleBucket(year, b.id) })}
                <span className={`min-w-0 flex-1 leading-snug ${k.strong} ${b.done ? k.doneText : ""}`}>{b.text}</span>
                <OwnerAvatar app={app} k={k} by={b.by} small />
                <button className={`${k.icon} size-9`} onClick={() => actions.removeBucket(year, b.id)} aria-label={`Delete ${b.text}`}>
                  {k.icons.close(18)}
                </button>
              </div>
            ))}
          </div>
          <AddLine k={k} id={`${k.id}-bucket`} label="Add to the bucket list" placeholder="Something to do this year" onAdd={(t) => actions.addBucket(year, t, bucketBy)}>
            <OwnerPicker app={app} k={k} value={bucketBy} onChange={setBucketBy} label="Whose is it?" />
          </AddLine>
        </section>
      </div>

      <section className={`${k.panel} flex flex-col gap-4`} aria-labelledby={`${k.id}-glance-h`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`${k.id}-glance-h`} className={`m-0 ${k.h2}`}>Year at a glance</h2>
          <span className={`basis-full text-[15px] ${k.muted}`}>Tap a month to plan its {w(k).goals}.</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {monthKeys(year).map((m) => {
            const goals = goal.goalsFor(m);
            const steps = goals.flatMap((g) => g.steps);
            const pct = steps.length ? Math.round((steps.filter((t) => t.done).length / steps.length) * 100) : 0;
            const isNow = m === current;
            const past = m < current;
            return (
              <button
                key={m}
                onClick={() => actions.openMonth(m)}
                className={`flex min-h-[112px] min-w-0 flex-col gap-2 p-3 text-left transition-transform hover:-translate-y-1 sm:min-h-[150px] sm:p-3.5 ${k.month} ${
                  isNow ? k.monthNow : past ? k.monthPast : k.monthFuture
                }`}
              >
                <span className="flex w-full items-center gap-2">
                  <span className={k.h3}>{monthName(m)}</span>
                  {isNow && <span className={`ml-auto max-sm:hidden ${k.monthTag}`}>NOW</span>}
                </span>
                {goals.length ? (
                  <>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {goals.map((g) => (
                        <li key={g.id} className="flex items-center gap-1.5 text-sm leading-snug font-bold">
                          <span className="flex-none">{g.finished ? k.icons.trophy(16) : k.icons.target(16)}</span>
                          <span className={`min-w-0 flex-1 truncate ${g.finished ? "line-through decoration-2" : ""}`}>{g.title}</span>
                        </li>
                      ))}
                    </ul>
                    <span className="mt-auto flex items-center gap-2 text-[13px] font-extrabold">
                      <span className="flex-1">
                        <Bar k={k} pct={pct} done thin />
                      </span>
                      {pct}%
                    </span>
                  </>
                ) : (
                  <span className={`text-sm ${k.muted}`}>{past ? `No ${w(k).goals} set` : `+ Add ${w(k).goals}`}</span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ---------- Month planner ---------- */

function MonthPlanner({ app, k }: P) {
  const { goal, actions } = app;
  const month = goal.month;
  const goals = goal.goalsFor(month);
  const [newBy, setNewBy] = useState<Owner>("me");

  return (
    <div className={`flex flex-col ${k.gap}`}>
      <div className={`flex flex-col min-[961px]:flex-row min-[961px]:items-start ${k.gap}`}>
        <div className={`flex min-w-0 flex-col min-[961px]:flex-[999_1_560px] ${k.gap}`}>
          {goals.map((g, i) => (
            <GoalCard key={g.id} app={app} k={k} g={g} first={i === 0} last={i === goals.length - 1} />
          ))}

          {goals.length < GOALS_PER_MONTH ? (
            <section className={`${k.panel} ${k.panelAdd} flex flex-col gap-3`} aria-label="Add a goal">
              <h3 className={`m-0 ${k.h3}`}>{goals.length ? w(k).addGoal : `Nothing planned for ${monthName(month)} yet`}</h3>
              {!goals.length && (
                <p className={`m-0 text-[15px] leading-normal ${k.muted}`}>
                  Write your {w(k).goals} in order of priority and break each one into steps. Send a step to a week, then plan it on a day from the board.
                </p>
              )}
              <AddLine k={k} id={`${k.id}-goal`} label={`Add a goal for ${monthName(month)}`} placeholder="A goal for this month" onAdd={(text) => actions.addGoal(month, text, newBy)}>
                <OwnerPicker app={app} k={k} value={newBy} onChange={setNewBy} label="Whose goal is it?" />
              </AddLine>
            </section>
          ) : (
            <p className={`m-0 p-4 text-center ${k.empty}`}>Four is a full month. Finish or delete one to add another.</p>
          )}
        </div>

        <aside className={`flex min-w-0 flex-col min-[961px]:flex-[1_1_320px] ${k.gap}`}>
          <HabitCard app={app} k={k} by="me" />
          <HabitCard app={app} k={k} by="pa" />
        </aside>
      </div>
    </div>
  );
}

/** A textarea that grows with its text, so long goal titles wrap instead of being cut off. */
function GoalTitle({ k, id, value, onChange }: { k: Skin; id: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      className={`min-h-11 min-w-0 flex-1 resize-none overflow-hidden px-1.5 py-1.5 ${k.titleField}`}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
    />
  );
}

function GoalCard({ app, k, g, first, last }: P & { g: GoalInfo; first: boolean; last: boolean }) {
  const { actions } = app;
  const ids = `${k.id}-g${g.id}`;
  return (
    <section className={`${k.panel} flex flex-col gap-3.5 ${g.finished ? k.panelDone : ""}`} aria-label={g.title}>
      <div className="flex items-start gap-3">
        <span className={`grid size-11 flex-none place-items-center ${k.badge}`}>{String(g.priority).padStart(2, "0")}</span>
        <label className="sr-only" htmlFor={ids}>Goal title</label>
        <GoalTitle k={k} id={ids} value={g.title} onChange={(title) => actions.updateGoal(g.id, { title })} />
        <div className="flex flex-none items-center">
          <button className={`${k.icon} size-9 disabled:opacity-30`} disabled={first} onClick={() => actions.moveGoal(g.id, -1)} aria-label={`Move ${g.title} up`}>
            {k.icons.up(20)}
          </button>
          <button className={`${k.icon} size-9 disabled:opacity-30`} disabled={last} onClick={() => actions.moveGoal(g.id, 1)} aria-label={`Move ${g.title} down`}>
            {k.icons.down(20)}
          </button>
          <button className={`${k.icon} size-9`} onClick={() => actions.removeGoal(g.id)} aria-label={`Delete ${g.title}`}>
            {k.icons.close(20)}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <OwnerPicker app={app} k={k} value={g.by} onChange={(by) => actions.updateGoal(g.id, { by })} label={`Owner of ${g.title}`} />
        <span className="min-w-0 flex-1">
          <Bar k={k} pct={g.pct} done={g.finished} />
        </span>
        <span className={`text-sm ${k.strong}`}>
          {g.done}/{g.steps.length} steps
        </span>
      </div>

      {g.finished && (
        <div className={`flex items-center gap-2.5 px-3.5 py-2.5 ${k.row} ${k.strong}`}>
          <span className="flex-none">{k.icons.trophy(24)}</span>
          <span>
            Done on {dayDate(g.doneOn!)}
            {g.reward ? ` · Reward: ${g.reward}` : ""}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.4fr]">
        <Meta k={k} label="Start" id={`${ids}-s`}>
          <input id={`${ids}-s`} type="date" className={`${k.fieldSm} px-2.5 text-[15px]`} value={g.start ?? ""} onChange={(e) => actions.updateGoal(g.id, { start: e.target.value })} />
        </Meta>
        <Meta k={k} label="End" id={`${ids}-e`}>
          <input id={`${ids}-e`} type="date" className={`${k.fieldSm} px-2.5 text-[15px]`} value={g.end ?? ""} onChange={(e) => actions.updateGoal(g.id, { end: e.target.value })} />
        </Meta>
        <Meta k={k} label="Reward" id={`${ids}-r`} wide>
          <input
            id={`${ids}-r`}
            className={`${k.fieldSm} text-[15px]`}
            placeholder="A treat when it's done"
            value={g.reward ?? ""}
            onChange={(e) => actions.updateGoal(g.id, { reward: e.target.value })}
          />
        </Meta>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className={`m-0 ${k.label}`}>{w(k).steps}</h3>
        {g.steps.map((t) => (
          <StepRow key={t.id} app={app} k={k} t={t} month={g.month} />
        ))}
        {g.steps.length === 0 && <p className={`m-0 px-3.5 py-3 text-[15px] ${k.empty}`}>Break this into small steps you can put on a week.</p>}
        <AddLine k={k} id={`${ids}-step`} label={`Add a step to ${g.title}`} placeholder={w(k).stepPlaceholder} onAdd={(text) => actions.addStep(g.id, text)} small />
      </div>
    </section>
  );
}

function Meta({ k, label, id, wide, children }: { k: Skin; label: string; id: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${wide ? "max-sm:col-span-2" : ""}`}>
      <label htmlFor={id} className={k.label}>{label}</label>
      {children}
    </div>
  );
}

function StepRow({ app, k, t, month }: P & { t: Task; month: string }) {
  const { actions } = app;
  const openDay = (day: string) => actions.openWeek(mondayOf(day), day);
  const openWeek = (week: string) => actions.openWeek(week);

  return (
    <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 p-2 pl-2.5 ${t.done ? k.rowDone : k.row}`}>
      {k.check({ pressed: t.done, label: `Mark ${t.title} as ${t.done ? "not done" : "done"}`, onClick: () => actions.toggle(t.id) })}
      <span className={`min-w-0 flex-1 ${k.strong} ${t.done ? k.doneText : ""}`}>{t.title}</span>
      <div className="flex flex-none items-center gap-1.5 max-sm:basis-full max-sm:justify-end">
        {t.day ? (
          <button className={k.pill} onClick={() => openDay(t.day!)}>
            {dayDate(t.day)}
          </button>
        ) : t.week ? (
          <>
            <button className={k.pill} onClick={() => openWeek(t.week!)}>
              Week of {weekLabel(t.week)}
            </button>
            {!t.done && (
              <button className={`${k.icon} size-9`} onClick={() => actions.sendStep(t.id, null)} aria-label={`Take ${t.title} off the board`} title="Take it off the board">
                {k.icons.left(20)}
              </button>
            )}
          </>
        ) : (
          !t.done && (
            <>
              <label htmlFor={`${k.id}-sw-${t.id}`} className="sr-only">Send {t.title} to a week</label>
              <select
                id={`${k.id}-sw-${t.id}`}
                className={`h-10 max-w-[230px] px-3 ${k.select}`}
                value=""
                onChange={(e) => e.target.value && actions.sendStep(t.id, e.target.value)}
              >
                <option value="">Send to a week…</option>
                {weeksOfMonth(month).map((wk) => (
                  <option key={wk} value={wk}>
                    {wk === app.thisWeek ? "This week · " : ""}
                    {weekLabel(wk)}
                  </option>
                ))}
              </select>
            </>
          )
        )}
        <button className={`${k.icon} size-9`} onClick={() => actions.remove(t.id)} aria-label={`Delete ${t.title}`}>
          {k.icons.close(18)}
        </button>
      </div>
    </div>
  );
}

function HabitCard({ app, k, by }: P & { by: Who }) {
  const { goal, actions, people } = app;
  const month = goal.month;
  const habit = goal.habitFor(month, by);
  const n = daysInMonth(month);
  const todayNo = monthKey(app.today) === month ? Number(app.today.slice(8, 10)) : 0;
  const ticked = habit?.days ?? [];
  const who = people[by];

  return (
    <section className={`${k.panel} flex flex-col gap-3`} aria-label={`${who.name}'s habit tracker`}>
      <div className="flex items-center gap-2.5">
        <OwnerAvatar app={app} k={k} by={by} />
        <h3 className={`m-0 ${k.h3}`}>{by === "me" ? w(k).habitYou : `${who.name}'s habit`}</h3>
        <span className={`ml-auto flex items-center gap-1 text-sm ${k.strong}`}>
          {k.icons.star(18)}
          {ticked.length}/{n}
        </span>
      </div>
      <label htmlFor={`${k.id}-hb-${by}`} className="sr-only">Habit for {monthName(month)}</label>
      <input
        id={`${k.id}-hb-${by}`}
        className={k.fieldSm}
        placeholder="One habit to keep all month"
        value={habit?.title ?? ""}
        onChange={(e) => actions.setHabit(month, by, e.target.value)}
      />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: n }, (_, i) => i + 1).map((d) => {
          const on = ticked.includes(d);
          return (
            <button
              key={d}
              aria-pressed={on}
              aria-label={`${monthName(month, "short")} ${d}${on ? ", done" : ""}`}
              onClick={() => actions.toggleHabitDay(month, by, d)}
              className={`grid aspect-square min-h-9 place-items-center text-[13px] font-extrabold transition-transform hover:-translate-y-0.5 ${on ? k.habitOn : k.habitOff} ${
                d === todayNo ? k.habitToday : ""
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Wins ---------- */

function WinLog({ app, k }: P) {
  const { goal, actions, people } = app;
  const wins = goal.wins;
  return (
    <section className={`${k.panel} mx-auto flex w-full max-w-[860px] flex-col gap-4`} aria-labelledby={`${k.id}-wins-h`}>
      <div className="flex items-center gap-3.5">
        <span className="flex-none">{k.icons.trophy(40)}</span>
        <div>
          <h2 id={`${k.id}-wins-h`} className={`m-0 ${k.h1}`}>{w(k).winLog}</h2>
          <p className={`mt-0.5 mb-0 ${k.muted}`}>
            {w(k).winLogSub} {wins.length} so far.
          </p>
        </div>
      </div>
      <AddLine k={k} id={`${k.id}-win`} label="Log a win" placeholder={w(k).winPlaceholder} onAdd={actions.addWin} />
      <div className="flex flex-col gap-2.5">
        {wins.map((x) => {
          const who = people[x.by];
          const auto = x.goalId != null || x.bucketId != null;
          return (
            <div key={x.id} className={`flex items-center gap-2.5 p-2.5 sm:gap-3.5 ${auto ? k.rowAuto : k.row}`}>
              <span className={`w-[62px] flex-none py-1 text-center text-[13px] leading-tight ${k.dateTag}`}>{shortDate(x.date)}</span>
              <span className="flex-none">{auto ? k.icons.trophy(20) : k.icons.star(20)}</span>
              <span className={`min-w-0 flex-1 leading-snug ${k.strong}`}>{x.text}</span>
              <span className={`${k.av} max-sm:hidden ${x.by === "pa" ? k.avPa : ""}`} title={who.name}>
                {who.initial}
              </span>
              {!auto && (
                <button className={`${k.icon} size-9`} onClick={() => actions.removeWin(x.id)} aria-label={`Delete win: ${x.text}`}>
                  {k.icons.close(18)}
                </button>
              )}
            </div>
          );
        })}
        {wins.length === 0 && <p className={`m-0 p-6 text-center ${k.empty}`}>No wins logged yet. Finishing a goal adds one for you.</p>}
      </div>
    </section>
  );
}

/* ---------- Reflections ---------- */

function Reflections({ app, k }: P) {
  const { goal, actions } = app;
  const year = goal.year;
  const r = goal.reflectionFor(year);
  const open = monthKeys(year)
    .flatMap((m) => goal.goalsFor(m))
    .filter((g) => !g.finished);

  const setItem = (field: "grateful" | "grown", i: number, value: string) =>
    actions.setReflection(year, { [field]: r[field].map((x, j) => (j === i ? value : x)) });

  return (
    <div className={`flex flex-col ${k.gap}`}>
      <div className={`flex flex-col min-[961px]:flex-row min-[961px]:items-start ${k.gap}`}>
        <div className={`flex min-w-0 flex-col min-[961px]:flex-[999_1_560px] ${k.gap}`}>
          <section className={`${k.panel} flex flex-col gap-2.5`}>
            <label htmlFor={`${k.id}-lessons`} className={k.h3}>Lessons learned</label>
            <p className={`m-0 text-[15px] ${k.muted}`}>The most important things you learned about yourselves, life and your goals this year.</p>
            <textarea
              id={`${k.id}-lessons`}
              className={`min-h-36 resize-y py-3 leading-normal ${k.textarea}`}
              value={r.lessons}
              onChange={(e) => actions.setReflection(year, { lessons: e.target.value })}
            />
          </section>

          <div className={`grid sm:grid-cols-2 ${k.gap}`}>
            {(
              [
                ["grateful", "5 things I'm grateful for"],
                ["grown", "5 ways I've grown"],
              ] as const
            ).map(([field, title]) => (
              <section key={field} className={`${k.panel} flex flex-col gap-2`}>
                <h3 className={`m-0 ${k.h3}`}>{title}</h3>
                {r[field].map((v, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className={`w-5 flex-none text-center ${k.strong} ${k.muted}`}>{i + 1}</span>
                    <label htmlFor={`${k.id}-${field}-${i}`} className="sr-only">{`${title}, item ${i + 1}`}</label>
                    <input id={`${k.id}-${field}-${i}`} className={k.fieldSm} value={v} onChange={(e) => setItem(field, i, e.target.value)} />
                  </div>
                ))}
              </section>
            ))}
          </div>
        </div>

        <section className={`${k.panelAlt} flex min-w-0 flex-col gap-3 min-[961px]:flex-[1_1_340px]`}>
          <h3 className={`m-0 ${k.h3}`}>Goals to carry forward</h3>
          <p className={`m-0 text-[15px] ${k.muted}`}>Unfinished goals from {year}. Carry one into January {year + 1} with its open steps.</p>
          {open.map((g) => (
            <div key={g.id} className={`flex flex-wrap items-center gap-2 p-2.5 ${k.row}`}>
              <span className={`min-w-0 flex-1 leading-snug ${k.strong}`}>
                {g.title}
                <span className={`block text-[13px] ${k.muted}`}>
                  {monthName(g.month, "short")} · {g.done}/{g.steps.length} steps
                </span>
              </span>
              <button className={`${k.btn} min-h-10 px-3.5 text-[15px]`} onClick={() => actions.carryGoal(g.id)}>
                Carry forward
              </button>
            </div>
          ))}
          {open.length === 0 && <p className={`m-0 ${k.strong}`}>Every goal is finished. Wow.</p>}
          <label htmlFor={`${k.id}-carry`} className={`mt-1 ${k.strong}`}>Dreams for next year</label>
          <textarea
            id={`${k.id}-carry`}
            className={`min-h-28 resize-y py-3 leading-normal ${k.textarea}`}
            value={r.carry}
            onChange={(e) => actions.setReflection(year, { carry: e.target.value })}
          />
        </section>
      </div>
    </div>
  );
}

/** "‹ Week of Nov 9 – 15 ›" with a Today button when another week is showing. */
export function WeekNav({ app, k, text }: P & { text: string }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Switcher
        k={k}
        label={<span className="whitespace-nowrap">{text}</span>}
        onPrev={() => app.actions.stepWeek(-1)}
        onNext={() => app.actions.stepWeek(1)}
        prevLabel="Previous week"
        nextLabel="Next week"
      />
      {!app.isThisWeek && (
        <button className={k.pillOn} onClick={app.actions.goToday}>
          Today
        </button>
      )}
    </span>
  );
}
