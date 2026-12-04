"use client";

import { useState } from "react";
import type { Task, Who } from "@/lib/twodo/data";
import { monthKey, monthName } from "@/lib/twodo/dates";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { splitBacklog, WeekNav } from "../goals/GoalScreens";
import { chunkySkin } from "../chunky/goalSkin";
import { ChevronIcon, StarIcon } from "../icons";
import { LaterRow, NudgeCard, QuickAdd, Streaks, TaskRow, useNudges, WeekStrip } from "./parts";

/**
 * The "This week" page, a coach for two. Today is split into your list and your partner's, with a
 * progress ring each; goal check-ins sit in a swipeable row; this month's goals and their next steps
 * stay in view; on phones a bar to add a to-do is always at hand.
 */
export function WeekView({ app }: { app: TwoDo }) {
  const { sel, dayTasks, backlog, people } = app;
  const [tab, setTab] = useState<Who>("me");
  // Both of you: a slipping goal is worth seeing whoever it belongs to.
  const nudges = useNudges(app, "all");
  const { plain, fromGoals } = splitBacklog(backlog);
  const of = (w: Who) => dayTasks.filter((t) => t.by === w);

  return (
    <div className="grid items-start gap-5 pb-24 sm:pb-0 lg:grid-cols-[1.6fr_1fr]">
      <div className="flex min-w-0 flex-col gap-5">
        {/* ---- the day ---- */}
        <section className="card flex flex-col gap-4 p-4 sm:p-6" aria-labelledby="v3-day">
          <div className="flex items-center justify-between gap-2 text-[15px] font-bold text-muted">
            <WeekNav app={app} k={chunkySkin} text={`Week of ${app.weekLabel}`} />
          </div>
          <WeekStrip app={app} split />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <span className="font-hand text-[22px] leading-none font-bold text-coral">{sel.isToday ? "today" : sel.id < app.today ? "looking back" : "coming up"}</span>
              <h1 id="v3-day" className="m-0 text-[28px] leading-tight font-bold sm:text-[34px]">
                {sel.long}, {sel.date}
              </h1>
            </div>
            <div className="flex gap-3">
              <Ring who="me" label="You" list={of("me")} on={tab === "me"} onClick={() => setTab("me")} />
              <Ring who="pa" label={people.pa.name} list={of("pa")} on={tab === "pa"} onClick={() => setTab("pa")} />
            </div>
          </div>

          {/* One list at a time, switched here; only wide screens have room for both side by side. */}
          <div className="flex rounded-full border-2 border-ink bg-white p-1 min-[1280px]:hidden" role="tablist" aria-label="Whose list">
            {(["me", "pa"] as const).map((w) => (
              <button
                key={w}
                role="tab"
                aria-selected={tab === w}
                onClick={() => setTab(w)}
                className="flex-1 rounded-full py-1.5 text-[14px] font-bold aria-selected:bg-ink aria-selected:text-white"
              >
                {w === "me" ? "You" : people.pa.name} · {of(w).filter((t) => t.done).length}/{of(w).length}
              </button>
            ))}
          </div>

          <div className="grid gap-4 min-[1280px]:grid-cols-2">
            {(["me", "pa"] as const).map((w) => (
              <PersonList key={w} app={app} who={w} list={of(w)} hidden={tab !== w} />
            ))}
          </div>

          <div className="max-sm:hidden">
            <QuickAdd key={sel.id} app={app} day={sel.id} placeholder={`Add a to-do for ${sel.long}`} />
          </div>
        </section>

        {/* ---- goal check-ins ---- */}
        {app.isThisWeek && nudges.length > 0 && (
          <section aria-labelledby="v3-check" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between px-1">
              <h2 id="v3-check" className="m-0 text-[22px] font-bold">Goal check-ins</h2>
              <span className="font-hand text-[20px] font-bold text-coral">{nudges.length} to look at</span>
            </div>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
              {nudges.map((n) => (
                <div key={n.key} className="w-[82%] flex-none snap-start sm:w-auto">
                  <NudgeCard app={app} n={n} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <MonthGoals app={app} />

        <section className="card flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="v3-later">
          <div className="flex items-baseline justify-between">
            <h2 id="v3-later" className="m-0 text-[22px] font-bold">Later this week</h2>
            <span className="rounded-full border-2 border-ink px-2.5 py-px text-[13px] font-extrabold">{backlog.length}</span>
          </div>
          <QuickAdd app={app} day={null} placeholder="Add for sometime this week" />
          {plain.map((t) => (
            <LaterRow key={t.id} app={app} t={t} />
          ))}
          {fromGoals.length > 0 && <span className="mt-1 font-hand text-[21px] leading-none font-bold text-coral">from your goals</span>}
          {fromGoals.map((t) => (
            <LaterRow key={t.id} app={app} t={t} />
          ))}
          {backlog.length === 0 && <p className="m-0 text-center text-[15px] font-bold text-muted">Everything’s on a day. Nice.</p>}
        </section>

        <div className="hidden lg:block">
          <Streaks app={app} />
        </div>
      </div>

      {/* Phones: adding a to-do is always one tap away. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-[#FBFAF6]/95 px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <QuickAdd key={`bar-${sel.id}`} app={app} day={sel.id} placeholder={`Add for ${sel.isToday ? "today" : sel.long}`} />
      </div>
    </div>
  );
}

/** A small progress ring for one person's day. */
function Ring({ who, label, list, on, onClick }: { who: Who; label: string; list: Task[]; on: boolean; onClick: () => void }) {
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? done / list.length : 0;
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="flex items-center gap-2 rounded-full pr-2 text-left min-[1280px]:pointer-events-none">
      <span className="relative grid size-12 place-items-center">
        <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="24" cy="24" r={r} fill="#fff" stroke="var(--color-ink)" strokeWidth="2.5" />
          <circle cx="24" cy="24" r={r} fill="none" stroke={who === "me" ? "var(--color-sun)" : "var(--color-pink)"} strokeWidth="6" strokeDasharray={`${pct * c} ${c}`} strokeLinecap="round" className="transition-[stroke-dasharray] duration-500" />
        </svg>
        <span className="relative text-[13px] font-extrabold">{done}/{list.length}</span>
      </span>
      <span className="text-[14px] leading-tight font-bold">{label}</span>
    </button>
  );
}

function PersonList({ app, who, list, hidden }: { app: TwoDo; who: Who; list: Task[]; hidden: boolean }) {
  const name = who === "me" ? "You" : app.people.pa.name;
  const cleared = list.length > 0 && list.every((t) => t.done);
  return (
    <div className={`${hidden ? "max-[1279px]:hidden" : ""} flex min-w-0 flex-col gap-2`}>
      <span className="font-hand text-[21px] leading-none font-bold max-[1279px]:hidden">{who === "me" ? "your list" : `${name}'s list`}</span>
      {cleared && (
        <div className="flex items-center gap-2 rounded-[14px] border-2 border-ink bg-mint-soft px-3 py-2 text-[14px] font-extrabold">
          <StarIcon size={18} /> {who === "me" ? "You cleared your day." : `${name} cleared their day.`}
        </div>
      )}
      {list.map((t) => (
        <TaskRow key={t.id} app={app} t={t} narrow />
      ))}
      {list.length === 0 && (
        <p className="m-0 rounded-[16px] border-[2.5px] border-dashed border-ink px-4 py-4 text-center text-[15px] font-bold">
          {who === "me" ? "Nothing on your list yet." : `${name} hasn't planned anything.`}
        </p>
      )}
    </div>
  );
}

/** This month's goals at a glance: progress and the next step for each. */
function MonthGoals({ app }: { app: TwoDo }) {
  const month = monthKey(app.today);
  const goals = app.goal.goalsFor(month);
  return (
    <section className="card flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="v3-goals">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="v3-goals" className="m-0 text-[22px] font-bold">{monthName(month)}’s goals</h2>
        <button type="button" onClick={() => app.actions.openMonth(month)} className="flex items-center text-[14px] font-bold text-coral hover:underline">
          Open planner <ChevronIcon size={16} />
        </button>
      </div>
      {goals.length === 0 && (
        <button type="button" onClick={() => app.actions.openMonth(month)} className="rounded-[16px] border-[2.5px] border-dashed border-ink px-4 py-4 text-center font-bold hover:bg-butter">
          Set a goal for {monthName(month)} and it will show up here, with reminders in your days.
        </button>
      )}
      {goals.map((g) => {
        const next = g.steps.find((t) => !t.done);
        const owner = g.by === "both" ? "Both" : app.people[g.by].name;
        return (
          <button key={g.id} type="button" onClick={() => app.actions.openMonth(month)} className="flex flex-col gap-1.5 rounded-[16px] border-[2.5px] border-ink bg-white px-3.5 py-3 text-left hover:bg-butter">
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{g.title}</span>
              <span className="flex-none text-[12px] font-extrabold text-muted">{owner}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-white">
                <span className={`block h-full ${g.finished ? "bg-mint" : "bg-coral"}`} style={{ width: `${g.pct}%` }} />
              </span>
              <span className="w-9 flex-none text-right text-[12px] font-extrabold">{g.pct}%</span>
            </span>
            <span className="truncate text-[13px] text-muted">{g.finished ? "Done. Nice work." : next ? `Next: ${next.title}` : "Add steps to get it moving"}</span>
          </button>
        );
      })}
    </section>
  );
}
