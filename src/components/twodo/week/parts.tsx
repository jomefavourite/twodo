"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Task, Who } from "@/lib/twodo/data";
import { monthKey } from "@/lib/twodo/dates";
import { goalNudges, type Nudge, type NudgeAction } from "@/lib/twodo/nudges";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CheckIcon, FlameIcon, NoteIcon, PencilIcon, PlusIcon, RepeatIcon, TargetIcon, TrashIcon, UndoIcon } from "../icons";
import { GoalChip } from "../goals/GoalScreens";
import { chunkySkin } from "../chunky/goalSkin";
import { NotesPanel } from "../chunky/TaskNotes";
import { DAY_NAMES, parseRepeat, weekdayIndex } from "@/lib/twodo/repeat";
import { RepeatButton, RepeatChip, RepeatOptions } from "./Repeat";
import { MoreMenu } from "../MoreMenu";
import { Stamp } from "../Stamp";
import { Face } from "../Face";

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

/** Each kind of check-in's tint, and the word on its tag. */
const TONE: Record<Nudge["kind"], { bg: string; tag: string; tagText: string }> = {
  missed: { bg: "bg-blush", tag: "Missed", tagText: "text-[#c2410c]" },
  deadline: { bg: "bg-butter", tag: "Ending soon", tagText: "text-[#8a5a00]" },
  unplanned: { bg: "bg-mint-soft", tag: "Not this week", tagText: "text-[#0b6b58]" },
  unscheduled: { bg: "bg-mint-soft", tag: "No day yet", tagText: "text-[#0b6b58]" },
  empty: { bg: "bg-[#eef0ff]", tag: "No steps", tagText: "text-[#2f45c9]" },
};

/** How many check-ins a phone shows before "Show more", so the week's lists aren't pushed far down. */
const PHONE_SHOWN = 2;

/**
 * The "Goal check-ins" on This week: a stack on phones (the first two, then "Show more") and two
 * columns on wider screens.
 */
export function CheckIns({ app, nudges }: { app: TwoDo; nudges: Nudge[] }) {
  const [all, setAll] = useState(false);
  const hidden = nudges.length - PHONE_SHOWN;
  return (
    <section aria-labelledby="week-check" className="flex flex-col gap-3 pt-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="week-check" className="m-0 text-[22px] font-bold">Goal check-ins</h2>
        <span className="font-hand text-[20px] font-bold text-coral">{nudges.length} to look at</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {nudges.map((n, i) => (
          <div key={n.key} className={`min-w-0 ${!all && i >= PHONE_SHOWN ? "max-sm:hidden" : ""}`}>
            <NudgeCard app={app} n={n} />
          </div>
        ))}
      </div>
      {hidden > 0 && (
        <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className="self-center rounded-full border-2 border-line bg-white px-4 py-1.5 text-[14px] font-bold hover:border-ink sm:hidden">
          {all ? "Show fewer" : `Show ${hidden} more`}
        </button>
      )}
    </section>
  );
}

/**
 * One reminder about a goal, with its one-tap actions. The message already names the goal, so the
 * card leads with what kind of check-in it is and how far along the goal is.
 */
export function NudgeCard({ app, n }: { app: TwoDo; n: Nudge }) {
  const tone = TONE[n.kind];
  const partners = n.by === "pa";
  return (
    <article className={`flex h-full flex-col gap-3 rounded-[22px] p-4 ${tone.bg}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className={`flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[12px] font-extrabold ${tone.tagText}`}>
          <TargetIcon size={14} className="flex-none" />
          {tone.tag}
        </span>
        {partners && <span className="text-[13px] font-bold text-muted">{app.people.pa.name}’s goal</span>}
        <span className="ml-auto flex items-center gap-2 text-[12px] font-extrabold text-muted">
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white">
            <span className="block h-full rounded-full bg-mint" style={{ width: `${n.pct}%` }} />
          </span>
          {n.pct}%
        </span>
      </div>
      <p className="m-0 text-[16px] leading-snug font-bold [overflow-wrap:anywhere]">{n.text}</p>
      <p className="m-0 text-[14px] leading-snug text-muted [overflow-wrap:anywhere]">{n.detail}</p>
      {n.actions.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {n.actions.map((a, i) => (
            <button
              key={a.label}
              type="button"
              onClick={() => runNudge(app, a)}
              className={`rounded-full px-4 py-2 text-[14px] font-bold ${i === 0 ? "bg-ink text-white hover:bg-coral" : "border-2 border-ink/15 bg-white hover:border-ink"}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </article>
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

/**
 * A to-do's title as a field, opened from "Edit" in its menu. It grows with the text; Enter or
 * tapping away saves, Escape puts it back. An empty title is ignored, so the old one stays.
 */
function TitleEdit({ value, onSave, onClose, hint, className = "" }: { value: string; onSave: (title: string) => void; onClose: () => void; hint?: string; className?: string }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  // Closing unmounts the field, which can blur it too; this keeps one close from saving twice.
  const closed = useRef(false);
  const close = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    if (save) onSave(text);
    onClose();
  };
  useEffect(() => {
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  return (
    <span className="flex flex-col gap-1">
      <textarea
        ref={ref}
        rows={1}
        value={text}
        maxLength={300}
        aria-label="To-do"
        enterKeyHint="done"
        onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            close(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            close(false);
          }
        }}
        onBlur={() => close(true)}
        className={`w-full resize-none overflow-hidden rounded-[10px] border-2 border-ink bg-white px-2 py-1 leading-snug font-bold outline-none focus-visible:shadow-[0_0_0_3px_rgba(255,107,74,0.35)] ${className}`}
      />
      {hint && <span className="text-[12px] font-bold text-muted">{hint}</span>}
    </span>
  );
}

/** A to-do on a day: tick, title, goal and owner, with its actions in a "⋯" menu. */
export function TaskRow({ app, t }: { app: TwoDo; t: Task }) {
  const { actions, people, s } = app;
  const who = people[t.by];
  const notes = t.notes ?? [];
  const open = s.openNote === t.id;
  const routine = app.routineOf(t);
  const [editRepeat, setEditRepeat] = useState(false);
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className={`relative flex items-center gap-3 rounded-[16px] border-[2.5px] border-ink px-3 py-2.5 ${t.done ? "bg-done" : "bg-white"} ${s.justDone === t.id ? "stamp-thud" : ""}`}>
        <Stamp key={s.burst} on={s.justDone === t.id} />
        <button
          className="check size-9 flex-none"
          aria-pressed={t.done}
          aria-label={`Mark ${t.title} as ${t.done ? "not done" : "done"}`}
          onClick={() => actions.toggle(t.id)}
        >
          <CheckIcon size={18} className="text-ink" />
        </button>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {editing ? (
            <TitleEdit
              value={t.title}
              hint={routine ? "Renames the days it repeats on from today" : undefined}
              onSave={(title) => actions.renameTask(t.id, title)}
              onClose={() => setEditing(false)}
              className="text-[16px]"
            />
          ) : (
            <span className={`text-[16px] leading-snug font-bold break-words ${t.done ? "text-muted line-through decoration-coral decoration-2" : ""}`}>{t.title}</span>
          )}
          <span className="flex flex-wrap items-center gap-1.5">
            {routine && <RepeatChip days={routine.days} />}
            <GoalChip app={app} k={chunkySkin} task={t} />
            {notes.length > 0 && !open && <span className="truncate text-[13px] text-muted">“{notes[notes.length - 1].text}”</span>}
          </span>
        </span>
        <Face person={who} className={`av !size-7 !text-[12px] ${t.by === "pa" ? "pa" : ""}`} title={`Added by ${who.name}`} />
        <TaskMenu app={app} t={t} onEdit={() => setEditing(true)} onEditRepeat={() => setEditRepeat(true)} />
      </div>
      {routine && editRepeat && (
        <div className="flex flex-col gap-2 rounded-[16px] border-2 border-ink bg-white p-2" role="menu" aria-label={`How ${t.title} repeats`}>
          <span className="px-2 pt-1 text-[14px] font-bold text-muted">
            Repeat “{routine.title}” on
          </span>
          <RepeatOptions
            day={t.day ?? app.today}
            value={routine.days}
            allowNone={false}
            onChange={(days, preset) => {
              if (days) actions.setRoutineDays(routine.id, days);
              if (preset) setEditRepeat(false);
            }}
          />
          <button type="button" onClick={() => setEditRepeat(false)} className="self-end rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold hover:bg-butter">
            Done
          </button>
        </div>
      )}
      {open && (
        <NotesPanel app={app} task={t} emptyText="No notes yet." placeholder="Add a note for you both" addLabel="Add note" />
      )}
    </div>
  );
}

/**
 * The "⋯" menu on a to-do: edit, notes, back to later, delete. A repeating to-do's copy instead offers to
 * change how it repeats, skip just this day, or stop repeating (ticked days stay in the archive).
 */
function TaskMenu({ app, t, onEdit, onEditRepeat }: { app: TwoDo; t: Task; onEdit: () => void; onEditRepeat: () => void }) {
  const { actions } = app;
  const count = t.notes?.length ?? 0;
  const notesOpen = app.s.openNote === t.id;
  const routine = app.routineOf(t);
  const notesItem = { label: notesOpen ? "Hide notes" : count ? `Notes (${count})` : "Add a note", icon: <NoteIcon size={18} />, run: () => actions.toggleNote(t.id) };
  const editItem = { label: "Edit", icon: <PencilIcon size={18} />, run: onEdit };
  const skipLabel = t.day === app.today ? "Skip today" : t.day ? `Skip ${DAY_NAMES[weekdayIndex(t.day)]}` : "Skip this one";
  return (
    <MoreMenu
      label={`More for ${t.title}`}
      menuLabel={`Actions for ${t.title}`}
      badge={count}
      items={
        routine
          ? [
              editItem,
              notesItem,
              { label: "Change repeat", icon: <RepeatIcon size={18} />, run: onEditRepeat },
              { label: skipLabel, icon: <UndoIcon size={18} />, run: () => actions.remove(t.id) },
              { label: "Stop repeating", icon: <TrashIcon size={18} />, run: () => actions.stopRoutine(routine.id), danger: true },
            ]
          : [
              editItem,
              notesItem,
              { label: "Move to later this week", icon: <UndoIcon size={18} />, run: () => actions.setDay(t.id, null) },
              { label: "Delete", icon: <TrashIcon size={18} />, run: () => actions.remove(t.id), danger: true },
            ]
      }
    />
  );
}

/** An unplanned to-do: one tap for today, a day picker, and a "⋯" menu to edit or delete it. */
export function LaterRow({ app, t }: { app: TwoDo; t: Task }) {
  const [pick, setPick] = useState(false);
  const [editing, setEditing] = useState(false);
  const { actions, people } = app;
  const todayInWeek = app.days.some((d) => d.isToday);
  return (
    // A container, so the row lays itself out by its own width: title and buttons on one line when
    // there's room, buttons under the title when it's narrow. Either way the row is centered top to bottom.
    <div className="@container flex flex-col gap-2 rounded-[16px] border-[2.5px] border-ink bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <Face person={people[t.by]} className={`av !size-7 !text-[12px] ${t.by === "pa" ? "pa" : ""}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-2 @xs:flex-row @xs:items-center @xs:gap-3">
          <span className="flex min-w-0 flex-col gap-0.5 @xs:flex-1">
            {editing ? (
              <TitleEdit value={t.title} onSave={(title) => actions.renameTask(t.id, title)} onClose={() => setEditing(false)} className="text-[16px]" />
            ) : (
              <span className="text-[15px] leading-snug font-bold [overflow-wrap:anywhere]">{t.title}</span>
            )}
            <GoalChip app={app} k={chunkySkin} task={t} />
          </span>
          <span className="flex flex-none flex-wrap items-center gap-1.5">
            {todayInWeek && !pick && (
              <button type="button" onClick={() => actions.assign(t.id, app.today)} className="rounded-full border-2 border-ink bg-sun px-3 py-1 text-[13px] font-bold hover:bg-coral hover:text-white">
                Today
              </button>
            )}
            <button
              type="button"
              onClick={() => setPick((p) => !p)}
              aria-expanded={pick}
              className="rounded-full border-2 border-ink bg-white px-3 py-1 text-[13px] font-bold hover:bg-butter"
            >
              {pick ? "Cancel" : "Pick day"}
            </button>
          </span>
        </div>
        <MoreMenu
          label={`More for ${t.title}`}
          menuLabel={`Actions for ${t.title}`}
          triggerClassName="icon-btn -mr-1 size-8 text-[18px] font-bold"
          items={[
            { label: "Edit", icon: <PencilIcon size={18} />, run: () => setEditing(true) },
            // A goal step can go back to its goal, off the week, without being deleted.
            ...(t.goalId ? [{ label: "Back to the goal", icon: <UndoIcon size={18} />, run: () => actions.sendStep(t.id, null) }] : []),
            { label: t.goalId ? "Delete step" : "Delete", icon: <TrashIcon size={18} />, run: () => actions.remove(t.id), danger: true },
          ]}
        />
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

/**
 * A field that adds a to-do, with its own draft text. For a day's list it also has a repeat button,
 * and it notices a repeat in what's typed ("Read every day"): the button lights up with it, and the
 * to-do is saved as "Read", repeating every day. Picking a repeat by hand overrides what was spotted.
 */
export function QuickAdd({ app, day, placeholder }: { app: TwoDo; day: string | null; placeholder: string }) {
  const [v, setV] = useState("");
  // A repeat picked by hand; `undefined` means none picked, so one spotted in the text applies.
  const [picked, setPicked] = useState<number[] | null | undefined>(undefined);
  const spotted = day && picked === undefined ? parseRepeat(v) : null;
  const repeat = picked === undefined ? (spotted?.days ?? null) : picked;

  const reset = () => {
    setV("");
    setPicked(undefined);
  };
  const add = () => {
    if (day && repeat) {
      if (app.actions.addRoutine(spotted ? spotted.title : v, repeat, day)) reset();
    } else if (app.actions.addTask(v, day)) reset();
  };

  return (
    <div className="flex gap-2">
      <label className="sr-only" htmlFor={`qa-${day ?? "week"}`}>{placeholder}</label>
      <input
        id={`qa-${day ?? "week"}`}
        className="field min-h-12 min-w-0 flex-1"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
        placeholder={placeholder}
      />
      {day && <RepeatButton day={day} value={repeat} onChange={setPicked} auto={!!spotted} />}
      <button type="button" className="btn min-h-12 w-12 flex-none bg-coral p-0 text-white" onClick={add} aria-label={repeat ? `${placeholder}, repeating` : placeholder}>
        <PlusIcon size={22} />
      </button>
    </div>
  );
}
