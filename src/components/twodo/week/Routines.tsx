"use client";

import { useState } from "react";
import type { Routine, Who } from "@/lib/twodo/data";
import { shortDate } from "@/lib/twodo/dates";
import { DAY_LETTERS, DAY_NAMES, EVERY_DAY, parseRepeat, repeatLabel, sortDays, weekdayIndex } from "@/lib/twodo/repeat";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CheckIcon, PlusIcon, RepeatIcon, TrashIcon } from "../icons";
import { MoreMenu } from "../MoreMenu";
import { RepeatButton } from "./Repeat";
import { JointButton } from "./parts";
import { Face } from "../Face";

/**
 * Every repeating to-do on the board in one place: yours and your partner's, each with its days to
 * tap on or off, whether today's is done, and a way to stop it. A field at the top starts a new one
 * (every day unless you pick, or say, otherwise).
 */
export function RoutinesManager({ app }: { app: TwoDo }) {
  const { routines, people } = app;
  const mine = routines.filter((r) => r.by === "me" && !r.joint);
  const joint = routines.filter((r) => r.joint);
  const theirs = routines.filter((r) => r.by === "pa" && !r.joint);

  return (
    <section aria-labelledby="routines-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-hand text-[20px] leading-none font-bold text-coral">things you do regularly</span>
          <h2 id="routines-h" className="m-0 text-[24px] font-bold">Repeating to-dos</h2>
        </div>
        {routines.length > 0 && <span className="text-[14px] font-bold text-muted">{routines.length} in all</span>}
      </div>

      <NewRoutine app={app} />

      {routines.length === 0 ? (
        <p className="m-0 rounded-[18px] border-2 border-dashed border-[#d3d1c7] px-5 py-6 text-center text-[15px] font-bold text-muted">
          Nothing repeats yet. Add something you do regularly, like “Read every day” or “Gym every Mon and Thu”.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {mine.length > 0 && <Group app={app} title="Yours" list={mine} />}
          {joint.length > 0 && <Group app={app} title={`Joint with ${people.pa.name}`} list={joint} />}
          {theirs.length > 0 && <Group app={app} title={`${people.pa.name}'s`} list={theirs} />}
        </div>
      )}
    </section>
  );
}

function Group({ app, title, list }: { app: TwoDo; title: string; list: Routine[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="m-0 text-[15px] font-bold text-muted">{title}</h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {list.map((r) => (
          <RoutineRow key={r.id} app={app} r={r} />
        ))}
      </ul>
    </div>
  );
}

/** One repeating to-do: what, how often, today's state, its days to toggle, and a menu to stop it. */
function RoutineRow({ app, r }: { app: TwoDo; r: Routine }) {
  const { actions, people } = app;
  const todays = app.today >= r.start && r.days.includes(weekdayIndex(app.today))
    ? app.s.tasks.find((t) => t.routineId === r.id && t.day === app.today)
    : undefined;
  const owner: Who = r.by;
  // Your partner's own: shown so you can see it, but only they can change it.
  const locked = owner === "pa" && !r.joint;

  const toggle = (d: number) => {
    const next = r.days.includes(d) ? r.days.filter((x) => x !== d) : sortDays([...r.days, d]);
    if (next.length === 0) return actions.say("Keep at least one day, or stop repeating it");
    actions.setRoutineDays(r.id, next);
  };

  return (
    <li className="flex flex-col gap-3 rounded-[18px] border-2 border-line bg-white p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-3.5">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-[12px] bg-butter" aria-hidden="true">
          <RepeatIcon size={20} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[16px] leading-snug font-bold [overflow-wrap:anywhere]">{r.title}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-bold text-muted">
            {repeatLabel(r.days)}
            <span aria-hidden="true">·</span>
            since {shortDate(r.start)}
            {todays && (
              <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-extrabold ${todays.done ? "bg-mint-soft text-[#0b6b58]" : "bg-[#f3f1ea] text-muted"}`}>
                {todays.done && <CheckIcon size={12} strokeWidth={3.4} />}
                {todays.done ? "done today" : "still to do today"}
              </span>
            )}
          </span>
        </div>
        {owner === "pa" && <Face person={people.pa} className="av pa !size-7 !text-[12px] sm:hidden" />}
        {!locked && (
          <span className="sm:hidden">
            <RoutineMenu app={app} r={r} />
          </span>
        )}
      </div>

      <div className="flex w-full items-center gap-1.5 sm:w-auto">
        {/* Spread across the row on phones; a tight row beside the title on wider screens. */}
        <div className="grid w-full grid-cols-7 justify-items-center gap-1 sm:flex sm:w-auto" role="group" aria-label={`Days ${r.title} repeats on`}>
          {DAY_LETTERS.map((letter, d) => (
            <button
              key={d}
              type="button"
              aria-pressed={r.days.includes(d)}
              aria-label={`${DAY_NAMES[d]}${r.days.includes(d) ? ", on" : ", off"}`}
              title={DAY_NAMES[d]}
              onClick={() => toggle(d)}
              disabled={locked}
              className="grid size-8 disabled:cursor-not-allowed disabled:opacity-70 place-items-center rounded-full border-2 border-line bg-white text-[12px] font-extrabold text-muted hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
      {owner === "pa" && <Face person={people.pa} className="av pa !size-7 !text-[12px] max-sm:hidden" />}
      {!locked && (
        <span className="max-sm:hidden">
          <RoutineMenu app={app} r={r} />
        </span>
      )}
    </li>
  );
}

function RoutineMenu({ app, r }: { app: TwoDo; r: Routine }) {
  const { actions } = app;
  return (
    <MoreMenu
      label={`More for ${r.title}`}
      menuLabel={`Actions for ${r.title}`}
      items={[
        ...(r.days.length < 7 ? [{ label: "Repeat every day", icon: <RepeatIcon size={18} />, run: () => actions.setRoutineDays(r.id, EVERY_DAY) }] : []),
        { label: "Stop repeating", icon: <TrashIcon size={18} />, run: () => actions.stopRoutine(r.id), danger: true },
      ]}
    />
  );
}

/**
 * Starts a repeating to-do from today. It repeats every day unless another repeat is picked, or
 * written into the text ("Gym every Mon and Thu").
 */
function NewRoutine({ app }: { app: TwoDo }) {
  const [v, setV] = useState("");
  const [picked, setPicked] = useState<number[] | null | undefined>(undefined);
  const [joint, setJoint] = useState(false);
  const spotted = picked === undefined ? parseRepeat(v) : null;
  const days = picked === undefined ? (spotted?.days ?? EVERY_DAY) : (picked ?? EVERY_DAY);

  const add = () => {
    if (app.actions.addRoutine(spotted ? spotted.title : v, days, app.today, joint)) {
      setV("");
      setPicked(undefined);
    }
  };

  // On phones the field gets its own row, so the repeat button's label doesn't squeeze it.
  return (
    <div className="flex flex-wrap gap-2">
      <label htmlFor="routine-new" className="sr-only">Something to repeat</label>
      <input
        id="routine-new"
        className="field min-h-12 min-w-0 flex-1 max-sm:basis-full"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
        placeholder="Something to repeat, like “Read”"
      />
      <span className="flex gap-2 max-sm:ml-auto">
        <JointButton app={app} on={joint} onChange={setJoint} />
        <RepeatButton day={app.today} value={days} onChange={(d) => setPicked(d ?? EVERY_DAY)} auto={!!spotted} />
      </span>
      <button type="button" className="btn min-h-12 w-12 flex-none bg-coral p-0 text-white" onClick={add} aria-label={`Add, repeating ${repeatLabel(days).toLowerCase()}`}>
        <PlusIcon size={22} />
      </button>
    </div>
  );
}
