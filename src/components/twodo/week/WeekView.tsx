"use client";

import { useRef, useState, type ReactNode } from "react";
import { isFor, type Task, type Who } from "@/lib/twodo/data";
import { monthKey, monthName } from "@/lib/twodo/dates";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { useDockBottom } from "@/lib/twodo/useDockBottom";
import { splitBacklog, WeekNav } from "../goals/GoalScreens";
import { chunkySkin } from "../chunky/goalSkin";
import { CheckIcon, ChevronIcon, ClockIcon, CloseIcon, RepeatIcon, SinkDoneIcon, SparkIcon, StarIcon, TargetIcon } from "../icons";
import { byTime } from "@/lib/twodo/time";
import { SKIES, SkyLabel, SkyPage, useSky } from "../sky/Sky";
import { AddField, CheckIns, LaterRow, QuickAdd, Streaks, TaskRow, useNudges } from "./parts";
import { SortableList } from "./Sortable";
import { WhoFilter, type WhoShown } from "../WhoFilter";
import { Face } from "../Face";

/**
 * The "This week" page, a coach for two. The week and the day sit on a band painted for the time
 * of day (a peach sunrise, a blue afternoon, a starry night), with a progress ring for each of you.
 * Your lists slide up over it on a cream sheet; this month's goals and "later this week" are soft
 * tinted tiles beside them; on phones a bar to add a to-do is always at hand.
 */
export function WeekView({ app }: { app: TwoDo }) {
  const { sel, dayTasks, people } = app;
  const [tab, setTab] = useState<Who>("me");
  const nudges = useNudges(app, "all");
  const of = (w: Who) => dayTasks.filter((t) => isFor(t, w));
  const sky = useSky();

  return (
    <SkyPage
      sky={sky}
      sheetClassName="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]"
      labelledBy="week-day"
      band={
        <div className="relative flex flex-col gap-5">
          <div className="text-[15px] font-bold text-(--sky-muted)">
            <WeekNav app={app} k={chunkySkin} text={`Week of ${app.weekLabel}`} />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SkyLabel>{sel.isToday ? SKIES[sky].today : sel.id < app.today ? "looking back" : "coming up"}</SkyLabel>
              <h1 id="week-day" className="m-0 text-[32px] leading-tight font-bold sm:text-[44px]">
                {sel.long}, {sel.date}
              </h1>
            </div>
            <div className="flex gap-4">
              <Ring who="me" label="You" list={of("me")} on={tab === "me"} onClick={() => setTab("me")} />
              <Ring who="pa" label={people.pa.name} list={of("pa")} on={tab === "pa"} onClick={() => setTab("pa")} />
            </div>
          </div>

          <SkyStrip app={app} />
        </div>
      }
    >
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 gap-2 min-[1280px]:hidden" role="tablist" aria-label="Whose list">
            {(["me", "pa"] as const).map((w) => (
              <button
                key={w}
                role="tab"
                aria-selected={tab === w}
                onClick={() => setTab(w)}
                className="truncate rounded-full border-2 border-line bg-white px-4 py-1.5 text-[14px] font-bold aria-selected:border-ink aria-selected:bg-ink aria-selected:text-white"
              >
                {w === "me" ? "You" : people.pa.name} · {of(w).filter((t) => t.done).length}/{of(w).length}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={app.s.doneLast}
            aria-label="Move done to-dos to the bottom"
            title="Move done to-dos to the bottom"
            onClick={() => app.patch((p) => ({ doneLast: !p.doneLast }))}
            className="ml-auto flex flex-none items-center gap-1.5 rounded-full border-2 border-line bg-white px-2.5 py-1.5 text-[14px] font-bold hover:border-ink aria-pressed:border-ink aria-pressed:bg-mint sm:px-3"
          >
            <SinkDoneIcon size={18} />
            <span className="max-sm:hidden">Done last</span>
          </button>
        </div>

        <div className="grid gap-4 min-[1280px]:grid-cols-2">
          {(["me", "pa"] as const).map((w) => (
            <PersonList key={w} app={app} who={w} list={of(w)} hidden={tab !== w} />
          ))}
        </div>

        {/* Under the day's list on wider screens; phones have the bar along the bottom (AddBar). */}
        <div className="max-sm:hidden">
          <QuickAdd key={sel.id} app={app} day={sel.id} placeholder={`Add for ${sel.isToday ? "today" : sel.long}`} />
        </div>

        {app.isThisWeek && nudges.length > 0 && <CheckIns app={app} nudges={nudges} />}
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="relative">
          <TileIcon className="bg-sun"><TargetIcon size={18} /></TileIcon>
          <MonthGoals app={app} />
        </div>

        <LaterThisWeek app={app} />

        <Unplanned app={app} />

        <div className="hidden lg:block">
          <Streaks app={app} />
        </div>
      </div>

      <AddBar app={app} />

    </SkyPage>
  );
}

/**
 * To-dos for sometime this week, not on a day yet. Chips under the title narrow it to yours or your
 * partner's, each with how many there are; the field adds one, and goal steps come last.
 */
function LaterThisWeek({ app }: { app: TwoDo }) {
  const { backlog, people } = app;
  const [show, setShow] = useState<WhoShown>("all");
  const count = (f: WhoShown) => (f === "all" ? backlog.length : backlog.filter((t) => isFor(t, f)).length);
  const shown = show === "all" ? backlog : backlog.filter((t) => isFor(t, show));
  const { plain, fromGoals } = splitBacklog(shown);
  // Only worth filtering once both of you can have things here.
  const filters = app.s.holders >= 2 || count("pa") > 0;

  return (
    <section className="relative flex flex-col gap-3 rounded-[24px] bg-mint-soft p-5 pt-6" aria-labelledby="week-later">
      <TileIcon className="bg-mint"><StarIcon size={18} /></TileIcon>
      <div className="flex items-baseline justify-between">
        <h2 id="week-later" className="m-0 text-[22px] font-bold">Later this week</h2>
        {!filters && <span className="rounded-full bg-white px-2.5 py-px text-[13px] font-extrabold">{backlog.length}</span>}
      </div>
      {filters && (
        <WhoFilter value={show} onChange={setShow} counts={{ all: count("all"), me: count("me"), pa: count("pa") }} partner={people.pa.name} label="Show to-dos for" />
      )}
      <QuickAdd app={app} day={null} placeholder="Add for sometime this week" />
      <SortableList className="flex flex-col gap-3" items={plain} canMove={app.canChange} onReorder={app.actions.reorder} render={(t, handle) => <LaterRow app={app} t={t} handle={handle} />} />
      {fromGoals.length > 0 && <span className="mt-1 font-hand text-[21px] leading-none font-bold text-coral">from your goals</span>}
      <SortableList className="flex flex-col gap-3" items={fromGoals} canMove={app.canChange} onReorder={app.actions.reorder} render={(t, handle) => <LaterRow app={app} t={t} handle={handle} />} />
      {shown.length === 0 && (
        <p className="m-0 text-center text-[15px] font-bold text-[#085041]">
          {backlog.length === 0 ? "Everything’s on a day. Nice." : show === "me" ? "Nothing of yours waiting. Nice." : `Nothing of ${people.pa.name}’s waiting.`}
        </p>
      )}
    </section>
  );
}

/**
 * Things that came up and got done without being planned: one logged here is saved as done on the
 * chosen day. They stay out of the lists and rings, which show how the plan went, and go to the
 * done pile marked "unplanned".
 */
export function Unplanned({ app }: { app: TwoDo }) {
  const { sel, dayUnplanned, people, actions } = app;
  const [text, setText] = useState("");
  const future = sel.id > app.today;
  const on = sel.isToday ? "today" : `on ${sel.long}`;
  const log = () => actions.logUnplanned(text, sel.id) && setText("");

  return (
    <section className="relative flex flex-col gap-3 rounded-[24px] bg-blush p-5 pt-6" aria-labelledby="week-unplanned">
      <TileIcon className="bg-coral"><SparkIcon size={18} /></TileIcon>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="week-unplanned" className="m-0 text-[22px] font-bold">Unplanned, but done</h2>
        {dayUnplanned.length > 0 && <span className="rounded-full bg-white px-2.5 py-px text-[13px] font-extrabold">{dayUnplanned.length}</span>}
      </div>
      {future ? (
        <p className="m-0 text-[15px] font-bold text-muted">Come back on {sel.long} to log what came up.</p>
      ) : (
        <AddField
          id={`unplanned-${sel.id}`}
          label={`Log something you did ${on} that wasn't planned`}
          value={text}
          onChange={setText}
          onAdd={log}
          placeholder={sel.isToday ? "What did you just do?" : "What came up that day?"}
          addLabel={`Log it as done ${on}`}
        />
      )}
      {dayUnplanned.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {dayUnplanned.map((t) => {
            const who = people[t.by];
            return (
              <li key={t.id} className="flex items-center gap-2.5 rounded-[16px] border-2 border-ink bg-white py-2 pr-1.5 pl-2.5">
                <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full border-2 border-ink bg-mint">
                  <CheckIcon size={14} strokeWidth={3.6} className="text-ink" />
                </span>
                <span className="min-w-0 flex-1 text-[15px] leading-snug font-bold [overflow-wrap:anywhere]">{t.title}</span>
                {app.s.holders >= 2 && <Face person={who} className={`av !size-7 flex-none !text-[12px] ${t.by === "pa" ? "pa" : ""}`} title={who.name} />}
                {app.canChange(t) ? (
                  <button type="button" className="icon-btn size-8 flex-none" onClick={() => actions.remove(t.id)} aria-label={`Delete ${t.title}`}>
                    <CloseIcon size={16} />
                  </button>
                ) : (
                  <span className="w-1 flex-none" />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!future && dayUnplanned.length === 0 && (
        <p className="m-0 text-center text-[14px] font-bold text-muted">Fixed a leak? Helped a friend out? Log it here so it counts.</p>
      )}
    </section>
  );
}

/** A small round badge that sits on a tile's top edge. */
function TileIcon({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span aria-hidden="true" className={`absolute -top-3.5 left-5 z-10 grid size-8 place-items-center rounded-full border-2 border-ink ${className}`}>
      {children}
    </span>
  );
}

/** The week on the sky band: quiet numbers, today in sun, the chosen day lifted out in cream. */
function SkyStrip({ app }: { app: TwoDo }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
      {app.days.map((d) => {
        const mine = app.s.tasks.filter((t) => t.day === d.id);
        const by = (w: Who) => mine.filter((t) => isFor(t, w));
        return (
          <button
            key={d.id}
            type="button"
            aria-pressed={d.on}
            aria-label={`${d.long} ${d.date}: ${d.done} of ${d.count} done`}
            onClick={() => app.patch({ selDay: d.id })}
            className={`flex flex-col items-center gap-1 rounded-[16px] py-2 transition-colors ${
              d.on ? "bg-[#FBFAF6] text-ink" : d.isToday ? "bg-sun text-ink" : "text-(--sky-muted) hover:bg-(--sky-hover)"
            }`}
          >
            <span className="text-[11px] font-bold uppercase opacity-80">{d.letter}</span>
            <span className="text-[19px] leading-none font-bold">{Number(d.id.slice(8))}</span>
            <span className="flex gap-0.5">
              {(["me", "pa"] as const).map((w) => {
                const list = by(w);
                const all = list.length > 0 && list.every((t) => t.done);
                const tone = d.on || d.isToday ? "border-ink" : "border-(--sky-muted)";
                return <span key={w} className={`size-2 rounded-full border-[1.5px] ${tone} ${all ? (w === "me" ? "bg-sun" : "bg-pink") : list.length ? "bg-white" : "opacity-30"}`} />;
              })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One person's progress for the day, drawn for the sky band. */
function Ring({ who, label, list, on, onClick }: { who: Who; label: string; list: Task[]; on: boolean; onClick: () => void }) {
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? done / list.length : 0;
  const r = 21;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="flex items-center gap-2 rounded-full text-left min-[1280px]:pointer-events-none">
      <span className="relative grid size-[52px] place-items-center">
        <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="26" cy="26" r={r} fill="none" stroke="var(--sky-track)" strokeWidth="6" />
          <circle cx="26" cy="26" r={r} fill="none" stroke={who === "me" ? "var(--sky-me)" : "var(--sky-pa)"} strokeWidth="6" strokeDasharray={`${pct * c} ${c}`} strokeLinecap="round" className="transition-[stroke-dasharray] duration-500" />
        </svg>
        <span className="relative text-[13px] font-extrabold">{done}/{list.length}</span>
      </span>
      <span className={`text-[14px] leading-tight font-bold ${on ? "text-(--sky-fg)" : "text-(--sky-muted)"}`}>{label}</span>
    </button>
  );
}

function PersonList({ app, who, list, hidden }: { app: TwoDo; who: Who; list: Task[]; hidden: boolean }) {
  const name = who === "me" ? "You" : app.people.pa.name;
  const cleared = list.length > 0 && list.every((t) => t.done);
  // To-dos with a time come first, in time order (their time is their place, so they aren't dragged).
  // Then one-off to-dos, and repeating ones underneath, each group dragged on its own. Within a
  // group, done ones sink below the rest when that's turned on.
  const sink = (l: Task[]) => (app.s.doneLast ? [...l.filter((t) => !t.done), ...l.filter((t) => t.done)] : l);
  const timed = sink(byTime(list.filter((t) => t.time)));
  const once = sink(list.filter((t) => !t.routineId && !t.time));
  const repeating = sink(list.filter((t) => t.routineId && !t.time));
  const row = (t: Task, handle: ReactNode) => <TaskRow app={app} t={t} handle={handle} />;
  return (
    <div className={`${hidden ? "max-[1279px]:hidden" : ""} flex min-w-0 flex-col gap-2`}>
      <span className="font-hand text-[21px] leading-none font-bold max-[1279px]:hidden">{who === "me" ? "your list" : `${name}'s list`}</span>
      {cleared && (
        <div className="flex items-center gap-2 rounded-[14px] border-2 border-ink bg-mint-soft px-3 py-2 text-[14px] font-extrabold">
          <StarIcon size={18} /> {who === "me" ? "You cleared your day." : `${name} cleared their day.`}
        </div>
      )}
      {timed.length > 0 && (
        <>
          {timed.length < list.length && (
            <span className="flex items-center gap-1.5 font-hand text-[21px] leading-none font-bold text-[#0b6b58]">
              <ClockIcon size={16} /> by the clock
            </span>
          )}
          <div className="flex flex-col gap-2">
            {timed.map((t) => (
              <TaskRow key={t.id} app={app} t={t} />
            ))}
          </div>
        </>
      )}
      {timed.length > 0 && once.length > 0 && (
        <span className="mt-2 flex items-center gap-1.5 font-hand text-[21px] leading-none font-bold text-muted">any time</span>
      )}
      <SortableList items={once} canMove={app.canChange} onReorder={app.actions.reorder} render={row} />
      {repeating.length > 0 && (
        <span className={`flex items-center gap-1.5 font-hand text-[21px] leading-none font-bold text-coral ${once.length + timed.length > 0 ? "mt-2" : ""}`}>
          <RepeatIcon size={16} /> repeating
        </span>
      )}
      <SortableList items={repeating} canMove={app.canChange} onReorder={app.actions.reorder} render={row} />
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
    <section className="flex flex-col gap-3 rounded-[24px] bg-butter p-5 pt-6" aria-labelledby="week-goals">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="week-goals" className="m-0 text-[22px] font-bold">{monthName(month)}’s goals</h2>
        <button type="button" onClick={() => app.actions.openMonth(month)} className="flex flex-none items-center text-[14px] font-bold whitespace-nowrap text-coral hover:underline">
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

/**
 * Phones: the field to add a to-do for the chosen day, along the bottom of the screen, always one tap
 * away. It stays on the visible bottom edge, above the keyboard while typing (useDockBottom).
 */
function AddBar({ app }: { app: TwoDo }) {
  const { sel } = app;
  const bar = useRef<HTMLDivElement>(null);
  useDockBottom(bar);
  return (
    <div
      ref={bar}
      className="fixed inset-x-0 bottom-0 z-40 rounded-t-[22px] border-t-2 border-ink bg-[#FBFAF6]/95 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_24px_-14px_rgba(27,26,46,0.35)] backdrop-blur data-keyboard:pb-3 sm:hidden"
    >
      <QuickAdd key={`bar-${sel.id}`} id={`bar-${sel.id}`} app={app} day={sel.id} placeholder={`Add for ${sel.isToday ? "today" : sel.long}`} />
    </div>
  );
}
