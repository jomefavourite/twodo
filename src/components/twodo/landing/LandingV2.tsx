"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, FlameIcon, KeyIcon, TargetIcon, TrophyIcon } from "../icons";
import { GoogleG } from "../shared";
import { InstallButton } from "./InstallButton";
import { saveStarter } from "@/lib/twodo/starter";
import { d, useReveal } from "./Landing";
import "./landing.css";

/**
 * Variation 2: demo first. A calm graph-paper page where the hero *is* the product idea: pick a goal and
 * watch it break down from the year to today, then tick today's steps and see the goal move.
 */

type Plan = { goal: string; year: string; month: string; week: string[]; today: string[] };

/** The goals to try. The first one is shown when the page opens. */
const PRESETS: Plan[] = [
  {
    goal: "Read 24 books",
    year: "Read 24 books this year",
    month: "Finish 2 books",
    week: ["Read 100 pages", "Pick next month's books", "No phone in bed"],
    today: ["Read 20 pages", "Add 3 books to the list", "Charge the e-reader"],
  },
  {
    goal: "Run a half marathon",
    year: "Run a half marathon by October",
    month: "Run 10k without stopping",
    week: ["3 easy runs", "Buy proper trainers", "Find a race to sign up for"],
    today: ["20-minute easy run", "Stretch for 10 minutes", "Look up local races"],
  },
  {
    goal: "Launch a side business",
    year: "Get my first 10 paying customers",
    month: "Build a simple landing page",
    week: ["Pick a name", "Write the offer in one paragraph", "Ask 5 people what they'd pay"],
    today: ["List 10 name ideas", "Message 2 friends for feedback", "Sketch the page"],
  },
  {
    goal: "Save for a house",
    year: "Save a £10k deposit",
    month: "Put away £850",
    week: ["Cancel 2 subscriptions", "Set up an automatic transfer", "Cook at home 4 nights"],
    today: ["Check last month's spending", "Cancel one subscription", "Plan 3 cheap dinners"],
  },
];

/** A breakdown for a goal someone types in. */
function planFor(goal: string): Plan {
  const g = goal.trim();
  return {
    goal: g,
    year: g,
    month: `First milestone towards “${g}”`,
    week: ["Work out what done looks like", "Block 3 hours in the calendar", "Tell your partner the plan"],
    today: ["Write down why it matters", "Take the first small step", "Plan tomorrow's step"],
  };
}

export function LandingV2({ onSignIn, error }: { onSignIn: () => void; error?: string }) {
  const ref = useReveal();
  const [preset, setPreset] = useState(0);
  const [custom, setCustom] = useState("");
  const plan = custom.trim() ? planFor(custom) : PRESETS[preset];
  const startWithGoal = () => {
    saveStarter({ title: plan.goal, steps: plan.week });
    onSignIn();
  };

  // On phones, once the demo's button scrolls away, a bar keeps it in reach for the rest of the page.
  const cta = useRef<HTMLButtonElement>(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const el = cta.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="min-h-screen bg-[#FBFAF6] bg-[linear-gradient(#E7EDF7_1px,transparent_1px),linear-gradient(90deg,#E7EDF7_1px,transparent_1px)] bg-[size:28px_28px] font-note text-ink"
    >
      <header className="sticky top-0 z-50 border-b-2 border-ink bg-[#FBFAF6]/95 backdrop-blur">
        <nav aria-label="Main" className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-3">
          <span className="font-display text-[26px] font-bold tracking-[-0.5px]">TwoDo</span>
          <div className="flex items-center gap-6 text-[15px] font-bold max-sm:gap-2">
            <a href="#demo" className="text-ink no-underline hover:underline max-md:hidden">Try it</a>
            <a href="#two" className="text-ink no-underline hover:underline max-md:hidden">Better with two</a>
            <a href="#inside" className="text-ink no-underline hover:underline max-md:hidden">What’s inside</a>
            <InstallButton variant="header" />
            <button type="button" onClick={onSignIn} className="rounded-full border-2 border-ink bg-ink px-4 py-2 text-[15px] font-bold text-white hover:bg-coral">
              Sign up free
            </button>
          </div>
        </nav>
      </header>

      <main>
        {/* ---------------- hero + demo ---------------- */}
        <section id="demo" className="mx-auto max-w-[1120px] scroll-mt-20 px-4 pt-8 pb-16 sm:px-5 sm:pt-20">
          <div className="mx-auto flex max-w-[760px] flex-col items-center gap-5 text-center">
            <h1 className="ld-rise m-0 text-[38px] leading-[1.02] font-bold tracking-[-1.5px] sm:text-[68px] sm:tracking-[-2px]">
              Big goals, broken down until they’re <span className="font-hand text-[1.18em] font-bold tracking-normal text-coral">easy.</span>
            </h1>
            <p style={d(0.15)} className="ld-rise m-0 max-w-[600px] bg-[#FBFAF6] text-[17px] leading-[1.5] text-ink/80 sm:text-[20px] sm:leading-[1.55]">
              Pick a goal below. TwoDo turns it into this year, this month, this week and today, and a partner keeps
              you to it.
            </p>
          </div>

          {error && (
            <p role="alert" className="mx-auto mt-6 mb-0 max-w-[600px] rounded-[14px] border-2 border-ink bg-blush px-4 py-2.5 text-center text-[15px] font-bold">
              {error}
            </p>
          )}

          <div style={d(0.3)} className="ld-rise mx-auto mt-6 max-w-[1000px] rounded-[22px] border-3 border-ink bg-white p-3 shadow-[6px_6px_0_var(--color-ink)] sm:mt-10 sm:p-6 sm:shadow-[8px_8px_0_var(--color-ink)]">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:contents">
              <span className="mr-1 flex-none font-hand text-[22px] font-bold text-coral sm:text-[24px]">Try one →</span>
              {PRESETS.map((p, i) => (
                <button
                  key={p.goal}
                  type="button"
                  onClick={() => {
                    setPreset(i);
                    setCustom("");
                  }}
                  aria-pressed={!custom && preset === i}
                  className="flex-none rounded-full border-2 border-ink px-3.5 py-1.5 text-[15px] font-bold whitespace-nowrap transition-colors hover:bg-butter aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {p.goal}
                </button>
              ))}
              </div>
              <label className="sr-only" htmlFor="v2-goal">Or type your own goal</label>
              <input
                id="v2-goal"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="…or type your own"
                maxLength={60}
                className="min-w-0 rounded-full sm:flex-[1_1_200px] border-2 border-dashed border-ink bg-[#FBFAF6] px-4 py-1.5 text-[15px] font-bold outline-none placeholder:font-normal placeholder:text-placeholder focus:border-solid"
              />
            </div>

            {/* key re-mounts the breakdown so it animates again for each goal */}
            <Breakdown key={plan.goal} plan={plan} />

            <div className="mt-4 flex flex-col-reverse items-center justify-between gap-3 border-t-2 border-dashed border-line pt-4 sm:mt-5 sm:flex-row sm:pt-5">
              <p className="m-0 text-center text-[15px] text-muted sm:text-left">
                <strong className="text-ink">Tick today’s steps</strong> and watch the month fill up.
                <span className="block">Sign up and this goal goes straight onto your board.</span>
              </p>
              <button ref={cta} type="button" onClick={startWithGoal} className="ld-cta btn flex-none bg-coral text-white max-sm:w-full">
                <span className="grid size-7 place-items-center rounded-full border-2 border-ink bg-white"><GoogleG size={16} /></span>
                Plan this goal free
              </button>
            </div>
          </div>
        </section>

        {/* ---------------- better with two ---------------- */}
        <section id="two" className="scroll-mt-20 border-y-3 border-ink bg-sun px-5 py-16 sm:py-20">
          <div className="mx-auto grid max-w-[1120px] items-center gap-10 lg:grid-cols-2">
            <div className="ld-reveal flex flex-col gap-4">
              <span className="font-hand text-[28px] font-bold text-ink/70">the secret ingredient:</span>
              <h2 className="m-0 text-[38px] leading-[1.05] font-bold tracking-[-1.5px] sm:text-[52px]">Someone who notices when you skip.</h2>
              <p className="m-0 text-[18px] leading-[1.6]">
                Share one board with a friend, partner or sibling. You see each other’s goals, ticks and streaks, so
                “I’ll do it tomorrow” gets a lot harder to say.
              </p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[17px] font-bold">
                <li className="flex gap-2"><KeyIcon size={22} className="flex-none" /> One private key. Two people. Nobody else.</li>
                <li className="flex gap-2"><TargetIcon size={22} className="flex-none" /> Goals can be yours, theirs or shared.</li>
                <li className="flex gap-2"><FlameIcon size={22} strokeWidth={2.2} className="flex-none" /> Two streaks, side by side.</li>
              </ul>
            </div>
            <div className="ld-reveal grid grid-cols-2 gap-4" style={d(0.15)}>
              {[
                { who: "You", i: "Y", bg: "bg-sun", streak: 12, done: [true, true, false] },
                { who: "Partner", i: "P", bg: "bg-pink", streak: 9, done: [true, false, false] },
              ].map((p, k) => (
                <div key={p.who} className={`rounded-[20px] border-3 border-ink bg-white p-4 shadow-chunky ${k ? "mt-8 rotate-2" : "-rotate-2"}`}>
                  <div className="flex items-center justify-between">
                    <span className={`av ${p.bg}`}>{p.i}</span>
                    <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-butter px-2 py-0.5 text-[13px] font-extrabold">
                      <FlameIcon size={14} strokeWidth={2.4} /> {p.streak}
                    </span>
                  </div>
                  <div className="mt-3 text-[13px] font-extrabold tracking-[1px] text-muted uppercase">{p.who} · today</div>
                  <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0 text-[14px] font-bold">
                    {["Morning run", "Read 20 pages", "Budget check"].map((t, j) => (
                      <li key={t} className="flex items-center gap-2">
                        <span className={`grid size-5 flex-none place-items-center rounded-[6px] border-2 border-ink ${p.done[j] ? "bg-mint" : "bg-white"}`}>
                          {p.done[j] && <CheckIcon size={11} strokeWidth={3.5} />}
                        </span>
                        <span className={p.done[j] ? "text-muted line-through" : ""}>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- what's inside: three groups instead of nine cards ---------------- */}
        <section id="inside" className="mx-auto max-w-[1120px] scroll-mt-20 px-5 py-16 sm:py-24">
          <h2 className="ld-reveal m-0 text-center text-[36px] leading-[1.05] font-bold tracking-[-1.5px] sm:text-[50px]">Plan it. Do it. Look back on it.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: <TargetIcon size={24} />, tint: "bg-pink", title: "Plan",
                items: ["Word of the year and a bucket list", "As many goals a month as you like, in priority order", "Rewards for finishing each goal"],
              },
              {
                icon: <CheckIcon size={24} strokeWidth={3} />, tint: "bg-mint", title: "Do",
                items: ["Goal steps become weekly to-dos", "Every tick moves the goal’s progress bar", "A monthly habit tracker and daily streaks"],
              },
              {
                icon: <TrophyIcon size={24} />, tint: "bg-sun", title: "Look back",
                items: ["Finished goals land in your win log", "An archive of every week", "Year-end reflections that carry goals into January"],
              },
            ].map((g, i) => (
              <article key={g.title} style={d(i * 0.12)} className="ld-reveal ld-lift rounded-[22px] border-3 border-ink bg-white p-6 shadow-chunky">
                <span className={`ld-icon grid size-12 place-items-center rounded-[14px] border-[2.5px] border-ink ${g.tint}`}>{g.icon}</span>
                <h3 className="mt-4 mb-3 text-[26px] font-bold tracking-[-0.5px]">{g.title}</h3>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[16px] leading-snug">
                  {g.items.map((t) => (
                    <li key={t} className="flex gap-2">
                      <CheckIcon size={18} strokeWidth={3} className="mt-0.5 flex-none text-coral" />
                      {t}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ---------------- close ---------------- */}
        <section className="px-5 pb-20">
          <div className="ld-reveal mx-auto grid max-w-[1120px] gap-8 rounded-[26px] border-3 border-ink bg-ink p-8 text-white shadow-[8px_8px_0_var(--color-coral)] sm:p-12 lg:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col items-start gap-4">
              <h2 className="m-0 text-[36px] leading-[1.05] font-bold tracking-[-1.5px] sm:text-[48px]">
                Start with one goal. <span className="font-hand text-[1.15em] text-sun">That’s enough.</span>
              </h2>
              <p className="m-0 text-[18px] text-white/80">Free. Sign in with Google, and you’re planning in under a minute.</p>
              <button type="button" onClick={onSignIn} className="ld-cta btn bg-coral text-[19px] text-white">
                <span className="grid size-7 place-items-center rounded-full border-2 border-ink bg-white"><GoogleG size={16} /></span>
                Start planning free
              </button>
              <InstallButton variant="close" />
            </div>
            <dl className="m-0 flex flex-col gap-4 text-[16px]">
              {[
                ["Do I need a partner?", "No. Start alone and share your key whenever you’re ready."],
                ["Who can see our board?", "Only the two of you. Once your partner joins, the key stops working."],
                ["Halfway through the year?", "Start with this month. The rest can wait."],
              ].map(([q, a]) => (
                <div key={q} className="border-b border-white/20 pb-3">
                  <dt className="font-bold">{q}</dt>
                  <dd className="m-0 mt-1 text-white/75">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <div
        aria-hidden={!bar}
        className={`fixed inset-x-3 bottom-3 z-50 transition-transform duration-300 sm:hidden ${bar ? "translate-y-0" : "translate-y-[150%]"}`}
      >
        <button type="button" tabIndex={bar ? 0 : -1} onClick={startWithGoal} className="btn w-full bg-coral text-[17px] text-white">
          <span className="grid size-7 place-items-center rounded-full border-2 border-ink bg-white"><GoogleG size={16} /></span>
          <span className="truncate">Plan “{plan.goal}” free</span>
        </button>
      </div>
    </div>
  );
}

/** The year → month → week → today breakdown, with today's steps tickable. */
function Breakdown({ plan }: { plan: Plan }) {
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const count = done.filter(Boolean).length;
  // The month already had one step done; each tick today adds to it.
  const pct = Math.round(((1 + count) / 5) * 100);

  return (
    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3 md:grid-cols-4">
      <Level n={0} label="This year" tint="bg-butter">
        <p className="m-0 text-[15px] leading-snug font-bold sm:text-[18px]">{plan.year}</p>
      </Level>
      <Level n={1} label="This month" tint="bg-blush">
        <p className="m-0 text-[15px] leading-snug font-bold sm:text-[17px]">{plan.month}</p>
        <div className="mt-3 h-3.5 overflow-hidden rounded-full border-2 border-ink bg-white">
          <div className="h-full rounded-r-full bg-mint transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <span className="mt-1 block text-[13px] font-bold text-muted">{pct}% there</span>
      </Level>
      <Level n={2} label="This week" tint="bg-mint-soft" wide>
        <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[14px] font-bold sm:text-[15px] md:flex-col md:gap-1.5">
          {plan.week.map((t) => (
            <li key={t} className="flex gap-1.5"><span className="text-coral">•</span>{t}</li>
          ))}
        </ul>
      </Level>
      <Level n={3} label="Today" tint="bg-sun" wide last>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[15px] font-bold">
          {plan.today.map((t, i) => (
            <li key={t}>
              <button
                type="button"
                aria-pressed={done[i]}
                onClick={() => setDone((p) => p.map((v, j) => (j === i ? !v : v)))}
                className="flex w-full items-center gap-2 rounded-[10px] px-1 py-0.5 text-left hover:bg-white/60"
              >
                <span className={`grid size-5 flex-none place-items-center rounded-[6px] border-2 border-ink transition-colors ${done[i] ? "bg-mint" : "bg-white"}`}>
                  {done[i] && <CheckIcon size={11} strokeWidth={3.5} className="ld-tick" />}
                </span>
                <span className={done[i] ? "text-muted line-through" : ""}>{t}</span>
              </button>
            </li>
          ))}
        </ul>
      </Level>
    </div>
  );
}

function Level({ n, label, tint, wide, last, children }: { n: number; label: string; tint: string; wide?: boolean; last?: boolean; children: React.ReactNode }) {
  return (
    <div style={d(0.08 * n)} className={`ld-rise relative rounded-[16px] border-[2.5px] border-ink p-3 sm:p-4 ${wide ? "col-span-2 md:col-span-1" : ""} ${tint}`}>
      <span className="mb-1.5 block font-hand text-[20px] leading-none font-bold sm:mb-2 sm:text-[22px]">{label}</span>
      {children}
      {!last && (
        <span aria-hidden="true" className="absolute top-1/2 -right-[15px] z-10 hidden size-6 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-white text-[13px] font-bold md:grid">
          →
        </span>
      )}
    </div>
  );
}
