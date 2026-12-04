"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ArchiveIcon, CheckIcon, FlameIcon, ImageIcon, KeyIcon, NoteIcon, SparkIcon, StarIcon, TargetIcon, TrophyIcon } from "../icons";
import { GoogleG } from "../shared";
import "./landing.css";

/** Delay for a staggered animation, read by landing.css as `--d`. */
export const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/** Marks each `.ld-reveal` inside the page once it scrolls into view, which plays its entrance. */
export function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const items = ref.current?.querySelectorAll<HTMLElement>(".ld-reveal");
    if (!items?.length) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute("data-in", "");
          seen.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    items.forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, []);
  return ref;
}

/**
 * What a signed-out visitor sees: why TwoDo helps you reach your goals, from the year down to today,
 * and a Google sign-in button at every turn. It draws nothing from the board, so it needs no data.
 */
export function Landing({ onSignIn, error }: { onSignIn: () => void; error?: string }) {
  const ref = useReveal();
  return (
    <div ref={ref} className="min-h-screen overflow-x-clip bg-[radial-gradient(#E9A800_1.8px,transparent_2px)] bg-[length:22px_22px] bg-[#FFE7A3] font-sans text-ink">
      <Nav onSignIn={onSignIn} />
      <main>
        <Hero onSignIn={onSignIn} error={error} />
        <Ladder />
        <Features />
        <Partner onSignIn={onSignIn} />
        <Steps />
        <Faq />
        <FinalCta onSignIn={onSignIn} />
      </main>
      <footer className="px-5 pt-4 pb-10 text-center text-sm font-extrabold text-ink">
        <span className="rounded-full bg-[#FFE7A3] px-3 py-1">TwoDo · Big goals, small to-dos, done together.</span>
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------- pieces */

function SignUp({ onSignIn, label = "Start planning free", big = false }: { onSignIn: () => void; label?: string; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onSignIn}
      className={`ld-cta btn bg-coral text-white ${big ? "min-h-[60px] px-7 text-[20px] sm:text-[22px]" : ""}`}
    >
      <span className="grid size-8 place-items-center rounded-full border-2 border-ink bg-white">
        <GoogleG size={18} />
      </span>
      {label}
    </button>
  );
}

function Eyebrow({ children, className = "bg-white" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-ink px-3.5 py-1 text-[13px] font-extrabold tracking-[1px] uppercase ${className}`}>
      {children}
    </span>
  );
}

function SectionHead({ eyebrow, title, sub, tint }: { eyebrow: string; title: ReactNode; sub?: ReactNode; tint?: string }) {
  return (
    <div className="ld-reveal mx-auto flex max-w-[720px] flex-col items-center gap-3 text-center">
      <Eyebrow className={tint}>{eyebrow}</Eyebrow>
      <h2 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.5px] sm:text-[48px]">{title}</h2>
      {sub && <p className="m-0 rounded-[14px] bg-[#FFE7A3] px-3 py-1 text-[18px] leading-normal font-semibold text-ink [.bg-cream_&]:bg-cream">{sub}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- nav */

function Nav({ onSignIn }: { onSignIn: () => void }) {
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <nav aria-label="Main" className="card mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
        <a href="#top" className="flex items-baseline gap-2.5 no-underline text-ink">
          <span className="font-display text-[28px] font-bold tracking-[-0.5px]">TwoDo</span>
          <span className="hidden font-bold text-muted md:inline">Goals, for two</span>
        </a>
        <div className="hidden items-center gap-1 font-bold lg:flex">
          <a className="tab no-underline" href="#how">How it works</a>
          <a className="tab no-underline" href="#features">Features</a>
          <a className="tab no-underline" href="#partner">Partners</a>
          <a className="tab no-underline" href="#faq">FAQ</a>
        </div>
        <button type="button" onClick={onSignIn} className="btn min-h-[44px] bg-sun px-4 text-[16px]">
          <GoogleG size={18} />
          <span>Sign up<span className="max-sm:hidden"> free</span></span>
        </button>
      </nav>
    </header>
  );
}

/* ---------------------------------------------------------------- hero */

function Hero({ onSignIn, error }: { onSignIn: () => void; error?: string }) {
  return (
    <section id="top" className="mx-auto grid max-w-[1180px] items-center gap-12 px-5 pt-12 pb-16 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
      <div className="flex flex-col items-start gap-6">
        <h1 className="m-0 font-display text-[50px] leading-[0.98] font-bold tracking-[-1.5px] sm:text-[76px]">
          <span className="ld-rise inline-block">Dream it yearly.</span>
          <br />
          <span className="ld-rise relative inline-block" style={d(0.15)}>
            <span className="relative z-10">Do it daily.</span>
            <span aria-hidden="true" className="ld-swipe absolute inset-x-[-6px] bottom-[6px] h-[0.36em] -rotate-1 rounded-full bg-coral/70 sm:bottom-[10px]" />
          </span>
        </h1>
        <p style={d(0.3)} className="ld-rise -mx-2 my-0 max-w-[556px] rounded-[14px] bg-[#FFE7A3] px-2 py-1 text-[19px] leading-[1.55] font-semibold text-ink sm:text-[21px]">
          TwoDo turns your big goals into monthly plans, weekly lists and a short to-do list for today. And you get a
          partner who sees every tick, so you actually follow through.
        </p>
        <div style={d(0.45)} className="ld-rise flex w-full flex-col items-start gap-3">
          <SignUp onSignIn={onSignIn} big />
          {error && (
            <p role="alert" className="m-0 rounded-[14px] border-2 border-ink bg-blush px-3.5 py-2.5 text-[15px] font-bold">
              {error}
            </p>
          )}
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[15px] font-extrabold text-ink">
            {["Free to use", "Sign in with Google", "Set up in a minute"].map((t) => (
              <li key={t} className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white py-1 pr-3 pl-1.5">
                <span className="grid size-5 place-items-center rounded-full border-2 border-ink bg-mint text-ink">
                  <CheckIcon size={12} strokeWidth={3.5} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <HeroStack />
    </section>
  );
}

/** Bits that burst out of the box when "Read 20 pages" gets ticked. */
const SPARKS = [
  { x: "-22px", y: "-18px", c: "bg-sun" },
  { x: "20px", y: "-20px", c: "bg-pink" },
  { x: "-24px", y: "14px", c: "bg-blue" },
  { x: "24px", y: "12px", c: "bg-coral" },
];

/** Four cards stepping down from the year to today, each a small slice of the real board. */
function HeroStack() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[520px] select-none">
      {/* Year */}
      <div style={d(0.2)} className="ld-drop card relative z-0 w-[86%] -rotate-3 px-5 py-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-extrabold tracking-[1.5px] text-muted uppercase">2027 · Year at a glance</span>
          <StarIcon size={18} className="text-coral" />
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-sm font-bold text-muted">Word of the year</span>
          <span className="font-display text-[30px] font-bold tracking-[2px] text-blue">BLOOM</span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[13px] font-bold">
          <span className="rounded-full border-2 border-ink bg-mint-soft px-2.5 py-0.5 line-through decoration-2">Run a half marathon</span>
          <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5">See Lisbon</span>
          <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5">Save £5k</span>
        </div>
      </div>

      {/* Month */}
      <div style={d(0.45)} className="ld-drop card relative z-10 -mt-5 ml-auto w-[84%] rotate-2 px-5 py-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-extrabold tracking-[1.5px] text-muted uppercase">January · Goal #1</span>
          <span className="flex">
            <span className="av !size-7 !text-[12px]">Y</span>
            <span className="av pa -ml-2 !size-7 !text-[12px]">P</span>
          </span>
        </div>
        <div className="mt-1 flex items-center gap-2 font-display text-[22px] font-bold">
          <TargetIcon size={22} className="text-coral" /> Run my first 10k
        </div>
        <div className="mt-2 h-4 overflow-hidden rounded-full border-[2.5px] border-ink bg-line">
          <div className="ld-fill h-full w-[60%] rounded-r-full border-r-[2.5px] border-ink bg-mint" />
        </div>
        <div className="mt-1.5 flex justify-between text-[13px] font-bold text-muted">
          <span>3 of 5 steps</span>
          <span>Reward: new trainers</span>
        </div>
      </div>

      {/* Week */}
      <div style={d(0.7)} className="ld-drop card relative z-20 -mt-4 w-[90%] -rotate-1 px-4 py-3.5">
        <span className="text-[12px] font-extrabold tracking-[1.5px] text-muted uppercase">Week of Jan 11 – 17</span>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div
              key={i}
              className={`flex flex-col items-center gap-1 rounded-[12px] border-2 border-ink py-1.5 text-[12px] font-extrabold ${
                i === 3 ? "ld-today bg-sun" : i < 3 ? "bg-mint-soft" : "bg-white"
              }`}
            >
              {d}
              <span className={`size-2.5 rounded-full border-2 border-ink ${i < 3 ? "bg-mint" : i === 3 ? "bg-coral" : "bg-white"}`} />
            </div>
          ))}
        </div>
      </div>

      {/* Today */}
      <div style={d(0.95)} className="ld-drop card relative z-30 -mt-3 ml-auto w-[80%] rotate-[1.5deg] px-5 py-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-[20px] font-bold">Today</span>
          <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-[13px] font-extrabold">
            <FlameIcon size={16} strokeWidth={2.4} className="animate-flicker" /> 12 days
          </span>
        </div>
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0 text-[15px] font-bold">
          <li className="flex items-center gap-2.5">
            <span className="grid size-6 flex-none place-items-center rounded-[8px] border-[2.5px] border-ink bg-mint">
              <CheckIcon size={14} strokeWidth={3.5} />
            </span>
            <span className="text-muted line-through decoration-2">5k easy run</span>
            <span className="ml-auto rounded-full border-2 border-ink bg-mint-soft px-2 text-[11px]">◎ 10k</span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="relative grid size-6 flex-none place-items-center rounded-[8px] border-[2.5px] border-ink bg-white">
              <span className="ld-tick absolute inset-[-2.5px] grid place-items-center rounded-[8px] border-[2.5px] border-ink bg-mint">
                <CheckIcon size={14} strokeWidth={3.5} />
              </span>
              {SPARKS.map((s, i) => (
                <span
                  key={i}
                  className={`ld-spark absolute hidden size-2 rounded-[2px] border-[1.5px] border-ink motion-safe:block ${s.c}`}
                  style={{ "--x": s.x, "--y": s.y, "--d": "2s" } as CSSProperties}
                />
              ))}
            </span>
            <span className="ld-strike text-muted line-through decoration-2">Read 20 pages</span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="size-6 flex-none rounded-[8px] border-[2.5px] border-ink bg-white" />
            Call the bank about savings
          </li>
        </ul>
      </div>

      {/* Sticker */}
      <div className="ld-sticker absolute -top-5 right-1 z-40 rotate-12 rounded-full border-3 border-ink bg-pink px-3.5 py-2 font-display text-[16px] font-bold shadow-chunky-sm sm:-right-3">
        Nice one!
      </div>
      <span style={d(0)} className="ld-float absolute bottom-16 -left-2 z-40 size-4 rotate-12 rounded-[4px] border-2 border-ink bg-blue" />
      <span style={d(1.2)} className="ld-float absolute -bottom-2 left-[30%] z-40 size-3.5 -rotate-12 rounded-full border-2 border-ink bg-sun" />
      <span style={d(2.1)} className="ld-float absolute top-[38%] -right-1 z-40 size-3.5 rotate-45 border-2 border-ink bg-mint" />
    </div>
  );
}

/* ---------------------------------------------------------------- ladder */

const RUNGS = [
  {
    n: "01",
    when: "Yearly",
    title: "Pick your word and your big list",
    body: "Choose a word for the year, write a bucket list, and see all twelve months on one page, with each month's goals and how far along they are.",
    tint: "bg-sun",
  },
  {
    n: "02",
    when: "Monthly",
    title: "Set up to eight goals, in order",
    body: "Give each goal an owner, start and end dates, and a reward for finishing. Break it into action steps, and pick one habit to track every day.",
    tint: "bg-pink",
  },
  {
    n: "03",
    when: "Weekly",
    title: "Send steps into the week",
    body: "Goal steps become to-dos. Put them in this week's list next to everything else, then share the work across the week.",
    tint: "bg-mint",
  },
  {
    n: "04",
    when: "Daily",
    title: "Tick it, and watch it count",
    body: "Plan today's short list. Each tick moves the goal's progress bar, keeps your streak going and gets a little celebration.",
    tint: "bg-coral text-white",
  },
];

function Ladder() {
  return (
    <section id="how" className="scroll-mt-24 px-5 py-16 sm:py-24">
      <SectionHead
        eyebrow="How it works"
        tint="bg-sun"
        title={
          <>
            From <span className="text-blue">“someday”</span> to <span className="text-coral">today</span>
          </>
        }
        sub="Most goals fail somewhere between the New Year's list and Tuesday afternoon. TwoDo joins them up, from the year down to today."
      />
      <ol className="mx-auto mt-12 grid max-w-[1180px] list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {RUNGS.map((r, i) => (
          <li key={r.n} style={d(i * 0.12)} className="ld-reveal ld-lift card relative flex flex-col gap-3 px-5 pt-5 pb-6">
            <div className="flex items-center justify-between">
              <span className={`ld-icon inline-block rounded-full border-[2.5px] border-ink px-3 py-0.5 font-display text-[15px] font-bold ${r.tint}`}>{r.when}</span>
              <span className="font-display text-[34px] leading-none font-bold text-line">{r.n}</span>
            </div>
            <h3 className="m-0 font-display text-[23px] leading-[1.15] font-bold">{r.title}</h3>
            <p className="m-0 text-[16px] leading-[1.55] text-muted">{r.body}</p>
            {i < RUNGS.length - 1 && (
              <span
                aria-hidden="true"
                className="ld-arrow absolute top-1/2 -right-[19px] z-10 hidden size-8 -translate-y-1/2 place-items-center rounded-full border-[2.5px] border-ink bg-white font-display font-bold lg:grid"
              >
                →
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------------- features */

type Feature = { icon: ReactNode; title: string; body: string; helps: string; tint: string; wide?: boolean };

const FEATURES: Feature[] = [
  {
    icon: <TargetIcon size={26} />,
    title: "Monthly goal planner",
    body: "Up to eight goals a month, in priority order, each with an owner (you, your partner or both), dates, action steps and a reward.",
    helps: "A short list of focused goals beats a long list you never start.",
    tint: "bg-pink",
    wide: true,
  },
  {
    icon: <CheckIcon size={26} strokeWidth={3} />,
    title: "Steps become to-dos",
    body: "Send any step to a week, then to a day. Ticking it fills the goal's progress bar.",
    helps: "Every small task visibly moves something bigger.",
    tint: "bg-mint",
  },
  {
    icon: <StarIcon size={26} />,
    title: "Year at a glance",
    body: "A word for the year, a bucket list, and twelve month cards with progress bars.",
    helps: "Keep the big picture in view all year.",
    tint: "bg-sun",
  },
  {
    icon: <FlameIcon size={26} strokeWidth={2.4} />,
    title: "Streaks and celebrations",
    body: "Daily streaks for both of you, plus confetti and stamps when you clear a day or finish a goal.",
    helps: "Momentum you can see makes it hard to quit.",
    tint: "bg-coral text-white",
  },
  {
    icon: <span className="font-display text-[17px] font-bold">31</span>,
    title: "Habit tracker",
    body: "Pick one habit each month and tick the days on a 1–31 grid.",
    helps: "Small habits add up to the big result.",
    tint: "bg-blue text-white",
  },
  {
    icon: <TrophyIcon size={26} />,
    title: "Win log",
    body: "Finished goals are logged automatically, and you can add any win by hand.",
    helps: "On a hard week, you can see how far you've come.",
    tint: "bg-sun",
  },
  {
    icon: <NoteIcon size={26} />,
    title: "Year-end reflections",
    body: "Lessons learned, five things you're grateful for, five ways you've grown, and unfinished goals you can carry into January.",
    helps: "Start next year smarter, not from scratch.",
    tint: "bg-mint-soft",
    wide: true,
  },
  {
    icon: <ArchiveIcon size={26} />,
    title: "Week archive",
    body: "Step back through earlier weeks to see what got done.",
    helps: "Your progress is all there to look back on.",
    tint: "bg-butter",
  },
  {
    icon: <ImageIcon size={26} />,
    title: "Four looks, your wallpaper",
    body: "Chunky, Sticker notebook, Pixel arcade or Bubble candy, on a wallpaper or a photo of your own.",
    helps: "A planner you like opening is one you keep using.",
    tint: "bg-pink",
    wide: true,
  },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-24 border-y-3 border-ink bg-cream px-5 py-16 sm:py-24">
      <SectionHead
        eyebrow="Features"
        tint="bg-pink"
        title="Everything a goal needs to get done"
        sub="Each feature helps with one part of reaching a goal: setting it, breaking it down, doing it, or keeping going."
      />
      <div className="mx-auto mt-12 grid max-w-[1180px] gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <article key={f.title} style={d((i % 3) * 0.1)} className={`ld-reveal ld-lift card flex flex-col gap-3 px-5 pt-5 pb-5 ${f.wide ? "lg:col-span-2" : ""}`}>
            <span className={`ld-icon grid size-12 place-items-center rounded-[16px] border-[2.5px] border-ink shadow-chunky-sm ${f.tint}`}>{f.icon}</span>
            <h3 className="m-0 font-display text-[23px] leading-[1.15] font-bold">{f.title}</h3>
            <p className="m-0 text-[16px] leading-[1.55] text-muted">{f.body}</p>
            <p className="m-0 mt-auto flex items-start gap-2 rounded-[14px] border-2 border-dashed border-ink bg-butter px-3 py-2 text-[14px] leading-[1.45] font-bold">
              <SparkIcon size={16} className="mt-0.5 flex-none text-coral" />
              {f.helps}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- partner */

function Partner({ onSignIn }: { onSignIn: () => void }) {
  return (
    <section id="partner" className="scroll-mt-24 px-5 py-16 sm:py-24">
      <div className="ld-reveal card mx-auto grid max-w-[1180px] items-center gap-10 overflow-hidden bg-night px-6 py-10 text-white sm:px-12 sm:py-14 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col items-start gap-5">
          <Eyebrow className="bg-sun text-ink">
            <KeyIcon size={16} /> Built for two
          </Eyebrow>
          <h2 className="m-0 font-display text-[36px] leading-[1.05] font-bold tracking-[-0.5px] sm:text-[50px]">
            Goals stick when someone’s watching.
          </h2>
          <p className="m-0 text-[18px] leading-[1.6] text-white/80">
            Bring a friend, partner, sibling or gym buddy. You share one board: your goals, their goals and the ones
            you’re chasing together. You both see each other’s ticks and streaks, and you both get a reason not to
            skip today.
          </p>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[17px] font-bold">
            {[
              "One private key, two people. Once your partner joins, nobody else can.",
              "Mark each goal as yours, theirs or shared.",
              "No partner yet? Start alone and invite someone later.",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-full border-2 border-ink bg-mint text-ink">
                  <CheckIcon size={13} strokeWidth={3.5} />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <SignUp onSignIn={onSignIn} label="Start our board" />
        </div>

        <div aria-hidden="true" className="flex flex-col items-center gap-5">
          <div className="flex items-center">
            <span className="ld-left grid size-24 place-items-center rounded-full border-3 border-ink bg-sun font-display text-[40px] font-bold text-ink shadow-chunky">Y</span>
            <span className="ld-key z-10 -mx-3 grid size-14 place-items-center rounded-full border-3 border-ink bg-white text-coral">
              <KeyIcon size={28} />
            </span>
            <span className="ld-right grid size-24 place-items-center rounded-full border-3 border-ink bg-pink font-display text-[40px] font-bold text-ink shadow-chunky">P</span>
          </div>
          <div className="w-full max-w-[380px] rotate-[-2deg] rounded-[20px] border-3 border-dashed border-white/80 bg-white/10 px-5 py-4 text-center">
            <span className="text-[12px] font-extrabold tracking-[1.5px] text-white/70 uppercase">Your shared key</span>
            <div className="mt-1 font-display text-[22px] font-bold tracking-[1.5px] whitespace-nowrap text-sun sm:text-[28px]">SUNNY-4821-MANGO</div>
          </div>
          <div className="flex gap-3 text-[14px] font-extrabold text-ink">
            <span className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3 py-1">
              <FlameIcon size={15} strokeWidth={2.4} /> You · 12
            </span>
            <span className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-pink px-3 py-1">
              <FlameIcon size={15} strokeWidth={2.4} /> Partner · 9
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- steps */

function Steps() {
  const steps = [
    { t: "Sign in with Google", b: "No forms and no passwords to remember." },
    { t: "Make your key", b: "One tap creates your board and a key like SUNNY-4821-MANGO." },
    { t: "Share it and plan", b: "Your partner types the key in, and you start on this year." },
  ];
  return (
    <section className="px-5 pb-16 sm:pb-24">
      <SectionHead eyebrow="Get started" tint="bg-mint" title="Up and running before your coffee cools" />
      <ol className="mx-auto mt-10 grid max-w-[980px] list-none gap-5 p-0 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.t} style={d(i * 0.15)} className="ld-reveal ld-lift card flex flex-col items-center gap-2.5 px-5 pt-6 pb-6 text-center">
            <span className="ld-icon grid size-14 place-items-center rounded-full border-3 border-ink bg-sun font-display text-[26px] font-bold shadow-chunky-sm">
              {i + 1}
            </span>
            <h3 className="m-0 font-display text-[22px] font-bold">{s.t}</h3>
            <p className="m-0 max-w-[260px] text-[16px] leading-normal text-muted">{s.b}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------------- faq */

const FAQ = [
  { q: "Is TwoDo free?", a: "Yes. Sign in with Google and you're in." },
  { q: "Do I need a partner to use it?", a: "No. Start a board alone and plan your year. When you want someone to keep you honest, share your key." },
  { q: "Who can see our board?", a: "Only the two people holding its key. Once your partner joins, the key stops working for anyone else." },
  { q: "What if I'm already halfway through the year?", a: "Start with this month. Set a goal or two, send the first steps into this week, and fill in the rest of the year as you go." },
  { q: "Does it work on my phone?", a: "Yes. TwoDo runs in your browser on phones, tablets and computers, and your board stays in sync across all of them." },
];

function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 px-5 pb-16 sm:pb-24">
      <SectionHead eyebrow="Questions" tint="bg-white" title="Good questions" />
      <div className="mx-auto mt-10 flex max-w-[760px] flex-col gap-3.5">
        {FAQ.map((f, i) => (
          <details key={f.q} style={d(i * 0.07)} className="ld-reveal card group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[20px] font-bold">
              {f.q}
              <span className="grid size-8 flex-none place-items-center rounded-full border-[2.5px] border-ink bg-sun text-[20px] leading-none transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="m-0 mt-2.5 text-[16px] leading-[1.6] text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- final */

function FinalCta({ onSignIn }: { onSignIn: () => void }) {
  return (
    <section className="px-5 pb-14">
      <div className="ld-reveal card relative mx-auto flex max-w-[1180px] flex-col items-center gap-5 overflow-hidden bg-sun px-6 py-12 text-center sm:py-16">
        <span aria-hidden="true" style={d(0)} className="ld-float absolute top-6 left-[8%] size-6 rotate-12 rounded-[6px] border-[2.5px] border-ink bg-pink" />
        <span aria-hidden="true" style={d(1.5)} className="ld-float absolute right-[10%] bottom-8 size-7 -rotate-12 rounded-full border-[2.5px] border-ink bg-mint" />
        <span aria-hidden="true" style={d(0.8)} className="ld-float absolute top-10 right-[16%] size-5 rotate-45 border-[2.5px] border-ink bg-blue" />
        <h2 className="m-0 max-w-[760px] font-display text-[38px] leading-[1.02] font-bold tracking-[-0.5px] sm:text-[58px]">
          This time next year, you’ll wish you’d started today.
        </h2>
        <p className="m-0 max-w-[560px] text-[18px] leading-normal font-bold text-ink/75">
          Set one goal, plan one week, tick one box. TwoDo keeps track of the rest.
        </p>
        <SignUp onSignIn={onSignIn} label="Start my plan now" big />
      </div>
    </section>
  );
}
