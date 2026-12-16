"use client";

import { useEffect, useRef, useState } from "react";
import { DAY_LETTERS, DAY_NAMES, EVERY_DAY, WEEKDAYS, WEEKENDS, repeatLabel, sortDays, weekdayIndex } from "@/lib/twodo/repeat";
import { CheckIcon, RepeatIcon } from "../icons";

const same = (a: number[] | null, b: number[] | null) => !!a && !!b && a.length === b.length && sortDays(a).every((d, i) => d === sortDays(b)[i]);

/**
 * The choices for how a to-do repeats: none, every day, weekdays, weekends, every <that weekday>,
 * or any days you tick below. `day` is the ISO date it's for, to offer "Every Friday".
 */
export function RepeatOptions({
  day,
  value,
  onChange,
  allowNone = true,
}: {
  day: string;
  value: number[] | null;
  /** `preset` is true for the named choices, false for ticking single days. */
  onChange: (days: number[] | null, preset: boolean) => void;
  allowNone?: boolean;
}) {
  const that = weekdayIndex(day);
  const presets: [string, number[] | null][] = [
    ...(allowNone ? ([["Doesn't repeat", null]] as [string, null][]) : []),
    ["Every day", EVERY_DAY],
    ["Weekdays", WEEKDAYS],
    ["Weekends", WEEKENDS],
    [`Every ${DAY_NAMES[that]}`, [that]],
  ];
  const picked = value ?? [];
  const toggle = (d: number) => {
    const next = picked.includes(d) ? picked.filter((x) => x !== d) : sortDays([...picked, d]);
    onChange(next.length ? next : allowNone ? null : picked, false);
  };

  return (
    <div className="flex flex-col gap-1">
      {presets.map(([label, days]) => {
        const on = days === null ? value === null : same(value, days);
        return (
          <button
            key={label}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            onClick={() => onChange(days, true)}
            className="flex items-center gap-3 rounded-[12px] px-3 py-2 text-left text-[15px] font-bold outline-none hover:bg-butter focus-visible:bg-butter"
          >
            <span className="grid size-5 flex-none place-items-center">{on && <CheckIcon size={16} strokeWidth={3} />}</span>
            {label}
          </button>
        );
      })}
      <div className="mt-1 border-t-2 border-line px-2 pt-2.5 pb-1">
        <span className="mb-2 block font-hand text-[18px] leading-none font-bold">or pick days</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Days it repeats on">
          {DAY_LETTERS.map((letter, d) => (
            <button
              key={d}
              type="button"
              aria-pressed={picked.includes(d)}
              aria-label={DAY_NAMES[d]}
              onClick={() => toggle(d)}
              className="grid size-9 flex-none place-items-center rounded-full border-2 border-line bg-white text-[13px] font-extrabold hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The repeat button beside the field that adds a to-do. It shows the repeat once one is set (by
 * picking, or spotted in what was typed), and opens the choices in a small popover.
 */
export function RepeatButton({ day, value, onChange, auto }: { day: string; value: number[] | null; onChange: (days: number[] | null) => void; auto: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const box = wrap.current;
    box?.querySelector<HTMLButtonElement>('[aria-checked="true"], [role="menuitemradio"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (box && !box.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = value ? repeatLabel(value) : null;
  return (
    <div ref={wrap} className="flex-none sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label ? `Repeats: ${label}${auto ? " (from what you typed)" : ""}. Change it` : "Make it repeat"}
        title={label ? `Repeats: ${label}` : "Make it repeat"}
        onClick={() => setOpen((o) => !o)}
        // Sits inside a text field (see AddField in parts.tsx): a small round toggle, butter when it repeats.
        className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-[13px] font-extrabold transition-colors ${
          label ? "bg-butter text-ink" : "text-muted hover:bg-[#f3f1ea] hover:text-ink"
        }`}
      >
        <RepeatIcon size={17} className="flex-none" />
        {label && <span className="max-w-[7rem] truncate max-sm:max-w-[4.5rem]">{label}</span>}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="How it repeats"
          className="animate-bounce-in absolute right-0 bottom-[calc(100%+8px)] z-40 origin-bottom-right max-sm:left-0 max-sm:max-h-[70dvh] max-sm:overflow-y-auto sm:w-[260px] rounded-[18px] border-2 border-ink bg-white p-1.5 text-ink shadow-[0_14px_30px_-12px_rgba(27,26,46,0.4)] sm:top-[calc(100%+8px)] sm:bottom-auto sm:origin-top-right"
        >
          <RepeatOptions
            day={day}
            value={value}
            onChange={(days, preset) => {
              onChange(days);
              // A named choice closes the popover; ticking single days keeps it open.
              if (preset) {
                setOpen(false);
                trigger.current?.focus();
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

/** The small "↻ Every day" tag on a repeating to-do. */
export function RepeatChip({ days }: { days: number[] }) {
  return (
    <span className="flex items-center gap-1 rounded-[10px] bg-butter px-2 py-0.5 text-[12px] font-extrabold" title={`Repeats: ${repeatLabel(days)}`}>
      <RepeatIcon size={13} className="flex-none" />
      {repeatLabel(days)}
    </span>
  );
}
