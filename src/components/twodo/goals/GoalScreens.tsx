"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { GOAL_PATH } from "@/lib/twodo/routes";
import { GOALS_PER_MONTH, type Owner, type Task, type Who } from "@/lib/twodo/data";
import {
  dayDate,
  daysInMonth,
  fromIso,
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
import { CheckIcon, ChevronIcon, TrashIcon, UndoIcon } from "../icons";
import { MoreMenu } from "../MoreMenu";
import { WhoFilter, type WhoShown } from "../WhoFilter";
import { Stamp } from "../Stamp";
import { SkyLabel, SkyPage, useSky } from "../sky/Sky";
import { WORDS, type Skin } from "./skin";
import { Face } from "../Face";
import { TitleEdit } from "../TitleEdit";
import { timeLabel } from "@/lib/twodo/time";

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
  const sky = useSky();
  return (
    <SkyPage sky={sky} label="Goal planner" band={<GoalsBar app={app} k={k} />} sheetClassName={`flex flex-col ${k.gap}`}>
      {s.goalTab === "year" && <YearView app={app} k={k} />}
      {s.goalTab === "month" && <MonthPlanner app={app} k={k} />}
      {s.goalTab === "wins" && <WinLog app={app} k={k} />}
      {s.goalTab === "reflect" && <Reflections app={app} k={k} />}
    </SkyPage>
  );
}

/**
 * The header of every goal page, on the sky band: the period on the left (tap it to jump to any
 * month), the goal pages on the right. The pages are small chips so they don't compete with the
 * main nav.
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
    <div className="flex flex-col gap-3">
      <SkyLabel>{tab === "wins" ? "look what you did" : tab === "reflect" ? "looking back" : byYear ? "the year ahead" : "this month's plan"}</SkyLabel>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        {tab === "wins" ? (
          <h2 className={`m-0 ${BAND_TITLE}`}>{w(k).winLog}</h2>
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
    </div>
  );
}

/** The size of a page's title on the sky band, the same as "This week" and "The done pile". */
const BAND_TITLE = "font-display text-[30px] leading-tight font-bold sm:text-[44px]";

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
          className={`flex items-center gap-1.5 rounded-xl px-1 text-left ${BAND_TITLE}`}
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
        <div role="dialog" aria-label="Jump to a month" className={`absolute top-full left-0 z-50 mt-2 flex w-[min(330px,calc(100vw-56px))] flex-col gap-3 ${k.popup}`}>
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
        <Face person={people.me} className={`${k.av} ${size}`} />
        <Face person={people.pa} className={`${k.av} ${k.avPa} -ml-2.5 ${size}`} />
      </span>
    );
  return (
    <Face person={people[by]} className={`${k.av} ${by === "pa" ? k.avPa : ""} ${size}`} title={people[by].name} />
  );
}

/**
 * Who something belongs to: you, your partner or both. Until your partner has joined the board there
 * is no one to give it to, so their option waits (the server would turn it down) and says why.
 */
function OwnerPicker({
  app,
  k,
  value,
  onChange,
  label,
  compact,
}: P & { value: Owner; onChange: (o: Owner) => void; label: string; /** Just the faces, for a tight row. */ compact?: boolean }) {
  const pa = app.people.pa.name;
  const waiting = app.s.holders < 2;
  const short: Record<Owner, string> = { me: "You", pa, both: "Both" };
  const items = ([
    ["me", "You"],
    ["pa", waiting ? `${pa} (not joined yet)` : pa],
    ["both", "Both of you"],
  ] as [Owner, string][]).map(([id, name]) => ({
    label: name,
    icon: <OwnerAvatar app={app} k={k} by={id} small />,
    checked: value === id,
    muted: id === "pa" && waiting,
    run: () => (id === "pa" && waiting ? app.actions.say(`${pa} hasn't joined yet. Share your board key first.`) : onChange(id)),
  }));

  if (compact)
    return (
      <MoreMenu
        label={`${label} ${short[value]}. Change it`}
        menuLabel={label}
        items={items}
        triggerClassName="flex min-h-10 flex-none items-center rounded-full p-1 hover:bg-line/60 aria-expanded:bg-line/60"
      >
        <OwnerAvatar app={app} k={k} by={value} small />
      </MoreMenu>
    );

  // One chip showing whose it is (faces and name); tapping it opens the three choices.
  return (
    <MoreMenu
      label={`${label} ${short[value]}. Change it`}
      menuLabel={label}
      items={items}
      triggerClassName="flex h-10 max-w-[180px] items-center gap-1.5 rounded-full border-2 border-line bg-white py-1 pr-2.5 pl-1 text-[14px] font-bold text-ink hover:border-ink aria-expanded:border-ink"
    >
      <OwnerAvatar app={app} k={k} by={value} small />
      <span className="min-w-0 truncate">{short[value]}</span>
      <ChevronIcon size={14} strokeWidth={3} className="flex-none rotate-90 text-muted" />
    </MoreMenu>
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

function Bar({ k, pct, done, thin, fill }: { k: Skin; pct: number; done?: boolean; thin?: boolean; fill?: string }) {
  return (
    <div className={`overflow-hidden ${thin ? k.trackThin : k.track}`}>
      <div className={`h-full transition-[width] duration-500 ${done ? k.fillDone : (fill ?? k.fill)}`} style={{ width: `${pct}%` }} />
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

/** Matches the cap the server puts on the word for the year. */
const WORD_MAX = 80;

/**
 * The word for the year, set like a title on a butter card. It's written once and kept: Edit opens
 * it with Save and Cancel (Enter saves, Escape cancels), so a stray tap can't change it.
 */
function WordCard({ app, k, year, word }: P & { year: number; word: string }) {
  const { actions } = app;
  const [editing, setEditing] = useState(!word);
  const [draft, setDraft] = useState(word);
  const field = useRef<HTMLInputElement>(null);
  const editBtn = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (!opened.current) return;
    (editing ? field.current : editBtn.current)?.focus();
  }, [editing]);

  const open = () => {
    opened.current = true;
    setDraft(word);
    setEditing(true);
  };
  const close = () => {
    opened.current = true;
    setEditing(false);
  };
  const typing = editing || !word;
  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    if (!next) return actions.say("Write a word first");
    if (next !== word) actions.setWord(year, next);
    close();
  };

  return (
    // A wide banner across the top of the year: the word on the left, what it's for beside it, and
    // Edit in the corner. The two stack until the card is wide enough (lg) to give the word, or the
    // field it's typed in, real room beside the text; narrower, the word broke mid-letter.
    <section
      className={`relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-[26px] bg-butter p-5 sm:p-6 lg:flex-row lg:items-center lg:gap-10 ${typing ? "" : "lg:pr-36"}`}
      aria-labelledby={`${k.id}-word-h`}
    >
      {/* A soft sun in the corner, for a little warmth. */}
      <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 size-36 rounded-full bg-sun/35" />
      <span aria-hidden="true" className="pointer-events-none absolute -top-2 -right-2 size-20 rounded-full bg-sun/45" />

      {!editing && word && (
        <button
          ref={editBtn}
          type="button"
          className={`${k.pill} absolute top-4 right-4 z-10 flex items-center gap-1.5 sm:top-5 sm:right-5`}
          onClick={open}
          aria-label={`Edit the word for ${year}`}
        >
          {k.icons.edit(16)} Edit
        </button>
      )}

      {/* Side by side, the word (or its field) takes the room and the text beside it keeps to 420px. */}
      <div className="relative flex min-w-0 flex-col gap-1 lg:flex-1">
        <h2 id={`${k.id}-word-h`} className={`m-0 ${k.label} !text-coral`}>word for {year}</h2>
        {!editing && word ? (
          // While stacked, Edit sits in the corner above, so the word starts just below it.
          <div className="max-lg:pt-2.5">
            <p className="m-0 font-display text-[40px] leading-[1.05] font-bold tracking-tight break-words sm:text-[48px]">{word}</p>
            {/* Tall enough for the wave's dips and the line's thickness (y 1.75–14.25), so nothing is clipped. */}
            <svg viewBox="0 0 160 16" preserveAspectRatio="none" aria-hidden="true" className="mt-1 h-4 w-[min(100%,220px)] overflow-visible">
              <path d="M2 8c14-6 26-6 40 0s26 6 40 0 26-6 40 0 26 6 36 0" fill="none" stroke="var(--color-coral)" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>
        ) : (
          <div className="mt-1 flex flex-col gap-2">
            <label htmlFor={`${k.id}-word`} className="sr-only">Word for {year}</label>
            <input
              ref={field}
              id={`${k.id}-word`}
              className={k.wordField}
              placeholder="One word or phrase"
              maxLength={WORD_MAX}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  // Stop the key here, or it lands on the Edit button that gets focus and reopens this.
                  e.preventDefault();
                  save();
                }
                if (e.key === "Escape" && word) close();
              }}
            />
            <div className="flex justify-end gap-2">
              {word && (
                <button type="button" className={k.pill} onClick={close}>
                  Cancel
                </button>
              )}
              <button type="button" className={k.pillOn} onClick={save}>
                Save word
              </button>
            </div>
          </div>
        )}
      </div>

      <p
        className={`relative m-0 max-w-[420px] text-[15px] ${k.muted} lg:flex-none lg:basis-[min(420px,40%)] lg:border-l-2 lg:border-sun/60 lg:pl-6`}
      >
        The idea you want to steer {year} by. It shows at the top of every month.
      </p>
    </section>
  );
}

type BucketItem = ReturnType<TwoDo["goal"]["yearPlan"]>["bucket"][number];

/**
 * One thing on the bucket list: a small tick, the text, whose it is (tap the faces to change it),
 * and a "⋯" menu to edit or delete it. Editing turns the text into a field in place.
 */
function BucketRow({ app, k, year, item: b }: P & { year: number; item: BucketItem }) {
  const { actions } = app;
  const [editing, setEditing] = useState(false);
  return (
    <li className={`group relative flex min-h-12 items-center gap-3 border-b border-line py-1.5 ${app.s.justDone === b.id ? "stamp-thud" : ""}`}>
      <Stamp key={app.s.burst} on={app.s.justDone === b.id} />
      <button
        type="button"
        className="check size-8 flex-none"
        aria-pressed={b.done}
        aria-label={`Mark ${b.text} as ${b.done ? "not done" : "done"}`}
        onClick={() => actions.toggleBucket(year, b.id)}
      >
        <CheckIcon size={16} className="text-ink" />
      </button>
      {editing ? (
        <span className="min-w-0 flex-1">
          <TitleEdit value={b.text} label="Bucket-list item" onSave={(text) => actions.updateBucket(b.id, { text })} onClose={() => setEditing(false)} className="text-[15px]" />
        </span>
      ) : (
        <span className={`min-w-0 flex-1 leading-snug break-words [overflow-wrap:anywhere] ${k.strong} ${b.done ? k.doneText : ""}`}>{b.text}</span>
      )}
      <OwnerPicker app={app} k={k} value={b.by} onChange={(by) => actions.updateBucket(b.id, { by })} label={`Whose is ${b.text}?`} compact />
      <MoreMenu
        label={`More for ${b.text}`}
        menuLabel={`Actions for ${b.text}`}
        triggerClassName={`${k.icon} size-8 flex-none text-[18px] font-bold sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 aria-expanded:opacity-100`}
        items={[
          { label: "Edit", icon: k.icons.edit(18), run: () => setEditing(true) },
          { label: "Delete", icon: <TrashIcon size={18} />, run: () => actions.removeBucket(year, b.id), danger: true },
        ]}
      />
    </li>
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
      <WordCard key={year} app={app} k={k} year={year} word={plan.word} />

      <section className={`${k.panel} flex min-w-0 flex-col gap-4`} aria-labelledby={`${k.id}-bucket-h`}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div>
            <span className={k.label}>things to do in {year}</span>
            <h2 id={`${k.id}-bucket-h`} className={`m-0 ${k.h2}`}>Bucket list</h2>
          </div>
          {plan.bucket.length > 0 && (
            <div className="flex min-w-[160px] flex-1 items-center gap-2.5 sm:max-w-[240px]">
              <span className="flex-1">
                <Bar k={k} pct={Math.round((ticked / plan.bucket.length) * 100)} done={ticked === plan.bucket.length} thin fill="bg-mint" />
              </span>
              <span className={`text-sm whitespace-nowrap ${k.strong}`}>
                {ticked} of {plan.bucket.length} done
              </span>
            </div>
          )}
        </div>
        {plan.bucket.length === 0 ? (
          <p className={`m-0 px-4 py-5 text-center text-[15px] ${k.empty}`}>Dream up a few things you want to do this year, together or on your own.</p>
        ) : (
          // A light checklist rather than a box per item, so a long list stays short: thin lines
          // between rows, and two or three columns on wider screens.
          <ul className="m-0 grid list-none gap-x-8 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {plan.bucket.map((b) => (
              <BucketRow key={b.id} app={app} k={k} year={year} item={b} />
            ))}
          </ul>
        )}
        <AddLine k={k} id={`${k.id}-bucket`} label="Add to the bucket list" placeholder="Something to do this year" onAdd={(t) => actions.addBucket(year, t, bucketBy)}>
          <OwnerPicker app={app} k={k} value={bucketBy} onChange={setBucketBy} label="Whose is it?" />
        </AddLine>
      </section>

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
  const [show, setShow] = useState<WhoShown>("all");
  // A shared goal ("both") is yours and your partner's, so it shows under either of you.
  const mine = (w: Who) => goals.filter((g) => g.by === w || g.by === "both");
  const shown = show === "all" ? goals : mine(show);
  const filters = app.s.holders >= 2 || goals.some((g) => g.by !== "me");

  return (
    <div className={`flex flex-col ${k.gap}`}>
      <div className={`flex flex-col min-[961px]:flex-row min-[961px]:items-start ${k.gap}`}>
        <div className={`flex min-w-0 flex-col min-[961px]:flex-[999_1_560px] ${k.gap}`}>
          {filters && goals.length > 0 && (
            <WhoFilter
              value={show}
              onChange={setShow}
              counts={{ all: goals.length, me: mine("me").length, pa: mine("pa").length }}
              partner={app.people.pa.name}
              label="Show goals for"
            />
          )}
          {/* Moving up and down is by place in the whole month, even while filtered. */}
          {shown.map((g) => (
            <GoalCard key={g.id} app={app} k={k} g={g} first={g.id === goals[0]?.id} last={g.id === goals[goals.length - 1]?.id} />
          ))}
          {goals.length > 0 && shown.length === 0 && (
            <p className={`m-0 p-4 text-center ${k.empty}`}>
              {show === "me" ? "None of this month’s goals are yours yet." : `None of this month’s goals are ${app.people.pa.name}’s yet.`}
            </p>
          )}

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
            <p className={`m-0 p-4 text-center ${k.empty}`}>{GOALS_PER_MONTH} is a full month. Finish or delete one to add another.</p>
          )}
        </div>

        <aside className={`flex min-w-0 flex-col min-[961px]:flex-[1_1_320px] ${k.gap}`}>
          {show !== "pa" && <HabitCard app={app} k={k} by="me" />}
          {show !== "me" && <HabitCard app={app} k={k} by="pa" />}
        </aside>
      </div>
    </div>
  );
}

/** Matches the cap the server puts on a goal's title. */
const GOAL_TITLE_MAX = 300;

/**
 * Editing a goal's title: a box that grows with the text (and re-measures when the card resizes, so
 * nothing is ever cut off), with Save and Cancel. Enter saves, Escape cancels.
 */
function GoalTitleEditor({
  k,
  id,
  title,
  onSave,
  onCancel,
  onEmpty,
}: {
  k: Skin;
  id: string;
  title: string;
  onSave: (title: string) => void;
  onCancel: () => void;
  onEmpty: () => void;
}) {
  const [draft, setDraft] = useState(title);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight leaves out the border, which border-box sizing counts in the height.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  };
  useLayoutEffect(fit, [draft]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    if (!next) return onEmpty();
    onSave(next);
  };
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <label className="sr-only" htmlFor={id}>Goal title</label>
      <textarea
        ref={ref}
        id={id}
        rows={1}
        maxLength={GOAL_TITLE_MAX}
        className={`min-h-11 resize-none overflow-hidden py-2 leading-snug font-bold ${k.textarea}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
          if (e.key === "Escape") onCancel();
        }}
      />
      <div className="flex justify-end gap-2">
        <button type="button" className={k.pill} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={k.pillOn} onClick={save}>
          Save title
        </button>
      </div>
    </div>
  );
}

/**
 * Each goal's own color, by its place in the month (01 to 08), so the cards are easy to tell apart.
 * A finished goal turns mint whatever its place.
 */
const GOAL_TONES = [
  { head: "bg-blush", edge: "border-[#ffc9b8]", badge: "bg-coral text-white", fill: "bg-coral" },
  { head: "bg-butter", edge: "border-[#ffdf8f]", badge: "bg-sun text-ink", fill: "bg-[#f5a300]" },
  { head: "bg-mint-soft", edge: "border-[#a6e8d8]", badge: "bg-mint text-ink", fill: "bg-mint" },
  { head: "bg-[#e9edff]", edge: "border-[#c2cbff]", badge: "bg-blue text-white", fill: "bg-blue" },
  { head: "bg-[#ffe6f2]", edge: "border-[#ffb8dc]", badge: "bg-pink text-ink", fill: "bg-pink" },
  { head: "bg-[#f1e9ff]", edge: "border-[#d4c2ff]", badge: "bg-[#8b5cf6] text-white", fill: "bg-[#8b5cf6]" },
  { head: "bg-[#ffecd9]", edge: "border-[#ffc999]", badge: "bg-[#ff9a3d] text-ink", fill: "bg-[#ff9a3d]" },
  { head: "bg-[#e0f4ff]", edge: "border-[#a8dcff]", badge: "bg-[#38a8e8] text-white", fill: "bg-[#38a8e8]" },
];
const DONE_TONE = { head: "bg-mint-soft", edge: "border-mint", badge: "bg-mint text-ink", fill: "bg-mint" };

function GoalCard({ app, k, g, first, last }: P & { g: GoalInfo; first: boolean; last: boolean }) {
  const { actions } = app;
  const ids = `${k.id}-g${g.id}`;
  const [editing, setEditing] = useState(false);
  const tone = g.finished ? DONE_TONE : GOAL_TONES[(g.priority - 1) % GOAL_TONES.length];
  return (
    // Not clipped, so the "⋯" menu can open past the card's edge.
    <section
      className={`flex flex-col rounded-[26px] border-2 bg-white shadow-[0_14px_32px_-22px_rgba(27,26,46,0.45)] ${tone.edge}`}
      aria-label={g.title}
    >
      {/* ---- the header: number, title, owner and progress, on the goal's own tint ---- */}
      <div className={`flex flex-col gap-3.5 rounded-t-[24px] px-4 pt-4 pb-4 sm:px-[22px] sm:pt-5 ${tone.head}`}>
        <div className="flex items-start gap-3">
          <span className={`grid size-11 flex-none -rotate-3 place-items-center rounded-[14px] border-[2.5px] border-ink font-display text-lg font-bold ${tone.badge}`}>
            {g.finished ? k.icons.trophy(22) : String(g.priority).padStart(2, "0")}
          </span>
          {editing ? (
            <GoalTitleEditor
              k={k}
              id={ids}
              title={g.title}
              onSave={(title) => {
                if (title !== g.title) actions.updateGoal(g.id, { title });
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
              onEmpty={() => actions.say("A goal needs a title")}
            />
          ) : (
            <>
              <h3 className={`m-0 min-w-0 flex-1 self-center leading-snug break-words ${k.h3}`}>{g.title}</h3>
              <MoreMenu
                label={`More for ${g.title}`}
                menuLabel={`Actions for ${g.title}`}
                items={[
                  { label: "Edit title", icon: k.icons.edit(18), run: () => setEditing(true) },
                  ...(first ? [] : [{ label: "Move up", icon: k.icons.up(18), run: () => actions.moveGoal(g.id, -1) }]),
                  ...(last ? [] : [{ label: "Move down", icon: k.icons.down(18), run: () => actions.moveGoal(g.id, 1) }]),
                  { label: "Delete goal", icon: <TrashIcon size={18} />, run: () => actions.removeGoal(g.id), danger: true },
                ]}
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <OwnerPicker app={app} k={k} value={g.by} onChange={(by) => actions.updateGoal(g.id, { by })} label={`Owner of ${g.title}`} />
          <span className="min-w-0 flex-1">
            <Bar k={k} pct={g.pct} done={g.finished} fill={tone.fill} />
          </span>
          <span className={`text-sm ${k.strong}`}>
            {g.done}/{g.steps.length} steps
          </span>
        </div>
      </div>

      {/* ---- the body: dates, reward and the steps ---- */}
      <div className="flex flex-col gap-3.5 px-4 pt-4 pb-4 sm:px-[22px] sm:pb-[22px]">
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
          <Meta k={k} label="Deadline" id={`${ids}-e`}>
            <input id={`${ids}-e`} type="date" className={`${k.fieldSm} px-2.5 text-[15px]`} value={g.end ?? ""} onChange={(e) => actions.updateGoal(g.id, { end: e.target.value })} />
          </Meta>
          <Meta k={k} label="Reward" id={`${ids}-r`} wide>
            <RewardField k={k} id={`${ids}-r`} value={g.reward ?? ""} onChange={(reward) => actions.updateGoal(g.id, { reward })} />
          </Meta>
        </div>
        {!g.finished && <Countdown k={k} start={g.start} end={g.end} today={app.today} />}

        <div className="flex flex-col gap-2">
          <h3 className={`m-0 ${k.label}`}>{w(k).steps}</h3>
          {g.steps.map((t) => (
            <StepRow key={t.id} app={app} k={k} t={t} month={g.month} />
          ))}
          {g.steps.length === 0 && <p className={`m-0 px-3.5 py-3 text-[15px] ${k.empty}`}>Break this into small steps you can put on a week.</p>}
          <AddLine k={k} id={`${ids}-step`} label={`Add a step to ${g.title}`} placeholder={w(k).stepPlaceholder} onAdd={(text) => actions.addStep(g.id, text)} small />
        </div>
      </div>
    </section>
  );
}

/** The goal's reward: a textarea that starts one line tall and grows with what's written, so long rewards aren't cut off. */
function RewardField({ k, id, value, onChange }: { k: Skin; id: string; value: string; onChange: (reward: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight leaves out the border, which border-box sizing counts in the height.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Re-fit when the column narrows or widens and the text rewraps.
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      className={`${k.fieldSm} block resize-none overflow-hidden py-[9px] text-[15px] leading-snug`}
      placeholder="A treat when it's done"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** Whole days from `a` to `b` (ISO dates). */
const daysBetween = (a: string, b: string) => Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 86_400_000);

/**
 * How the goal stands against its dates, so it stays time-bound: "Starts in 3 days", "12 days left",
 * "Due today", "2 days past the deadline", or a nudge to set a deadline.
 */
function Countdown({ k, start, end, today }: { k: Skin; start?: string; end?: string; today: string }) {
  const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
  let text: string;
  let tone = "bg-[#f3f1ea] text-muted";
  if (!end) {
    text = "Add a deadline to make this goal time-bound";
  } else {
    const left = daysBetween(today, end);
    if (start && start > today) text = `Starts in ${plural(daysBetween(today, start))} · ${plural(daysBetween(start, end) + 1)} to do it`;
    else if (left > 0) text = `${plural(left)} left`;
    else if (left === 0) text = "Due today";
    else text = `${plural(-left)} past the deadline`;
    if (left <= 0) tone = "bg-blush text-[#c2410c]";
    else if (left <= 7) tone = "bg-butter text-[#8a5a00]";
    else tone = "bg-mint-soft text-[#0b6b58]";
  }
  return <p className={`m-0 self-start rounded-full px-3 py-1 text-[13px] ${k.strong} ${tone}`}>{text}</p>;
}

function Meta({ k, label, id, wide, children }: { k: Skin; label: string; id: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${wide ? "max-sm:col-span-2" : ""}`}>
      <label htmlFor={id} className={k.label}>{label}</label>
      {children}
    </div>
  );
}

/**
 * One action step: tick, title and a "⋯" menu on one line, and under the title where it's planned
 * (a chip that opens that day or week) or, while it's still loose, a small picker to put it on a week.
 * Laid out like the bucket list's rows, so nothing wraps onto a line of its own on phones.
 */
function StepRow({ app, k, t, month }: P & { t: Task; month: string }) {
  const { actions } = app;
  // A step of your partner's own goal: you can follow it, not change it.
  const locked = !app.canChange(t);
  const planned = t.day ? `${dayDate(t.day)}${t.time ? ` · ${timeLabel(t.time)}` : ""}` : t.week ? `Week of ${weekLabel(t.week)}` : null;
  const openPlan = () => (t.day ? actions.openWeek(mondayOf(t.day), t.day) : t.week && actions.openWeek(t.week));

  return (
    <div
      className={`relative flex items-start gap-3 rounded-[16px] border-2 py-2 pr-1.5 pl-2 transition-colors ${
        t.done ? "border-transparent bg-mint-soft" : "border-line bg-[#fbfaf6] hover:border-[#d3d1c7]"
      } ${app.s.justDone === t.id ? "stamp-thud" : ""}`}
    >
      <Stamp key={app.s.burst} on={app.s.justDone === t.id} />
      {k.check({ pressed: t.done, label: `Mark ${t.title} as ${t.done ? "not done" : "done"}`, onClick: () => actions.toggle(t.id) })}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 py-1.5">
        <span className={`leading-snug break-words [overflow-wrap:anywhere] ${k.strong} ${t.done ? k.doneText : ""}`}>{t.title}</span>
        {planned ? (
          <button
            type="button"
            onClick={openPlan}
            title={`Open ${planned}`}
            className="flex items-center gap-1 rounded-full bg-butter py-0.5 pr-1.5 pl-2.5 text-[13px] font-extrabold text-ink hover:bg-sun"
          >
            {planned}
            {t.missed && " · missed"}
            <ChevronIcon size={14} strokeWidth={3} />
          </button>
        ) : (
          !t.done && !locked && (
            <span className="relative flex items-center">
              <label htmlFor={`${k.id}-sw-${t.id}`} className="sr-only">Put {t.title} on a week</label>
              <select
                id={`${k.id}-sw-${t.id}`}
                className="h-7 field-sizing-content cursor-pointer appearance-none rounded-full border-2 border-dashed border-[#d3d1c7] bg-white pr-7 pl-2.5 text-[13px] font-extrabold text-muted hover:border-ink hover:text-ink focus:border-ink focus:text-ink focus:outline-none"
                value=""
                onChange={(e) => e.target.value && actions.sendStep(t.id, e.target.value)}
              >
                <option value="">Put on a week</option>
                {weeksOfMonth(month).map((wk) => (
                  <option key={wk} value={wk}>
                    {wk === app.thisWeek ? "This week · " : ""}
                    {weekLabel(wk)}
                  </option>
                ))}
              </select>
              <ChevronIcon size={13} strokeWidth={3} className="pointer-events-none absolute right-2 rotate-90 text-muted" />
            </span>
          )
        )}
      </div>
      {!locked && <MoreMenu
        label={`More for ${t.title}`}
        menuLabel={`Actions for ${t.title}`}
        items={[
          ...(t.week && !t.day && !t.done
            ? [{ label: "Take it off the week", icon: <UndoIcon size={18} />, run: () => actions.sendStep(t.id, null) }]
            : []),
          { label: "Delete step", icon: <TrashIcon size={18} />, run: () => actions.remove(t.id), danger: true },
        ]}
      />}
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
  // Your partner's tracker needs your partner: until they join, it says so instead of failing to save.
  const waiting = by === "pa" && app.s.holders < 2;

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
      {waiting ? (
        <div className={`flex flex-col items-center gap-3 px-4 py-6 text-center ${k.empty}`}>
          <p className="m-0">{who.name} can pick a habit here once they join the board.</p>
          <button type="button" className={k.pill} onClick={actions.showKey}>
            Share the board key
          </button>
        </div>
      ) : (
        <>
          <HabitTitle key={`${month}-${by}`} app={app} k={k} id={`${k.id}-hb-${by}`} month={month} by={by} title={habit?.title ?? ""} />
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
        </>
      )}
    </section>
  );
}

/** Matches the cap the server puts on a habit's name. */
const HABIT_MAX = 120;

/**
 * A month's habit, written once and then kept. With nothing set it's a field and a Save button; once
 * saved it reads as plain text, so a stray tap can't change it, and Edit opens it again with Save and
 * Cancel (Enter saves, Escape cancels).
 */
function HabitTitle({ app, k, id, month, by, title }: P & { id: string; month: string; by: Who; title: string }) {
  const { actions } = app;
  const [editing, setEditing] = useState(!title);
  const [draft, setDraft] = useState(title);
  const field = useRef<HTMLInputElement>(null);
  const editBtn = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  // Move focus into the field when Edit opens it, and back to Edit when it closes.
  useEffect(() => {
    if (!opened.current) return;
    (editing ? field.current : editBtn.current)?.focus();
  }, [editing]);

  const start = () => {
    opened.current = true;
    setDraft(title);
    setEditing(true);
  };
  const close = () => {
    opened.current = true;
    setEditing(false);
  };
  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    if (!next) return actions.say("Write a habit first");
    if (next !== title) actions.setHabit(month, by, next);
    close();
  };

  if (!editing && title) {
    return (
      <div className="flex items-center gap-2 rounded-[14px] bg-cream py-1.5 pr-1.5 pl-3.5">
        <p className="m-0 min-w-0 flex-1 text-[16px] leading-snug font-bold break-words">{title}</p>
        <button ref={editBtn} type="button" className={`${k.pill} flex flex-none items-center gap-1.5`} onClick={start} aria-label={`Edit habit: ${title}`}>
          {k.icons.edit(16)} Edit
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">Habit for {monthName(month)}</label>
      <input
        ref={field}
        id={id}
        className={k.fieldSm}
        placeholder="One habit to keep all month"
        maxLength={HABIT_MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Stop the key here, or it lands on the Edit button that gets focus and reopens this.
            e.preventDefault();
            save();
          }
          if (e.key === "Escape" && title) close();
        }}
      />
      <div className="flex justify-end gap-2">
        {title && (
          <button type="button" className={k.pill} onClick={close}>
            Cancel
          </button>
        )}
        <button type="button" className={k.pillOn} onClick={save}>
          Save habit
        </button>
      </div>
    </div>
  );
}

/* ---------- Wins ---------- */

function WinLog({ app, k }: P) {
  const { goal, actions, people } = app;
  const wins = goal.wins;
  return (
    // The page's title, "Win log", is on the sky band above, so this card only says how many.
    <section className={`${k.panel} mx-auto flex w-full max-w-[860px] flex-col gap-4`} aria-label="Your wins">
      <p className={`m-0 flex items-center gap-2.5 ${k.muted}`}>
        <span className="flex-none">{k.icons.trophy(24)}</span>
        {w(k).winLogSub} {wins.length} so far.
      </p>
      <WinInput k={k} id={`${k.id}-win`} placeholder={w(k).winPlaceholder} onAdd={actions.addWin} />
      <div className="flex flex-col gap-2.5">
        {wins.map((x) => {
          const who = people[x.by];
          const auto = x.goalId != null || x.bucketId != null;
          return (
            <div key={x.id} className={`flex items-center gap-2.5 p-2.5 sm:gap-3.5 ${auto ? k.rowAuto : k.row}`}>
              <span className={`w-[62px] flex-none py-1 text-center text-[13px] leading-tight ${k.dateTag}`}>{shortDate(x.date)}</span>
              <span className="flex-none">{auto ? k.icons.trophy(20) : k.icons.star(20)}</span>
              <span className={`min-w-0 flex-1 leading-snug break-words whitespace-pre-line ${k.strong}`}>{x.text}</span>
              <Face person={who} className={`${k.av} max-sm:hidden ${x.by === "pa" ? k.avPa : ""}`} title={who.name} />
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

/** Matches the cap the server puts on a win's text. */
const WIN_MAX = 300;

/**
 * Where a win is written: a textarea that grows as you type, so a longer win has room. Enter makes a
 * new line; the button, or Cmd/Ctrl+Enter, logs it.
 */
function WinInput({ k, id, placeholder, onAdd }: { k: Skin; id: string; placeholder: string; onAdd: (text: string) => boolean }) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const submit = () => onAdd(value) && setValue("");
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight leaves out the border, which border-box sizing counts in the height.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);
  const left = WIN_MAX - value.length;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">Log a win</label>
      <textarea
        ref={ref}
        id={id}
        rows={3}
        maxLength={WIN_MAX}
        className={`min-h-[104px] resize-none overflow-hidden py-3 leading-normal ${k.textarea}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        aria-describedby={`${id}-hint`}
      />
      <div className="flex items-center justify-between gap-3">
        <span id={`${id}-hint`} className={`text-[13px] ${k.muted}`}>
          {left <= 40 ? `${left} characters left` : "Press ⌘ Enter or Ctrl Enter to log it"}
        </span>
        <button type="button" className={`${k.btn} flex-none bg-coral text-white`} onClick={submit}>
          {k.icons.plus(20)} Log win
        </button>
      </div>
    </div>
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
