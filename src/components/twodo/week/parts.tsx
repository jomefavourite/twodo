"use client";

import { useState, type ReactNode } from "react";
import { isFor, type Task, type Who } from "@/lib/twodo/data";
import { monthKey } from "@/lib/twodo/dates";
import { goalNudges, type Nudge, type NudgeAction } from "@/lib/twodo/nudges";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CalendarIcon, CheckIcon, ClockIcon, CloseIcon, FlameIcon, LockIcon, NoteIcon, PencilIcon, PeopleIcon, PlusIcon, RepeatIcon, TargetIcon, TrashIcon, UndoIcon } from "../icons";
import { GoalChip } from "../goals/GoalScreens";
import { chunkySkin } from "../chunky/goalSkin";
import { NotesPanel } from "../chunky/TaskNotes";
import { DAY_NAMES, weekdayIndex } from "@/lib/twodo/repeat";
import { parseWhen, whenLabel } from "@/lib/twodo/time";
import type { When } from "@/lib/twodo/data";
import { RepeatButton, RepeatChip, RepeatOptions } from "./Repeat";
import { CalendarPanel, TimeButton, TimeChip, TimePanel } from "./Time";
import { MoreMenu } from "../MoreMenu";
import { Stamp } from "../Stamp";
import { Face } from "../Face";
import { TitleEdit } from "../TitleEdit";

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
        const by = (w: Who) => mine.filter((t) => isFor(t, w));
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

/** Who a to-do is for: the adder's face, or both faces overlapping for a joint one. */
export function Owners({ app, t, className = "" }: { app: TwoDo; t: Task; className?: string }) {
  const { people } = app;
  const cls = (w: Who) => `av !size-7 !text-[12px] ${w === "pa" ? "pa" : ""}`;
  if (!t.joint) return <Face person={people[t.by]} className={`${cls(t.by)} ${className}`} title={`Added by ${people[t.by].name}`} />;
  return (
    <span className={`flex flex-none ${className}`} title={`Joint: you and ${people.pa.name}`}>
      <Face person={people.me} className={cls("me")} />
      <Face person={people.pa} className={`${cls("pa")} -ml-2.5`} />
    </span>
  );
}

/** "Joint", with both your faces: on a to-do that is both of yours. */
function JointChip({ app }: { app: TwoDo }) {
  const { people } = app;
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-[#eef0ff] py-0.5 pr-2 pl-0.5 text-[12px] font-extrabold text-[#2f45c9]" title={`Joint: you and ${people.pa.name}`}>
      <span className="flex">
        <Face person={people.me} className="av !size-5 !border-[1.5px] !text-[9px]" />
        <Face person={people.pa} className="av pa -ml-1.5 !size-5 !border-[1.5px] !text-[9px]" />
      </span>
      Joint
    </span>
  );
}

/**
 * A text field with small toggles (joint, repeat) sitting inside it on the right, and the round add
 * button beside it: the toggles take little room, so the words get most of the width.
 */
export function AddField({
  id,
  label,
  value,
  onChange,
  onAdd,
  placeholder,
  tools,
  addLabel,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  placeholder: string;
  tools?: ReactNode;
  addLabel: string;
}) {
  return (
    <div className="relative flex min-w-0 items-center gap-2">
      <div className="field flex min-h-12 min-w-0 flex-1 items-center gap-0.5 !pr-1.5 focus-within:!border-coral">
        <label className="sr-only" htmlFor={id}>{label}</label>
        <input
          id={id}
          className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-(--color-placeholder)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && onAdd()}
          placeholder={placeholder}
          enterKeyHint="done"
        />
        {tools}
      </div>
      <button type="button" className="btn min-h-12 w-12 flex-none bg-coral p-0 text-white" onClick={onAdd} aria-label={addLabel}>
        <PlusIcon size={22} />
      </button>
    </div>
  );
}

/** Makes a new to-do joint (for both of you) or just yours. Only offered once your partner has joined. */
export function JointButton({ app, on, onChange }: { app: TwoDo; on: boolean; onChange: (on: boolean) => void }) {
  if (app.s.holders < 2) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      title={on ? `Joint with ${app.people.pa.name}` : "Just yours: tap to make it joint"}
      aria-label={`Joint to-do with ${app.people.pa.name}`}
      className="grid size-9 flex-none place-items-center rounded-full text-muted transition-colors hover:bg-[#f3f1ea] hover:text-ink aria-pressed:bg-[#eef0ff] aria-pressed:text-[#2f45c9]"
    >
      <PeopleIcon size={19} />
    </button>
  );
}

/** A to-do on a day: drag handle, tick, title, goal and owner, with its actions in a "⋯" menu. */
export function TaskRow({ app, t, handle }: { app: TwoDo; t: Task; handle?: ReactNode }) {
  const { actions, people, s } = app;
  const notes = t.notes ?? [];
  // Your partner's own to-do: you can read it and add notes, nothing else.
  const locked = !app.canChange(t);
  const open = s.openNote === t.id;
  const routine = app.routineOf(t);
  const [editRepeat, setEditRepeat] = useState(false);
  const [editing, setEditing] = useState(false);
  // The panel open under the row, if any: its time, or adding it to a calendar.
  const [panel, setPanel] = useState<"time" | "calendar" | null>(null);
  const when = t.time ? { time: t.time, minutes: t.minutes } : null;
  return (
    <div className="flex flex-col gap-2">
      {/* Top-aligned, so a long title wraps into a paragraph beside the tick instead of being squeezed. */}
      <div className={`relative flex items-start gap-2.5 rounded-[16px] border-[2.5px] border-ink py-3 pr-2 pl-3 ${t.done ? "bg-done" : t.missed ? "bg-blush" : "bg-white"} ${s.justDone === t.id ? "stamp-thud" : ""}`}>
        <Stamp key={s.burst} on={s.justDone === t.id} />
        {handle}
        <button
          className={`check size-9 flex-none ${locked ? "cursor-not-allowed opacity-60" : ""}`}
          aria-pressed={t.done}
          aria-disabled={locked}
          aria-label={locked ? `${t.title}: ${t.done ? "done" : t.missed ? "missed" : "not done yet"} (${people.pa.name}'s)` : `Mark ${t.title} as ${t.done ? "not done" : "done"}${t.missed ? " (marked missed)" : ""}`}
          onClick={() => actions.toggle(t.id)}
        >
          <CheckIcon size={18} className="text-ink" />
        </button>
        {/* pt lines the first line of the title up with the middle of the tick. */}
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 pt-[6px]">
          {editing ? (
            <TitleEdit
              value={t.title}
              hint={routine ? "Renames the days it repeats on from today" : undefined}
              onSave={(title) => actions.renameTask(t.id, title)}
              onClose={() => setEditing(false)}
              className="text-[16px]"
            />
          ) : (
            <span className={`text-[16px] leading-[1.4] font-bold [overflow-wrap:anywhere] ${t.done ? "text-muted line-through decoration-coral decoration-2" : t.missed ? "text-muted" : ""}`}>{t.title}</span>
          )}
          {(when || t.missed || routine || t.goalId || t.joint) && (
            <span className="flex flex-wrap items-center gap-1.5">
              {when && (
                <TimeChip
                  when={when}
                  onClick={locked ? undefined : () => setPanel((p) => (p === "time" ? null : "time"))}
                  label={`At ${whenLabel(when)}. Change the time`}
                />
              )}
              {t.missed && (
                <span className="flex items-center gap-1 rounded-full border-2 border-[#c2410c] bg-white px-2 py-0.5 text-[12px] font-extrabold text-[#c2410c]">
                  <CloseIcon size={11} strokeWidth={3.4} />
                  Missed
                </span>
              )}
              {/* Whose it is only needs saying when it's both of yours; each list is already one person's. */}
              {t.joint && <JointChip app={app} />}
              {routine && <RepeatChip days={routine.days} />}
              <GoalChip app={app} k={chunkySkin} task={t} />
            </span>
          )}
          {notes.length > 0 && !open && (
            <button
              type="button"
              onClick={() => actions.toggleNote(t.id)}
              aria-label={`Notes for ${t.title} (${notes.length})`}
              className="flex min-w-0 items-center gap-1.5 self-start text-left text-[13px] leading-snug text-muted hover:text-ink"
            >
              <NoteIcon size={14} className="flex-none" />
              {notes.length > 1 && <span className="flex-none font-extrabold">{notes.length}</span>}
              <span className="line-clamp-1 [overflow-wrap:anywhere]">“{notes[notes.length - 1].text}”</span>
            </button>
          )}
        </span>
        <TaskMenu app={app} t={t} onEdit={() => setEditing(true)} onEditRepeat={() => setEditRepeat(true)} onPanel={setPanel} />
      </div>
      {panel === "time" && <TimePanel app={app} t={t} onClose={() => setPanel(null)} />}
      {panel === "calendar" && <CalendarPanel app={app} t={t} onClose={() => setPanel(null)} />}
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
 * The "⋯" menu on a to-do: edit, notes, mark as missed (once its day has come), back to later, delete. A repeating to-do's copy instead offers to
 * change how it repeats, skip just this day, or stop repeating (ticked days stay in the archive).
 */
function TaskMenu({
  app,
  t,
  onEdit,
  onEditRepeat,
  onPanel,
}: {
  app: TwoDo;
  t: Task;
  onEdit: () => void;
  onEditRepeat: () => void;
  onPanel: (panel: "time" | "calendar") => void;
}) {
  const { actions } = app;
  const locked = !app.canChange(t);
  const count = t.notes?.length ?? 0;
  const notesOpen = app.s.openNote === t.id;
  const routine = app.routineOf(t);
  const notesItem = { label: notesOpen ? "Hide notes" : count ? `Notes (${count})` : "Add a note", icon: <NoteIcon size={18} />, run: () => actions.toggleNote(t.id) };
  const editItem = { label: "Edit", icon: <PencilIcon size={18} />, run: onEdit };
  const timeItem = { label: t.time ? "Change time" : "Set a time", icon: <ClockIcon size={18} />, run: () => onPanel("time") };
  const calendarItem = { label: "Add to calendar", icon: <CalendarIcon size={18} />, run: () => onPanel("calendar") };
  const skipLabel = t.day === app.today ? "Skip today" : t.day ? `Skip ${DAY_NAMES[weekdayIndex(t.day)]}` : "Skip this one";
  // A day can only be missed once it has come: today or earlier.
  const missedItem = t.missed
    ? [{ label: "Not missed", icon: <UndoIcon size={18} />, run: () => actions.setMissed(t.id, false) }]
    : t.day && t.day <= app.today
      ? [{ label: "Mark as missed", icon: <CloseIcon size={18} />, run: () => actions.setMissed(t.id, true) }]
      : [];
  // Only the one who added it can make it joint, or just theirs again.
  const jointItem =
    t.by === "me" && app.s.holders >= 2
      ? [{ label: t.joint ? "Make it just mine" : `Make it joint with ${app.people.pa.name}`, icon: <PeopleIcon size={18} />, run: () => actions.setJoint(t.id, !t.joint) }]
      : [];
  return (
    <MoreMenu
      label={`More for ${t.title}`}
      menuLabel={`Actions for ${t.title}`}
      items={
        locked
          ? [notesItem, calendarItem, { label: `${app.people.pa.name}'s to-do`, icon: <LockIcon size={18} />, run: () => actions.say(`Only ${app.people.pa.name} can change this one`), muted: true }]
          : routine
          ? [
              editItem,
              timeItem,
              notesItem,
              calendarItem,
              ...missedItem,
              ...jointItem,
              { label: "Change repeat", icon: <RepeatIcon size={18} />, run: onEditRepeat },
              { label: skipLabel, icon: <UndoIcon size={18} />, run: () => actions.remove(t.id) },
              { label: "Stop repeating", icon: <TrashIcon size={18} />, run: () => actions.stopRoutine(routine.id), danger: true },
            ]
          : [
              editItem,
              timeItem,
              notesItem,
              calendarItem,
              ...missedItem,
              ...jointItem,
              { label: "Move to later this week", icon: <UndoIcon size={18} />, run: () => actions.setDay(t.id, null) },
              { label: "Delete", icon: <TrashIcon size={18} />, run: () => actions.remove(t.id), danger: true },
            ]
      }
    />
  );
}

/** An unplanned to-do: one tap for today, a day picker, and a "⋯" menu to edit or delete it. */
export function LaterRow({ app, t, handle }: { app: TwoDo; t: Task; handle?: ReactNode }) {
  const [pick, setPick] = useState(false);
  const [editing, setEditing] = useState(false);
  const { actions } = app;
  const todayInWeek = app.days.some((d) => d.isToday);
  const locked = !app.canChange(t);
  return (
    // A container, so the row lays itself out by its own width: title and buttons on one line when
    // there's room, buttons under the title when it's narrow. Either way the row is centered top to bottom.
    <div className="@container flex flex-col gap-2 rounded-[16px] border-[2.5px] border-ink bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        {handle}
        <Owners app={app} t={t} />
        <div className="flex min-w-0 flex-1 flex-col gap-2 @xs:flex-row @xs:items-center @xs:gap-3">
          <span className="flex min-w-0 flex-col gap-0.5 @xs:flex-1">
            {editing ? (
              <TitleEdit value={t.title} onSave={(title) => actions.renameTask(t.id, title)} onClose={() => setEditing(false)} className="text-[16px]" />
            ) : (
              <span className="text-[15px] leading-snug font-bold [overflow-wrap:anywhere]">{t.title}</span>
            )}
            <GoalChip app={app} k={chunkySkin} task={t} />
          </span>
          {!locked && <span className="flex flex-none flex-wrap items-center gap-1.5">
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
          </span>}
        </div>
        {!locked && <MoreMenu
          label={`More for ${t.title}`}
          menuLabel={`Actions for ${t.title}`}
          triggerClassName="icon-btn -mr-1 size-8 text-[18px] font-bold"
          items={[
            { label: "Edit", icon: <PencilIcon size={18} />, run: () => setEditing(true) },
            ...(t.by === "me" && app.s.holders >= 2
              ? [{ label: t.joint ? "Make it just mine" : `Make it joint with ${app.people.pa.name}`, icon: <PeopleIcon size={18} />, run: () => actions.setJoint(t.id, !t.joint) }]
              : []),
            // A goal step can go back to its goal, off the week, without being deleted.
            ...(t.goalId ? [{ label: "Back to the goal", icon: <UndoIcon size={18} />, run: () => actions.sendStep(t.id, null) }] : []),
            { label: t.goalId ? "Delete step" : "Delete", icon: <TrashIcon size={18} />, run: () => actions.remove(t.id), danger: true },
          ]}
        />}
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
 * A field that adds a to-do, with its own draft text. For a day's list it also has a time button and
 * a repeat button, and it notices a time or a repeat at the end of what's typed ("Gym at 7am every
 * weekday"): the buttons light up with them, and the to-do is saved as "Gym", at 7 AM on weekdays.
 * Picking a time or a repeat by hand overrides what was spotted.
 */
export function QuickAdd({ app, day, placeholder, id }: { app: TwoDo; day: string | null; placeholder: string; id?: string }) {
  const [v, setV] = useState("");
  // A repeat and a time picked by hand; `undefined` means none picked, so one spotted in the text applies.
  const [picked, setPicked] = useState<number[] | null | undefined>(undefined);
  const [pickedTime, setPickedTime] = useState<When | null | undefined>(undefined);
  const [joint, setJoint] = useState(false);
  // Only a day's list looks for "every day" or "at 7am" in what's typed.
  const spotted = day ? parseWhen(v, { repeat: picked === undefined, time: pickedTime === undefined }) : null;
  const repeat = picked === undefined ? (spotted?.days ?? null) : picked;
  const when = pickedTime === undefined ? (spotted?.when ?? null) : pickedTime;
  const title = spotted ? spotted.title : v;

  const reset = () => {
    setV("");
    setPicked(undefined);
    setPickedTime(undefined);
    setJoint(false);
  };
  const add = () => {
    if (day && repeat) {
      if (app.actions.addRoutine(title, repeat, day, joint, when)) reset();
    } else if (app.actions.addTask(title, day, joint, when)) reset();
  };

  return (
    <AddField
      id={id ?? `qa-${day ?? "week"}`}
      label={placeholder}
      value={v}
      onChange={setV}
      onAdd={add}
      placeholder={placeholder}
      addLabel={`${placeholder}${joint ? ", joint" : ""}${repeat ? ", repeating" : ""}${when ? `, at ${whenLabel(when)}` : ""}`}
      tools={
        <>
          <JointButton app={app} on={joint} onChange={setJoint} />
          {day && <TimeButton value={when} onChange={setPickedTime} auto={pickedTime === undefined && !!spotted?.when} />}
          {day && <RepeatButton day={day} value={repeat} onChange={setPicked} auto={picked === undefined && !!spotted?.days} />}
        </>
      }
    />
  );
}
