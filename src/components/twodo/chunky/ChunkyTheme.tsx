"use client";

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { VIEW_PATH } from "@/lib/twodo/routes";
import type { TwoDo, View } from "@/lib/twodo/useTwoDo";
import { ArchiveView } from "./ArchiveView";
import { CreateKey } from "./CreateKey";
import { FlameIcon, LockIcon } from "../icons";
import { GoalsView } from "../goals/GoalScreens";
import { chunkySkin } from "./goalSkin";
import { LockScreen } from "./LockScreen";
import { WeekView } from "../week/WeekView";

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
        </>
      )}
      <Celebration app={app} />
    </div>
  );
}

function Header({ app }: { app: TwoDo }) {
  const { s, people, holdersLine, actions } = app;
  return (
    <header className="z-40 border-b-2 border-ink bg-[#FBFAF6]/95 backdrop-blur sm:sticky sm:top-0">
      <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-x-5 gap-y-2.5 px-4 py-2.5">
        <div className="flex items-baseline gap-2.5">
          <span className="ck-logo text-[28px] font-bold">TwoDo</span>
          <span className="font-hand text-[22px] leading-none font-bold text-coral max-md:hidden">a board for two</span>
        </div>
        <nav aria-label="Sections" className="flex gap-1.5 max-sm:order-last max-sm:w-full">
          {TABS.map(([id, label]) => (
            <Link key={id} href={VIEW_PATH[id]} className="tab whitespace-nowrap max-sm:min-h-9 max-sm:flex-1 max-sm:px-0.5 max-sm:text-[13px]" aria-current={s.view === id ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={app.actions.showKey} title="Share the board key" aria-label={`Board key: ${holdersLine}. Open to share it.`}
            className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-3 pl-1.5 text-left text-ink hover:bg-butter"
          >
            <span className="flex">
              <span className="av">{people.me.initial}</span>
              <span className={`av pa -ml-2.5 ${s.holders >= 2 ? "" : "waiting"}`}>{people.pa.initial}</span>
            </span>
            <span className="text-sm leading-[1.2] font-extrabold max-sm:hidden">{holdersLine}</span>
          </button>
          <button
            className="icon-btn !size-10 border-ink bg-ink text-white hover:!bg-coral"
            onClick={actions.signOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LockIcon size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

const COLORS = ["bg-coral", "bg-sun", "bg-mint", "bg-blue", "bg-pink"];
const ROT = [
  [200, 380],
  [-180, -340],
  [220, 400],
  [-200, -360],
];
// 16 pieces fanned out every 22.5°, alternating between two distances.
const PIECES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i * Math.PI) / 8;
  const dist = i % 2 ? 220 : 170;
  const [r1, r2] = ROT[i % 4];
  return {
    cls: `piece ${COLORS[i % 5]} ${["", "s1", "s2"][i % 3]}`,
    style: {
      "--dx": `${Math.round(Math.cos(angle) * dist)}px`,
      "--dy": `${Math.round(Math.sin(angle) * dist)}px`,
      "--r1": `${r1}deg`,
      "--r2": `${r2}deg`,
      animationName: "confetti",
    } as CSSProperties,
  };
});

function Celebration({ app }: { app: TwoDo }) {
  const { s } = app;
  return (
    <>
      {s.burstOn && (
        // New key per burst restarts the animation.
        <div key={s.burst} className="confetti" aria-hidden="true">
          <span className="burst-ring" />
          {PIECES.map((p, i) => (
            <span key={i} className={p.cls} style={p.style} />
          ))}
        </div>
      )}
      <div aria-live="polite">
        {s.toastOn && s.toast && (
          <div key={s.toastN} className="toast">
            <FlameIcon size={26} stroke="#fff" strokeWidth={1.6} className="animate-flicker" />
            {s.toast}
          </div>
        )}
      </div>
    </>
  );
}
