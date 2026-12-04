"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { skyForHour } from "@/lib/twodo/boot";

/** The part of the day the band is painted for. */
export type Sky = "morning" | "afternoon" | "night";

/** Each sky's colors, handed to the band as CSS variables. */
export const SKIES: Record<Sky, { vars: Record<string, string>; today: string }> = {
  morning: {
    today: "this morning",
    vars: {
      "--sky-bg": "#ffd9bf",
      "--sky-fg": "#1b1a2e",
      "--sky-muted": "#8a4b2e",
      "--sky-label": "#e5481a",
      "--sky-track": "rgb(27 26 46 / 0.12)",
      "--sky-hover": "rgb(255 255 255 / 0.55)",
      "--sky-me": "#f59e0b",
      "--sky-pa": "#e0559b",
      "--sky-shadow": "rgb(214 112 60 / 0.35)",
    },
  },
  afternoon: {
    today: "this afternoon",
    vars: {
      "--sky-bg": "#a8dcff",
      "--sky-fg": "#1b1a2e",
      "--sky-muted": "#24497a",
      "--sky-label": "#e5481a",
      "--sky-track": "rgb(27 26 46 / 0.12)",
      "--sky-hover": "rgb(255 255 255 / 0.55)",
      "--sky-me": "#ffb800",
      "--sky-pa": "#e0559b",
      "--sky-shadow": "rgb(40 110 180 / 0.35)",
    },
  },
  night: {
    today: "tonight",
    vars: {
      "--sky-bg": "#23255a",
      "--sky-fg": "#ffffff",
      "--sky-muted": "#c9cbf0",
      "--sky-label": "#ffc233",
      "--sky-track": "rgb(255 255 255 / 0.18)",
      "--sky-hover": "rgb(255 255 255 / 0.1)",
      "--sky-me": "#ffc233",
      "--sky-pa": "#ff8fc7",
      "--sky-shadow": "rgb(35 37 90 / 0.45)",
    },
  },
};

function skyNow(): Sky {
  // `?sky=morning` (or afternoon, night) pins one, for previewing.
  const pinned = new URLSearchParams(window.location.search).get("sky");
  if (pinned === "morning" || pinned === "afternoon" || pinned === "night") return pinned;
  return skyForHour(new Date().getHours());
}

/** The sky for the current hour, checked again every minute so it turns over on its own. */
export function useSky(): Sky {
  const [sky, setSky] = useState<Sky>(skyNow);
  useEffect(() => {
    const id = setInterval(() => setSky(skyNow()), 60_000);
    return () => clearInterval(id);
  }, []);
  return sky;
}

/**
 * Every page of the board: a band painted for the time of day holding the page's header, and a
 * cream sheet that slides up over it holding the page itself.
 */
export function SkyPage({
  sky,
  band,
  children,
  labelledBy,
  label,
  className = "",
  sheetClassName = "",
}: {
  sky: Sky;
  band: ReactNode;
  children: ReactNode;
  labelledBy?: string;
  label?: string;
  className?: string;
  sheetClassName?: string;
}) {
  return (
    <div className={`sky ${className}`} data-sky={sky} style={SKIES[sky].vars as CSSProperties}>
      {/* No overflow clip or z-index here: popups opened from the header must reach over the sheet. */}
      <section
        className="sky-band relative rounded-[30px] bg-(--sky-bg) px-4 pt-4 pb-16 text-(--sky-fg) transition-colors duration-1000 sm:px-8 sm:pt-6 sm:pb-20"
        aria-labelledby={labelledBy}
        aria-label={label}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[30px]">
          <SkyDecor sky={sky} />
        </span>
        <div className="relative">{band}</div>
      </section>
      <div className={`relative -mt-10 rounded-[30px] bg-[#FBFAF6] px-4 pt-5 pb-6 shadow-[0_-10px_30px_-12px_var(--sky-shadow)] sm:px-7 sm:pt-7 ${sheetClassName}`}>
        {children}
      </div>
    </div>
  );
}

/** The small handwritten word over a page's title, in the sky's accent. */
export function SkyLabel({ children }: { children: ReactNode }) {
  return <span className="font-hand text-[24px] leading-none font-bold text-(--sky-label)">{children}</span>;
}

/** What's drawn in the band: stars at night, a rising sun in the morning, sun and clouds after. */
export function SkyDecor({ sky }: { sky: Sky }) {
  return sky === "night" ? <Stars /> : sky === "morning" ? <Sunrise /> : <Afternoon />;
}

/** A few hand-placed stars for the night band. */
function Stars() {
  // Kept to the top right of the band, clear of the date and the rings; the left two sit over
  // the week label on phones, so they only show on wider screens.
  const stars: [string, string, number, string, boolean?][] = [
    ["58%", "18px", 10, "#ffc233", true],
    ["70%", "40px", 7, "#fff", true],
    ["80%", "14px", 14, "#ffc233"],
    ["90%", "38px", 18, "#ff8fc7"],
    ["96%", "12px", 9, "#fff"],
  ];
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {stars.map(([left, top, size, fill, wide], i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} className={`absolute opacity-80 ${wide ? "max-sm:hidden" : ""}`} style={{ left, top }}>
          <path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0z" fill={fill} />
        </svg>
      ))}
    </span>
  );
}

/** A puffy cloud, drifting gently unless motion is reduced. */
function Cloud({ className, width, fill = "#fff", slow }: { className: string; width: number; fill?: string; slow?: boolean }) {
  return (
    <svg viewBox="0 0 64 28" width={width} height={(width * 28) / 64} className={`sky-cloud absolute ${slow ? "sky-cloud-slow" : ""} ${className}`}>
      <path d="M14 27C6.3 27 1 22.6 1 17.4 1 12.6 5.4 9 11 9.3 13 4.1 18.3 1 24.6 1c6.6 0 12 3.8 13.6 9 1.6-.8 3.4-1.2 5.3-1.2 5.8 0 10.4 3.6 11 8.3 4.6.6 8.5 3.6 8.5 7.4 0 1.1-.3 1.8-.7 2.5H14z" fill={fill} />
    </svg>
  );
}

/** Morning: a big soft sun just up over the corner, a pink-edged cloud and two early birds. */
function Sunrise() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg viewBox="0 0 200 200" className="absolute -top-[70px] -right-[60px] size-[170px] sm:-top-[90px] sm:-right-[40px] sm:size-[240px]">
        <circle cx="100" cy="100" r="98" fill="#ffc233" opacity="0.18" />
        <circle cx="100" cy="100" r="74" fill="#ffc233" opacity="0.3" />
        <circle cx="100" cy="100" r="50" fill="#ffb21e" />
      </svg>
      <Cloud className="top-[46px] right-[34%] opacity-90 max-sm:hidden" width={70} fill="#fff4ec" />
      <Cloud className="top-[14px] right-[52%] opacity-80 max-sm:hidden" width={46} fill="#ffeadd" slow />
      <svg viewBox="0 0 60 24" width="44" height="18" className="absolute top-[22px] right-[30%] max-sm:hidden">
        <path d="M2 10q6-7 12 0q6-7 12 0M34 18q5-6 10 0q5-6 10 0" fill="none" stroke="#8a4b2e" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Afternoon: the sun high in the corner with its rays, and a few clouds passing. */
function Afternoon() {
  const rays = Array.from({ length: 12 }, (_, i) => (i * 360) / 12);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg viewBox="0 0 100 100" className="sky-spin absolute top-[8px] right-[6px] size-[62px] sm:top-[10px] sm:right-[28px] sm:size-[96px]">
        {rays.map((a) => (
          <line key={a} x1="50" y1="8" x2="50" y2="18" stroke="#ffc233" strokeWidth="5" strokeLinecap="round" transform={`rotate(${a} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="24" fill="#ffc233" stroke="#1b1a2e" strokeWidth="3" />
      </svg>
      <Cloud className="top-[52px] right-[4px] sm:top-[62px] sm:right-[14px]" width={62} />
      <Cloud className="top-[18px] right-[40%] opacity-90 max-sm:hidden" width={54} slow />
      <Cloud className="top-[48px] right-[62%] opacity-70 max-sm:hidden" width={38} slow />
    </span>
  );
}

