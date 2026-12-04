"use client";

import { usePathname } from "next/navigation";
import { viewOf } from "@/lib/twodo/routes";
import { HeaderFrame } from "./chunky/ChunkyTheme";
import { SKIES, SkyDecor, type Sky } from "./sky/Sky";

const SKY_NAMES = Object.keys(SKIES) as Sky[];
const cssVars = (sky: Sky) => Object.entries(SKIES[sky].vars).map(([k, v]) => `${k}:${v}`).join(";");

/**
 * The sky's colors and drawings follow the `data-sky` the boot script put on <html> before the first
 * paint, so the server-drawn page already shows this hour's sky. With no sign-in in this browser
 * (`data-auth` missing) nothing shows, so a visitor never sees a board frame before the landing page.
 */
const RULES = [
  `.skel-sky{${cssVars("night")}}`,
  ...SKY_NAMES.map((s) => `html[data-sky="${s}"] .skel-sky{${cssVars(s)}} html:not([data-sky="${s}"]) .skel-${s}{display:none}`),
  `html:not([data-auth]) .board-skeleton{display:none}`,
].join("\n");

/** A soft bar standing in for text or a tile while the board loads. */
function Bar({ className }: { className: string }) {
  return <span aria-hidden="true" className={`skel-bar block rounded-full ${className}`} />;
}

/**
 * What a page of the board looks like while it loads: the real header, this hour's sky band and the
 * cream sheet, with soft bars where the content will be. It's drawn on the server and kept until
 * sign-in and the board arrive, so a reload never goes blank and the header never moves.
 */
export function BoardSkeleton() {
  const view = viewOf(usePathname());
  return (
    <div className="ck board-skeleton min-h-screen pb-[120px] font-sans text-ink" aria-busy="true">
      <style>{RULES}</style>
      <HeaderFrame view={view}>
        <span className="flex items-center gap-2 rounded-full border-2 border-ink bg-white py-1 pr-3 pl-1.5" aria-hidden="true">
          <span className="flex">
            <Bar className="size-8 bg-[#eceae2]" />
            <Bar className="-ml-2.5 size-8 bg-[#f3f1ea]" />
          </span>
          <Bar className="h-3 w-24 bg-[#eceae2] max-sm:hidden" />
        </span>
        <span className="grid !size-10 place-items-center rounded-full bg-ink" aria-hidden="true" />
      </HeaderFrame>
      <div className="mx-auto flex max-w-[1220px] flex-col gap-[22px] px-4 pt-6">
        <p className="sr-only" role="status">Loading your board…</p>
        <div className="sky skel-sky">
          <div className="sky-band relative rounded-[30px] bg-(--sky-bg) px-4 pt-4 pb-16 sm:px-8 sm:pt-6 sm:pb-20">
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[30px]">
              {SKY_NAMES.map((s) => (
                <span key={s} className={`skel-${s}`}>
                  <SkyDecor sky={s} />
                </span>
              ))}
            </span>
            <div className="relative flex flex-col gap-3 py-1">
              <Bar className="h-4 w-28 bg-(--sky-track)" />
              <Bar className="h-9 w-[min(320px,70%)] bg-(--sky-track) sm:h-11" />
              <Bar className="h-4 w-[min(220px,50%)] bg-(--sky-track)" />
            </div>
          </div>
          <div className="relative -mt-10 flex flex-col gap-4 rounded-[30px] bg-[#FBFAF6] px-4 pt-5 pb-6 shadow-[0_-10px_30px_-12px_var(--sky-shadow)] sm:px-7 sm:pt-7">
            <Bar className="h-5 w-40 bg-[#eceae2]" />
            {[0, 1, 2].map((i) => (
              <span key={i} className="flex items-center gap-3 rounded-[18px] bg-white p-3.5" aria-hidden="true">
                <Bar className="size-7 flex-none bg-[#eceae2]" />
                <Bar className={`h-4 bg-[#eceae2] ${["w-[55%]", "w-[40%]", "w-[65%]"][i]}`} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
