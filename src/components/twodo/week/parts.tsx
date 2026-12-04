"use client";

import { useState } from "react";
import type { Task, Who } from "@/lib/twodo/data";
import { monthKey } from "@/lib/twodo/dates";
import { goalNudges, type Nudge, type NudgeAction } from "@/lib/twodo/nudges";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CheckIcon, CloseIcon, FlameIcon, PlusIcon, TargetIcon, UndoIcon } from "../icons";
import { GoalChip } from "../goals/GoalScreens";
import { chunkySkin } from "../chunky/goalSkin";
import { NoteButton, NotesPanel } from "../chunky/TaskNotes";

/** This month's goals as nudges. `who` keeps the ones that are yours (or shared), or your partner's. */
export function useNudges(app: TwoDo, who: Who | "all" = "me") {
  const goals = app.goal.goalsFor(monthKey(app.today));
  const mine = goals.filter((g) => who === "all" || g.by === "both" || g.by === who);
  return goalNudges(mine, app.today, app.thisWeek);
}

export function runNudge(app: TwoDo, a: NudgeAction) {
  if (a.kind === "day") app.actions.assign(a.stepId, a.day);
  else app.actions.openMonth(a.month);
}

const TONE: Record<Nudge["kind"], { bg: string; tag: string }> = {
  missed: { bg: "bg-blush", tag: "Missed" },
  deadline: { bg: "bg-butter", tag: "Ending soon" },
  unplanned: { bg: "bg-mint-soft", tag: "Not this week" },
  unscheduled: { bg: "bg-mint-soft", tag: "No day yet" },
  empty: { bg: "bg-white", tag: "No steps" },
};

/** One reminder about a goal, with its one-tap actions. */
export function NudgeCard({ app, n, compact }: { app: TwoDo; n: Nudge; compact?: boolean }) {
  const tone = TONE[n.kind];
  return (
    <div className={`flex flex-col gap-2.5 rounded-[18px] border-[2.5px] border-ink p-3.5 ${tone.bg}`}>
      <div className="flex items-center gap-2">
        <TargetIcon size={16} className="flex-none text-coral" />
        <button type="button" onClick={() => app.actions.openMonth(monthKey(app.today))} className="min-w-0 truncate text-left text-[13px] font-bold hover:underline">
          {n.goalTitle}
          {n.by !== "both" && n.by !== "me" && <span className="font-normal text-muted"> · {app.people[n.by].name}’s</span>}
        </button>
        <span className="ml-auto flex-none rounded-full border-2 border-ink bg-white px-2 py-px text-[11px] font-extrabold">{tone.tag}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full border-2 border-ink bg-white">
        <div className="h-full bg-mint" style={{ width: `${n.pct}%` }} />
      </div>
      <p className="m-0 text-[16px] leading-snug font-bold">{n.text}</p>
      {!compact && <p className="m-0 text-[14px] leading-snug text-muted">{n.detail}</p>}
      {n.actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {n.actions.map((a, i) => (
            <button
              key={a.label}
              type="button"
              onClick={() => runNudge(app, a)}
              className={`rounded-full border-2 border-ink px-3.5 py-1.5 text-[14px] font-bold ${i === 0 ? "bg-ink text-white hover:bg-coral" : "bg-white hover:bg-butter"}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Seven equal days that always fit, even on a phone; each shows how much of it is done. */
export function WeekStrip({ app, split }: { app: TwoDo; split?: boolean }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {app.days.map((d) => {
        const mine = app.s.tasks.filter((t) => t.day === d.id);
        const by = (w: Who) => mine.filter((t) => t.by === w);
        return (
          <button
            key={d.id}
            type="button"
            aria-pressed={d.on}
            aria-label={`${d.long} ${d.date}: ${d.done} of ${d.count} done`}
            onClick={() => app.patch({ selDay: d.id })}
            className={`flex flex-col items-center gap-1 rounded-[14px] border-2 border-ink py-1.5 transition-colors ${
              d.on ? "bg-ink text-white" : d.isToday ? "bg-sun" : "bg-white hover:bg-butter"
            }`}
          >
            <span className="text-[11px] font-bold uppercase opacity-80">{d.letter}</span>
            <span className="text-[17px] leading-none font-bold">{Number(d.id.slice(8))}</span>
            {split ? (
              <span className="flex gap-0.5">
                {(["me", "pa"] as const).map((w) => {
                  const list = by(w);
                  const all = list.length > 0 && list.every((t) => t.done);
                  return <span key={w} className={`size-2 rounded-full border-[1.5px] ${d.on ? "border-white" : "border-ink"} ${all ? (w === "me" ? "bg-sun" : "bg-pink") : list.length ? "bg-white" : "bg-transparent opacity-30"}`} />;
                })}
              </span>
            ) : (
              <span className={`h-1.5 w-[70%] overflow-hidden rounded-full ${d.on ? "bg-white/30" : "bg-line"}`}>
                <span className="block h-full rounded-full bg-mint" style={{ width: `${d.pct}%` }} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Streak pills for both of you. */
export function Streaks({ app }: { app: TwoDo }) {
  const { people, s, streakShown } = app;
  return (
    <div className="flex flex-wrap gap-2 text-[13px] font-extrabold">
      <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5">
        <FlameIcon size={14} strokeWidth={2.4} /> {people.me.name} · {streakShown}
      </span>
      <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-pink px-2.5 py-0.5">
        <FlameIcon size={14} strokeWidth={2.4} /> {people.pa.name} · {s.partnerStreak}
      </span>
    </div>
  );
}

/** A to-do on a day: tick, title, goal and owner, with its actions behind "⋯" on phones (always, when `narrow`). */
export function TaskRow({ app, t, narrow }: { app: TwoDo; t: Task; narrow?: boolean }) {
  const [more, setMore] = useState(false);
  const { actions, people, s } = app;
  const who = people[t.by];
  const notes = t.notes ?? [];
  const open = s.openNote === t.id;
  return (
    <div className="flex flex-col gap-2">
      <div className={`flex items-center gap-3 rounded-[16px] border-[2.5px] border-ink px-3 py-2.5 ${t.done ? "bg-done" : "bg-white"} ${s.justDone === t.id ? "pop" : ""}`}>
        <button
          className="check size-9 flex-none"
          aria-pressed={t.done}
          aria-label={`Mark ${t.title} as ${t.done ? "not done" : "done"}`}
          onClick={() => actions.toggle(t.id)}
        >
          <CheckIcon size={18} className="text-ink" />
        </button>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={`text-[16px] leading-snug font-bold ${t.done ? "text-muted line-through decoration-coral decoration-2" : ""}`}>{t.title}</span>
          <span className="flex flex-wrap items-center gap-1.5">
            <GoalChip app={app} k={chunkySkin} task={t} />
            {notes.length > 0 && !open && <span className="truncate text-[13px] text-muted">“{notes[notes.length - 1].text}”</span>}
          </span>
        </span>
        <span className={`av !size-7 !text-[12px] ${t.by === "pa" ? "pa" : ""}`} title={`Added by ${who.name}`}>{who.initial}</span>
        <div className={`${more ? "flex" : "hidden"} items-center gap-1 ${narrow ? "" : "sm:flex"}`}>
          <NoteButton app={app} task={t} size={36} />
          <button className="icon-btn size-9" onClick={() => actions.setDay(t.id, null)} aria-label={`Move ${t.title} back to this week's list`} title="Back to the week's list">
            <UndoIcon size={18} />
          </button>
          <button className="icon-btn size-9" onClick={() => actions.remove(t.id)} aria-label={`Delete ${t.title}`}>
            <CloseIcon size={18} />
          </button>
        </div>
        <button
          type="button"
          className={`icon-btn size-9 flex-none text-[18px] font-bold ${narrow ? "" : "sm:hidden"}`}
          aria-expanded={more}
          aria-label={`More for ${t.title}`}
          onClick={() => setMore((m) => !m)}
        >
          {more ? <CloseIcon size={16} /> : "⋯"}
        </button>
      </div>
      {open && (
        <NotesPanel app={app} task={t} emptyText="No notes yet." placeholder="Add a note for you both" addLabel="Add note" />
      )}
    </div>
  );
}

/** An unplanned to-do: one tap for today, or open a day picker. */
export function LaterRow({ app, t }: { app: TwoDo; t: Task }) {
  const [pick, setPick] = useState(false);
  const { actions, people } = app;
  const todayInWeek = app.days.some((d) => d.isToday);
  return (
    <div className="flex flex-col gap-2 rounded-[16px] border-[2.5px] border-ink bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className={`av !size-7 !text-[12px] ${t.by === "pa" ? "pa" : ""}`}>{people[t.by].initial}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] leading-snug font-bold">{t.title}</span>
          <GoalChip app={app} k={chunkySkin} task={t} />
        </span>
        {todayInWeek && !pick && (
          <button type="button" onClick={() => actions.assign(t.id, app.today)} className="flex-none rounded-full border-2 border-ink bg-sun px-3 py-1 text-[13px] font-bold hover:bg-coral hover:text-white">
            Today
          </button>
        )}
        <button
          type="button"
          onClick={() => setPick((p) => !p)}
          aria-expanded={pick}
          className="flex-none rounded-full border-2 border-ink bg-white px-3 py-1 text-[13px] font-bold hover:bg-butter"
        >
          {pick ? "Cancel" : "Pick day"}
        </button>
      </div>
      {pick && (
        <div className="grid grid-cols-7 gap-1">
          {app.days.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                actions.assign(t.id, d.id);
                setPick(false);
              }}
              aria-label={`Plan ${t.title} for ${d.long}`}
              disabled={d.id < app.today}
              className={`rounded-[10px] border-2 border-ink py-1.5 text-[13px] font-bold disabled:opacity-30 ${d.isToday ? "bg-sun" : "bg-white hover:bg-butter"}`}
            >
              {d.two}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A field that adds a to-do, with its own draft text. */
export function QuickAdd({ app, day, placeholder }: { app: TwoDo; day: string | null; placeholder: string }) {
  const [v, setV] = useState("");
  const add = () => app.actions.addTask(v, day) && setV("");
  return (
    <div className="flex gap-2">
      <label className="sr-only" htmlFor={`qa-${day ?? "week"}`}>{placeholder}</label>
      <input
        id={`qa-${day ?? "week"}`}
        className="field min-h-12 flex-1"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
        placeholder={placeholder}
      />
      <button type="button" className="btn min-h-12 w-12 flex-none bg-coral p-0 text-white" onClick={add} aria-label={placeholder}>
        <PlusIcon size={22} />
      </button>
    </div>
  );
}
