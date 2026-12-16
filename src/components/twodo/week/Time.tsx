"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import type { Task, When } from "@/lib/twodo/data";
import { dayDate } from "@/lib/twodo/dates";
import { LENGTHS, downloadIcs, endLabel, googleCalendarLink, lengthLabel, timeLabel, whenLabel } from "@/lib/twodo/time";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CalendarIcon, ClockIcon } from "../icons";

/** The time to start from when none is set yet: the next whole hour, or 9 AM. */
function suggested() {
  const h = new Date().getHours() + 1;
  return h >= 6 && h <= 22 ? `${String(h).padStart(2, "0")}:00` : "09:00";
}

/**
 * Picking a time of day and how long it takes. `value` null means any time that day. Changes are
 * reported as they're made; `onClear` takes the time off.
 */
export function TimeOptions({ value, onChange, onClear }: { value: When | null; onChange: (w: When) => void; onClear?: () => void }) {
  const id = useId();
  const time = value?.time ?? "";
  return (
    <div className="flex flex-col gap-3 p-1.5">
      <div className="flex items-center gap-2">
        <label htmlFor={`${id}-t`} className="text-[14px] font-bold text-muted">
          Starts at
        </label>
        <input
          id={`${id}-t`}
          type="time"
          step={300}
          value={time}
          onChange={(e) => e.target.value && onChange({ time: e.target.value, minutes: value?.minutes })}
          className="h-10 min-w-0 flex-1 rounded-[12px] border-2 border-line bg-white px-2.5 text-[16px] font-bold outline-none focus:border-coral"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] font-bold text-muted">How long</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="How long it takes">
          {LENGTHS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={value?.minutes === m}
              onClick={() => onChange({ time: time || suggested(), minutes: value?.minutes === m ? undefined : m })}
              className="rounded-full border-2 border-line bg-white px-2.5 py-1 text-[13px] font-extrabold hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {lengthLabel(m)}
            </button>
          ))}
        </div>
      </div>
      {value && (
        <p className="m-0 text-[13px] font-bold text-muted">
          {value.minutes ? `${timeLabel(value.time)} to ${endLabel(value)}` : `At ${timeLabel(value.time)}`}
        </p>
      )}
      {value && onClear && (
        <button type="button" onClick={onClear} className="self-start rounded-full px-1 text-[14px] font-bold text-coral underline-offset-2 hover:underline">
          No set time
        </button>
      )}
    </div>
  );
}

/** Closes a popover on Escape or a tap outside `box`. */
function useDismiss(open: boolean, box: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, box, close]);
}

/**
 * The clock button beside the field that adds a to-do: shows the time once one is set (picked, or
 * spotted in what was typed, like "Gym at 7am"), and opens the picker in a small popover.
 */
export function TimeButton({ value, onChange, auto }: { value: When | null; onChange: (w: When | null) => void; auto: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  useDismiss(open, wrap, close);
  useEffect(() => {
    if (open) wrap.current?.querySelector<HTMLInputElement>('input[type="time"]')?.focus();
  }, [open]);

  const label = value ? timeLabel(value.time) : null;
  return (
    <div ref={wrap} className="flex-none sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={value ? `At ${whenLabel(value)}${auto ? " (from what you typed)" : ""}. Change it` : "Set a time"}
        title={value ? `At ${whenLabel(value)}` : "Set a time"}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-[13px] font-extrabold transition-colors ${
          label ? "bg-mint-soft text-ink" : "text-muted hover:bg-[#f3f1ea] hover:text-ink"
        }`}
      >
        <ClockIcon size={17} className="flex-none" />
        {label && <span className="whitespace-nowrap max-sm:max-w-[4.5rem] max-sm:truncate">{label}</span>}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="When to do it"
          className="animate-bounce-in absolute right-0 bottom-[calc(100%+8px)] z-40 origin-bottom-right max-sm:left-0 max-sm:max-h-[70dvh] max-sm:overflow-y-auto sm:w-[280px] rounded-[18px] border-2 border-ink bg-white p-1.5 text-ink shadow-[0_14px_30px_-12px_rgba(27,26,46,0.4)] sm:top-[calc(100%+8px)] sm:bottom-auto sm:origin-top-right"
        >
          <TimeOptions
            value={value}
            onChange={onChange}
            onClear={() => {
              onChange(null);
              close();
            }}
          />
          <div className="flex justify-end px-1.5 pb-1.5">
            <button type="button" onClick={close} className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold hover:bg-butter">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The small "🕘 9:30 AM · 30 min" tag on a timed to-do; a button when the time can be changed. */
export function TimeChip({ when, onClick, label }: { when: When; onClick?: () => void; label?: string }) {
  const cls = "flex items-center gap-1 rounded-[10px] bg-mint-soft px-2 py-0.5 text-[12px] font-extrabold text-[#0b6b58]";
  const body = (
    <>
      <ClockIcon size={13} strokeWidth={2.8} className="flex-none" />
      {whenLabel(when)}
    </>
  );
  if (!onClick) return <span className={cls}>{body}</span>;
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`${cls} hover:bg-mint`}>
      {body}
    </button>
  );
}

/** The panel under a to-do for changing its time. */
export function TimePanel({ app, t, onClose }: { app: TwoDo; t: Task; onClose: () => void }) {
  const routine = app.routineOf(t);
  // Kept here while it's being picked, and saved when the panel closes, so dragging through the
  // time field doesn't send a change for every minute it passes.
  const [draft, setDraft] = useState<When | null>(t.time ? { time: t.time, minutes: t.minutes } : { time: suggested() });
  const save = () => {
    const same = draft?.time === t.time && draft?.minutes === t.minutes;
    if (!same) app.actions.setTime(t.id, draft);
    onClose();
  };
  return (
    <div className="flex flex-col gap-1 rounded-[16px] border-2 border-ink bg-white p-2" role="group" aria-label={`When to do ${t.title}`}>
      <span className="px-2 pt-1 text-[14px] font-bold text-muted">
        When to do “{t.title}”{routine ? " (every day it repeats, from today)" : ""}
      </span>
      <TimeOptions value={draft} onChange={setDraft} onClear={() => setDraft(null)} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-full px-4 py-1.5 text-[14px] font-bold text-muted hover:text-ink">
          Cancel
        </button>
        <button type="button" onClick={save} className="rounded-full border-2 border-ink bg-sun px-4 py-1.5 text-[14px] font-bold hover:bg-coral hover:text-white">
          Save
        </button>
      </div>
    </div>
  );
}

/**
 * The panel under a to-do for putting it on a calendar: Google Calendar opens with it filled in;
 * the .ics file opens in Apple Calendar, Outlook and the rest. Syncing everything is on the profile.
 */
export function CalendarPanel({ app, t, onClose }: { app: TwoDo; t: Task; onClose: () => void }) {
  if (!t.day) return null;
  const goal = app.goal.goalOf(t);
  const details = [goal ? `A step of the goal: ${goal.title}` : "", "Planned in twodo", typeof location !== "undefined" ? location.origin : ""].filter(Boolean).join("\n");
  const when = t.time ? whenLabel({ time: t.time, minutes: t.minutes }) : "all day";
  // Phones (and some desktop browsers) can hand it to another app, like Reminders.
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div className="flex flex-col gap-2 rounded-[16px] border-2 border-ink bg-white p-3" role="group" aria-label={`Add ${t.title} to a calendar`}>
      <span className="flex items-center gap-2 text-[14px] font-bold text-muted">
        <CalendarIcon size={16} className="flex-none" />
        {dayDate(t.day)}, {when}
      </span>
      <div className="flex flex-wrap gap-2">
        <a
          href={googleCalendarLink(t, details)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="rounded-full border-2 border-ink bg-sun px-4 py-1.5 text-[14px] font-bold hover:bg-coral hover:text-white"
        >
          Google Calendar
        </a>
        <button
          type="button"
          onClick={() => {
            downloadIcs(t, details);
            onClose();
          }}
          className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold hover:bg-butter"
        >
          Apple, Outlook &amp; others (.ics)
        </button>
        {canShare && (
          <button
            type="button"
            onClick={() => {
              // The phone's share sheet: Reminders on an iPhone, Google Tasks or Keep on Android.
              navigator.share({ title: t.title, text: `${t.title} (${dayDate(t.day!)}, ${when})` }).then(onClose, () => {});
            }}
            className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold hover:bg-butter"
          >
            Send to phone reminders
          </button>
        )}
        <button type="button" onClick={onClose} className="ml-auto rounded-full px-3 py-1.5 text-[14px] font-bold text-muted hover:text-ink">
          Close
        </button>
      </div>
      <p className="m-0 text-[13px] leading-snug text-muted">
        To keep all your to-dos in your calendar as they change,{" "}
        <button type="button" onClick={() => app.actions.openProfile()} className="font-bold text-ink underline underline-offset-2">
          turn on calendar sync
        </button>{" "}
        in your profile.
      </p>
    </div>
  );
}
