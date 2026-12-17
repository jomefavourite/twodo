"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { VIEW_PATH } from "@/lib/twodo/routes";
import type { TwoDo, View } from "@/lib/twodo/useTwoDo";
import { ArchiveView } from "./ArchiveView";
import { ProfileView } from "./ProfileView";
import { CreateKey } from "./CreateKey";
import { FlameIcon, LockIcon } from "../icons";
import { GoalsView } from "../goals/GoalScreens";
import { chunkySkin } from "./goalSkin";
import { LockScreen } from "./LockScreen";
import { WeekView } from "../week/WeekView";
import { Face } from "../Face";

const TABS: [View, string][] = [
  ["week", "This week"],
  ["goals", "Goals"],
  ["archive", "Archive"],
];

/** Each page of the board. */
export const chunkyViews: Record<View, (app: TwoDo) => ReactNode> = {
  week: (app) => <WeekView app={app} />,
  goals: (app) => <GoalsView app={app} k={chunkySkin} />,
  archive: (app) => <ArchiveView app={app} />,
  profile: (app) => <ProfileView app={app} />,
};

/** The original "Chunky playful" look: lock screens, then the header around the current page. */
export function ChunkyTheme({ app, children }: { app: TwoDo; children: ReactNode }) {
  const { s } = app;

  return (
    <div className="ck min-h-screen pb-[120px] font-sans text-ink">
      {s.screen === "lock" && (
        <div className="px-4 pt-7">
          <LockScreen app={app} />
        </div>
      )}
      {s.screen === "create" && (
        <div className="px-4 pt-7">
          <CreateKey app={app} />
        </div>
      )}
      {s.screen === "app" && (
        <>
          <Header app={app} />
          <div className="mx-auto flex max-w-[1220px] flex-col gap-[22px] px-4 pt-6">{children}</div>
          <Footer />
        </>
      )}
      <Celebration app={app} />
    </div>
  );
}

function Header({ app }: { app: TwoDo }) {
  const { s, people, holdersLine, actions } = app;
  return (
    <HeaderFrame view={s.view}>
      {/* You and your partner: opens your profile (the board key, repeats and stats live there). */}
      <Link
        href={VIEW_PATH.profile}
        title="Your profile"
        aria-label={`Your profile. Board: ${holdersLine}.`}
        aria-current={s.view === "profile" ? "page" : undefined}
        className="flex items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-3 pl-1.5 text-left text-ink no-underline hover:bg-butter aria-[current=page]:bg-butter"
      >
        <span className="flex">
          <Face person={people.me} />
          <Face person={people.pa} className={`av pa -ml-2.5 ${s.holders >= 2 ? "" : "waiting"}`} />
        </span>
        <span className="text-sm leading-[1.2] font-extrabold max-sm:hidden">{holdersLine}</span>
      </Link>
      <button
        className="icon-btn !size-10 border-ink bg-ink text-white hover:!bg-coral"
        onClick={actions.signOut}
        aria-label="Sign out"
        title="Sign out"
      >
        <LockIcon size={22} />
      </button>
    </HeaderFrame>
  );
}

/**
 * The header's frame: the wordmark, the row of pages and, on the right, `children`. The loading
 * screen draws the same frame, so the header doesn't move when the board arrives.
 */
export function HeaderFrame({ view, children }: { view: View; children: ReactNode }) {
  return (
    // Pinned while you scroll. On phones it sticks 54px above the top, so the first row (logo, key,
    // lock) slides away and only the row of pages stays: one slim row, with no jump or script. The
    // 54px is that first row plus its gap, keeping 10px above the page buttons. Solid, with no
    // backdrop blur: Chrome re-blurs what's behind a sticky header on every frame, and over the
    // sky's spinning sun and drifting clouds that made the header flicker as you scrolled.
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-[#FBFAF6] max-sm:-top-[54px]">
      <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-x-5 gap-y-2.5 px-4 py-2.5">
        <div className="flex items-baseline gap-2.5">
          <span className="ck-logo text-[28px] font-bold">TwoDo</span>
          <span className="font-hand text-[22px] leading-none font-bold text-coral max-md:hidden">a board for two</span>
        </div>
        <nav aria-label="Sections" className="flex gap-1.5 max-sm:order-last max-sm:w-full">
          {TABS.map(([id, label]) => (
            <Link key={id} href={VIEW_PATH[id]} className="tab whitespace-nowrap max-sm:min-h-9 max-sm:flex-1 max-sm:px-0.5 max-sm:text-[13px]" aria-current={view === id ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">{children}</div>
      </div>
    </header>
  );
}

/**
 * Who made TwoDo, and the maker's other app, quietly under every page of the board. The links say
 * they came from TwoDo's footer (utm_source=twodo), so the visits show up in those sites' analytics.
 */
function Footer() {
  const link = "font-bold text-ink underline decoration-[#d3d1c7] decoration-2 underline-offset-4 hover:decoration-coral";
  return (
    <footer className="mx-auto mt-10 flex max-w-[1220px] flex-wrap max-sm:flex-col items-center justify-center gap-x-2 gap-y-1 px-4 text-center text-[14px] text-muted">
      <span>
        Built by{" "}
        <a href="https://favouritejome.com/?utm_source=twodo&utm_medium=referral&utm_campaign=footer" target="_blank" rel="noopener" className={link}>
          Favourite Jome
        </a>
      </span>
      <span aria-hidden="true" className="max-sm:hidden">·</span>
      <span>
        Also try{" "}
        <a href="https://booktrackr.app/?utm_source=twodo&utm_medium=referral&utm_campaign=footer" target="_blank" rel="noopener" className={link}>
          BookTrackr | Reading Tracker
        </a>
      </span>
    </footer>
  );
}

/** The toast that cheers you on; the "DONE!" stamp itself lands on the row you ticked (Stamp.tsx). */
function Celebration({ app }: { app: TwoDo }) {
  const { s } = app;
  return (
    <div aria-live="polite">
      {s.toastOn && s.toast && (
        <div key={s.toastN} className="toast">
          <FlameIcon size={26} stroke="#fff" strokeWidth={1.6} className="animate-flicker" />
          {s.toast}
        </div>
      )}
    </div>
  );
}
