"use client";

import { useEffect, useRef, useState } from "react";
import { isFor, type Task, type Who } from "@/lib/twodo/data";
import { addDays, dayDate, iso, mondayOf, monthKey } from "@/lib/twodo/dates";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { ArchiveIcon, CheckIcon, ChevronIcon } from "../icons";
import { SkyLabel, SkyPage, useSky } from "../sky/Sky";
import { Face } from "../Face";

type WhoFilter = "all" | Who;
type WhenFilter = "all" | "today" | "week" | "lastWeek" | "month";

const WHEN: [WhenFilter, string][] = [
  ["all", "All time"],
  ["today", "Today"],
  ["week", "This week"],
  ["lastWeek", "Last week"],
  ["month", "This month"],
];

/** The day a to-do was ticked: from the moment it was done, or its planned day for older ones. */
// A logged unplanned to-do counts on the day it was done, which may be before it was logged.
const doneDay = (t: Task) => (t.unplanned && t.day ? t.day : t.seq ? iso(new Date(t.seq)) : t.day);

/** Whether a day (ISO, or unknown) falls in the chosen stretch of time. */
function inWhen(day: string | null, when: WhenFilter, today: string) {
  if (when === "all") return true;
  if (!day) return false;
  const monday = mondayOf(today);
  if (when === "today") return day === today;
  if (when === "week") return day >= monday && day <= addDays(monday, 6);
  if (when === "lastWeek") return day >= addDays(monday, -7) && day < monday;
  return monthKey(day) === monthKey(today);
}

/**
 * Everything the two of you have finished, newest first and grouped by day, with filters for who did
 * it and when, and a way to bring one back.
 */
export function ArchiveView({ app }: { app: TwoDo }) {
  const { archive, people, actions } = app;
  const sky = useSky();
  const [who, setWho] = useState<WhoFilter>("all");
  const [when, setWhen] = useState<WhenFilter>("all");

  const shown = archive.filter((t) => (who === "all" || isFor(t, who)) && inWhen(doneDay(t), when, app.today));
  const filtered = who !== "all" || when !== "all";
  const clear = () => {
    setWho("all");
    setWhen("all");
  };

  // Group by the day each was done, keeping the newest-first order.
  const groups: { day: string | null; items: Task[] }[] = [];
  for (const t of shown) {
    const day = doneDay(t);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(t);
    else groups.push({ day, items: [t] });
  }
  const heading = (day: string | null) =>
    !day ? "Earlier" : day === app.today ? "Today" : day === addDays(app.today, -1) ? "Yesterday" : dayDate(day);

  const whoOptions: [WhoFilter, string][] = [
    ["all", "Everyone"],
    ["me", "You"],
    ["pa", people.pa.name],
  ];

  return (
    <SkyPage
      sky={sky}
      labelledBy="arch-h"
      sheetClassName="flex flex-col gap-5"
      band={
        <div className="flex items-center gap-4">
          <div className="grid size-[60px] flex-none -rotate-[5deg] place-items-center rounded-[18px] border-3 border-ink bg-mint text-ink">
            <ArchiveIcon className="text-ink" />
          </div>
          <div>
            <SkyLabel>nice work, you two</SkyLabel>
            <h1 id="arch-h" className="m-0 text-[32px] leading-tight font-bold sm:text-[44px]">The done pile</h1>
            <p className="mt-0.5 mb-0 font-bold text-(--sky-muted)">{archive.length} to-dos finished between you two</p>
          </div>
        </div>
      }
    >
      {archive.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <FilterDropdown label="Who" options={whoOptions} value={who} fallback="all" onChange={setWho} />
          <FilterDropdown label="When" options={WHEN} value={when} fallback="all" onChange={setWhen} />
          <div className="ml-auto flex items-center gap-3 text-[14px] font-bold text-muted" aria-live="polite">
            <span>{filtered ? `Showing ${shown.length} of ${archive.length}` : `${archive.length} in all`}</span>
            {filtered && (
              <button type="button" onClick={clear} className="font-bold text-coral hover:underline">
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.day ?? "earlier"} className="flex flex-col gap-2" aria-label={heading(g.day)}>
          <h2 className="m-0 font-hand text-[21px] leading-none font-bold text-coral">{heading(g.day)}</h2>
          {g.items.map((t) => {
            const person = people[t.by];
            return (
              <div key={t.id} className="flex items-center gap-2.5 rounded-[16px] border-2 border-line bg-white py-2.5 pr-2.5 pl-3 sm:gap-3.5 sm:pl-3.5">
                <span className="grid size-9 flex-none place-items-center rounded-full border-[2.5px] border-ink bg-mint">
                  <CheckIcon size={18} strokeWidth={3.6} className="text-ink" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-bold [overflow-wrap:anywhere]">{t.title}</span>
                  <span className="text-sm font-bold text-muted">
                    Done {t.doneOn} by {person.name}
                    {t.unplanned && <span className="ml-1.5 rounded-full bg-blush px-2 py-px text-[12px] font-extrabold text-ink">unplanned</span>}
                  </span>
                </span>
                <Face person={person} className={`av !size-7 !text-[12px] max-sm:hidden ${t.by === "pa" ? "pa" : ""}`} />
                <button className="btn min-h-10 flex-none px-3.5 text-[15px] sm:px-4" onClick={() => actions.setDay(t.id, null)}>
                  Restore
                </button>
              </div>
            );
          })}
        </section>
      ))}

      {archive.length === 0 && (
        <p className="m-0 rounded-[16px] border-[2.5px] border-dashed border-ink p-6 text-center font-bold">
          Nothing here yet. Tick something off and it lands here.
        </p>
      )}
      {archive.length > 0 && shown.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[16px] border-2 border-dashed border-[#d3d1c7] p-6 text-center">
          <p className="m-0 font-bold">
            Nothing finished{when === "all" ? "" : ` ${WHEN.find(([id]) => id === when)![1].toLowerCase()}`}
            {who === "all" ? "" : ` by ${who === "me" ? "you" : people.pa.name}`}.
          </p>
          <button type="button" onClick={clear} className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold hover:bg-butter">
            Clear filters
          </button>
        </div>
      )}
    </SkyPage>
  );
}

/**
 * A filter as a dropdown: the button says what's picked ("Who: Everyone") and turns butter when it's
 * narrowing the list; its menu lists the choices with a tick by the current one. While open, the
 * arrow keys move, Enter picks, and Escape or a tap elsewhere closes it.
 */
function FilterDropdown<T extends string>({
  label,
  options,
  value,
  fallback,
  onChange,
}: {
  label: string;
  options: [T, string][];
  value: T;
  /** The choice that means "not filtering". */
  fallback: T;
  onChange: (v: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find(([id]) => id === value)?.[1] ?? "";
  const active = value !== fallback;

  useEffect(() => {
    if (!open) return;
    const box = wrap.current;
    const items = () => Array.from(box?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    (items().find((el) => el.getAttribute("aria-checked") === "true") ?? items()[0])?.focus();
    const onDown = (e: PointerEvent) => {
      if (box && !box.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const els = items();
        const i = els.indexOf(document.activeElement as HTMLButtonElement);
        els[(i + (e.key === "ArrowDown" ? 1 : els.length - 1)) % els.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1.5 rounded-full border-2 py-1.5 pr-2.5 pl-3.5 text-[14px] font-bold whitespace-nowrap ${
          active ? "border-ink bg-butter" : "border-line bg-white hover:border-ink"
        }`}
      >
        <span className="font-normal text-muted">{label}:</span>
        {current}
        <ChevronIcon size={16} className={`flex-none transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`Filter by ${label.toLowerCase()}`}
          className="animate-bounce-in absolute top-[calc(100%+8px)] left-0 z-30 flex min-w-[200px] origin-top-left flex-col rounded-[18px] border-2 border-ink bg-white p-1.5 shadow-[0_14px_30px_-12px_rgba(27,26,46,0.4)]"
        >
          {options.map(([id, name]) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={id === value}
              onClick={() => {
                onChange(id);
                setOpen(false);
                trigger.current?.focus();
              }}
              className="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[15px] font-bold outline-none hover:bg-butter focus-visible:bg-butter"
            >
              <span className="grid size-5 flex-none place-items-center">{id === value && <CheckIcon size={16} strokeWidth={3} />}</span>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
