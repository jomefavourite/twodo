"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, FlameIcon, KeyIcon, StarIcon, TargetIcon, TrophyIcon } from "../icons";
import { GoogleG } from "../shared";
import { d, useReveal } from "./Landing";
import "./landing.css";

/**
 * Variation 3: lead with what makes TwoDo different (a partner who sees your progress), make the hero
 * personal (your goal, live in the board), show two people at work, and keep sign-up one tap away.
 */

const EXAMPLES = ["Run a half marathon", "Read 24 books", "Launch my side project", "Save £5,000"];
const STEPS_TODAY = ["Write down why it matters", "Do the first 20 minutes", "Tell your partner it's done"];

/** True when the visitor asked for less motion; autoplaying demos then show their end state. */
function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setCalm(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return calm;
}

/** Counts 0…n on a loop, one step per `ms`, pausing a beat at the end. Stays at n when calm. */
function useLoop(n: number, ms: number, calm: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (calm) return;
    const t = setInterval(() => setI((x) => (x >= n + 2 ? 0 : x + 1)), ms);
    return () => clearInterval(t);
  }, [n, ms, calm]);
  return calm ? n : Math.min(i, n);
}

function SignUp({ onSignIn, label = "Start free with Google", className = "" }: { onSignIn: () => void; label?: string; className?: string }) {
  return (
    <button type="button" onClick={onSignIn} className={`ld-cta btn bg-coral text-white ${className}`}>
      <span className="grid size-8 place-items-center rounded-full border-2 border-ink bg-white">
        <GoogleG size={18} />
      </span>
      {label}
    </button>
  );
}

export function LandingV3({ onSignIn }: { onSignIn: () => void }) {
  const ref = useReveal();
  const calm = useCalm();
  const [goal, setGoal] = useState("");
  const shown = goal.trim() || EXAMPLES[0];

  // The phone bar appears once the hero's own button has scrolled away.
  const heroCta = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const el = heroCta.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  return (
    <div ref={ref} className="min-h-screen overflow-x-clip bg-night font-sans text-white">
      {/* ---------------- nav ---------------- */}
      <header className="sticky top-0 z-50 border-b-3 border-ink bg-night/95 backdrop-blur">
        <nav aria-label="Main" className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
          <span className="flex items-center gap-2 font-display text-[26px] font-bold">
            <span className="flex">
              <span className="av !size-7 !text-[12px]">Y</span>
              <span className="av -ml-2 !size-7 !bg-pink !text-[12px]">P</span>
            </span>
            TwoDo
          </span>
          <button type="button" onClick={onSignIn} className="btn min-h-[42px] bg-sun px-4 text-[15px] text-ink">
            <GoogleG size={18} /> Sign up free
          </button>
        </nav>
      </header>

      <main>
        {/* ---------------- hero ---------------- */}
        <section className="mx-auto grid max-w-[1180px] items-center gap-10 px-5 pt-10 pb-16 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <h1 className="ld-rise m-0 font-display text-[46px] leading-[0.98] font-bold tracking-[-1px] sm:text-[72px]">
              Goals stick when <span className="text-sun">someone’s watching.</span>
            </h1>
            <p style={d(0.12)} className="ld-rise m-0 max-w-[540px] text-[19px] leading-[1.55] text-white/85 sm:text-[20px]">
              TwoDo breaks your goal into this month, this week and today, then shares it with one person who keeps
              you honest. Free, and ready in a minute.
            </p>

            <div ref={heroCta} style={d(0.24)} className="ld-rise flex flex-col gap-3">
              <label htmlFor="v3-goal" className="text-[15px] font-extrabold text-white/80">
                What do you want to get done?
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="v3-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onSignIn()}
                  placeholder={EXAMPLES[0]}
                  maxLength={48}
                  className="field min-w-0 flex-1 bg-white text-[18px] text-ink"
                />
                <SignUp onSignIn={onSignIn} label="Start free" className="flex-none text-[18px]" />
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.slice(1).map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setGoal(x)}
                    className="rounded-full border-2 border-white/40 px-3 py-1 text-[14px] font-bold text-white/85 hover:border-sun hover:text-sun"
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <HeroBoard goal={shown} calm={calm} />
        </section>

        {/* ---------------- two players ---------------- */}
        <section className="border-y-3 border-ink bg-sun px-5 py-16 text-ink sm:py-20">
          <div className="mx-auto grid max-w-[1180px] items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div className="ld-reveal flex flex-col gap-4">
              <h2 className="m-0 font-display text-[38px] leading-[1.02] font-bold tracking-[-0.5px] sm:text-[54px]">
                One board.
                <br />
                Two people.
                <br />
                No quiet quitting.
              </h2>
              <p className="m-0 max-w-[500px] text-[18px] leading-[1.6] font-semibold">
                Share a private key with a friend, partner or sibling. Every goal is marked yours, theirs or shared,
                and you both see each other’s ticks and streaks as they happen.
              </p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[16px] font-extrabold">
                {["One key, two people. Then it locks.", "No partner yet? Start solo, invite later."].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="grid size-6 flex-none place-items-center rounded-full border-2 border-ink bg-white">
                      <KeyIcon size={13} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <Race calm={calm} />
          </div>
        </section>

        {/* ---------------- year to today ---------------- */}
        <section className="mx-auto max-w-[1180px] px-5 py-16 sm:py-24">
          <h2 className="ld-reveal m-0 max-w-[760px] font-display text-[36px] leading-[1.05] font-bold tracking-[-0.5px] sm:text-[50px]">
            From a year-sized dream to a <span className="text-mint">20-minute task.</span>
          </h2>
          <ol className="m-0 mt-10 grid list-none gap-4 p-0 md:grid-cols-4">
            {[
              { when: "Year", icon: <StarIcon size={20} />, tint: "bg-sun", what: "Name it", tags: ["Word of the year", "Bucket list", "12-month view"] },
              { when: "Month", icon: <TargetIcon size={20} />, tint: "bg-pink", what: "Aim it", tags: ["Goals in order", "Rewards", "Habit tracker"] },
              { when: "Week", icon: <CheckIcon size={20} strokeWidth={3} />, tint: "bg-mint", what: "Plan it", tags: ["Steps become to-dos", "Notes", "Week archive"] },
              { when: "Today", icon: <FlameIcon size={20} strokeWidth={2.4} />, tint: "bg-coral", what: "Do it", tags: ["Streaks", "Celebrations", "Win log"] },
            ].map((r, i) => (
              <li key={r.when} style={d(i * 0.1)} className="ld-reveal ld-lift card flex flex-col gap-3 px-5 py-5 text-ink">
                <div className="flex items-center gap-2.5">
                  <span className={`ld-icon grid size-10 place-items-center rounded-[12px] border-[2.5px] border-ink ${r.tint}`}>{r.icon}</span>
                  <span className="text-[13px] font-extrabold tracking-[1.5px] text-muted uppercase">{r.when}</span>
                </div>
                <h3 className="m-0 font-display text-[26px] font-bold">{r.what}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {r.tags.map((t) => (
                    <span key={t} className="rounded-full border-2 border-ink bg-cream px-2.5 py-0.5 text-[13px] font-bold">{t}</span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <div className="ld-reveal mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[16px] font-bold text-white/80">
            <span className="flex items-center gap-2"><TrophyIcon size={20} className="text-sun" /> Finished goals log themselves as wins</span>
            <span className="flex items-center gap-2"><StarIcon size={20} className="text-sun" /> Year-end reflections carry goals into January</span>
          </div>
        </section>

        {/* ---------------- close ---------------- */}
        <section className="px-5 pb-24">
          <div className="ld-reveal card mx-auto flex max-w-[980px] flex-col items-center gap-5 bg-cream px-6 py-12 text-center text-ink sm:py-14">
            <h2 className="m-0 max-w-[700px] font-display text-[36px] leading-[1.04] font-bold sm:text-[52px]">
              Pick a goal. Pick a partner. Start today.
            </h2>
            <SignUp onSignIn={onSignIn} className="min-h-[58px] px-7 text-[20px]" />
            <p className="m-0 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px] font-bold text-muted">
              <span>Free</span>·<span>Google sign-in</span>·<span>Private to the two of you</span>·<span>Works on any device</span>
            </p>
          </div>
        </section>
      </main>

      {/* ---------------- phone sign-up bar ---------------- */}
      <div
        aria-hidden={!bar}
        className={`fixed inset-x-3 bottom-3 z-50 transition-transform duration-300 md:hidden ${bar ? "translate-y-0" : "translate-y-[150%]"}`}
      >
        <button type="button" tabIndex={bar ? 0 : -1} onClick={onSignIn} className="btn w-full bg-coral text-[18px] text-white">
          <GoogleG size={20} /> Start free
        </button>
      </div>
    </div>
  );
}

/** A small board showing the visitor's goal, ticking itself, with the partner cheering. */
function HeroBoard({ goal, calm }: { goal: string; calm: boolean }) {
  const ticked = useLoop(3, 1100, calm);
  const pct = 20 + ticked * 20;

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[480px] select-none">
      <div style={d(0.3)} className="ld-drop card relative z-10 rotate-[-1.5deg] px-5 pt-5 pb-6 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-extrabold tracking-[1.5px] text-muted uppercase">This month · Goal #1</span>
          <span className="flex">
            <span className="av !size-7 !text-[12px]">Y</span>
            <span className="av -ml-2 !size-7 !bg-pink !text-[12px]">P</span>
          </span>
        </div>
        <div className="mt-1.5 flex items-start gap-2 font-display text-[24px] leading-tight font-bold break-words">
          <TargetIcon size={24} className="mt-0.5 flex-none text-coral" />
          <span className="min-w-0">{goal}</span>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full border-[2.5px] border-ink bg-line">
          <div className="h-full rounded-r-full bg-mint transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 text-[13px] font-bold text-muted">{pct}% there</div>

        <div className="mt-4 flex items-center justify-between">
          <span className="font-display text-[19px] font-bold">Today</span>
          <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-[13px] font-extrabold">
            <FlameIcon size={15} strokeWidth={2.4} className="animate-flicker" /> {11 + (ticked === 3 ? 1 : 0)} days
          </span>
        </div>
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0 text-[15px] font-bold">
          {STEPS_TODAY.map((t, i) => {
            const on = i < ticked;
            return (
              <li key={t} className="flex items-center gap-2.5">
                <span className={`grid size-6 flex-none place-items-center rounded-[8px] border-[2.5px] border-ink transition-colors ${on ? "bg-mint" : "bg-white"}`}>
                  {on && <CheckIcon size={14} strokeWidth={3.5} className="ld-tick" />}
                </span>
                <span className={on ? "text-muted line-through decoration-2" : ""}>{t}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* The partner reacts once today is done. */}
      <div
        className={`absolute -right-2 -bottom-6 z-20 flex items-center gap-2 rounded-[18px] border-3 border-ink bg-pink px-3.5 py-2 text-ink shadow-chunky-sm transition-all duration-300 sm:-right-6 ${
          ticked === 3 ? "scale-100 rotate-3 opacity-100" : "scale-75 rotate-0 opacity-0"
        }`}
      >
        <span className="av !size-7 !bg-white !text-[12px]">P</span>
        <span className="font-display text-[16px] leading-tight font-bold">
          Partner cheered:
          <br />
          “Nice one, keep it going!”
        </span>
      </div>
      <span style={d(0.6)} className="ld-float absolute -top-4 -left-3 z-20 size-6 rotate-12 rounded-[6px] border-[2.5px] border-ink bg-sun" />
      <span style={d(1.6)} className="ld-float absolute top-1/3 -right-4 z-0 size-5 rounded-full border-[2.5px] border-ink bg-mint" />
    </div>
  );
}

const RACE = [
  { who: "You", i: "Y", bg: "bg-sun", tasks: ["Morning run", "Read 20 pages", "Plan tomorrow"] },
  { who: "Partner", i: "P", bg: "bg-pink", tasks: ["Gym session", "Budget check", "Call grandma"] },
];

/** Two people ticking through their day, one tick at a time, on a loop. */
function Race({ calm }: { calm: boolean }) {
  const step = useLoop(6, 900, calm);
  return (
    <div aria-hidden="true" className="ld-reveal grid grid-cols-2 gap-4" style={d(0.15)}>
      {RACE.map((p, k) => {
        // You tick on even steps, your partner on odd ones.
        const done = Math.min(3, Math.floor((step + (k ? 0 : 1)) / 2));
        return (
          <div key={p.who} className={`card flex flex-col gap-3 p-4 sm:p-5 ${k ? "mt-10 rotate-2" : "-rotate-2"}`}>
            <div className="flex items-center justify-between">
              <span className={`av !size-9 ${p.bg}`}>{p.i}</span>
              <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-butter px-2.5 py-0.5 text-[13px] font-extrabold">
                <FlameIcon size={14} strokeWidth={2.4} /> {(k ? 8 : 11) + (done === 3 ? 1 : 0)}
              </span>
            </div>
            <span className="text-[12px] font-extrabold tracking-[1.5px] text-muted uppercase">{p.who} · today</span>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] font-bold">
              {p.tasks.map((t, j) => (
                <li key={t} className="flex items-center gap-2">
                  <span className={`grid size-5 flex-none place-items-center rounded-[6px] border-2 border-ink transition-colors ${j < done ? "bg-mint" : "bg-white"}`}>
                    {j < done && <CheckIcon size={11} strokeWidth={3.5} className="ld-tick" />}
                  </span>
                  <span className={j < done ? "text-muted line-through" : ""}>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-auto h-2.5 overflow-hidden rounded-full border-2 border-ink bg-line">
              <div className="h-full bg-mint transition-[width] duration-500" style={{ width: `${(done / 3) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
