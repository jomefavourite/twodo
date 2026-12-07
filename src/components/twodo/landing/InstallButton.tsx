"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInstall } from "@/lib/twodo/install";
import { InstallIcon, ShareIcon } from "../icons";

/**
 * Puts TwoDo on your home screen. Where the browser can install it in one tap (Chrome, Edge, Android)
 * the button does that; on an iPhone, an iPad or Safari on a Mac, which have no such button for
 * websites, it opens the few steps instead. It isn't shown once TwoDo is installed or opened as the
 * app, or in a browser that can't install it.
 *
 * `header` is the compact one for the top bar; `close` is the full one for the dark closing section.
 */
export function InstallButton({ variant }: { variant: "header" | "close" }) {
  const { way, install } = useInstall();
  const [steps, setSteps] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  // Where the steps sit, from the button's left edge, and how wide: lined up with the button where
  // there's room, but always kept inside the screen (on a phone the header button is far from the
  // edge and a 290px box lined up with it would run off the left side).
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    if (!steps) return;
    const onDown = (e: PointerEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setSteps(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSteps(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [steps]);

  useLayoutEffect(() => {
    if (!steps) return;
    const place = () => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      const vw = document.documentElement.clientWidth;
      const width = Math.min(BOX_W, vw - 2 * EDGE);
      const want = variant === "header" ? r.right - width : r.left;
      const left = Math.min(Math.max(want, EDGE), vw - EDGE - width);
      setBox({ left: left - r.left, width });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [steps, variant]);

  if (!way) return null;

  const onClick = () => (way === "prompt" ? void install() : setSteps((s) => !s));
  const header = variant === "header";

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={onClick}
        aria-expanded={way === "prompt" ? undefined : steps}
        aria-label={header ? "Install TwoDo on your home screen" : undefined}
        className={
          header
            ? "flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-2 text-[15px] font-bold text-ink hover:bg-butter max-sm:px-2.5"
            : "flex items-center gap-2 rounded-full border-2 border-white/70 px-5 py-2.5 text-[16px] font-bold text-white hover:bg-white hover:text-ink"
        }
      >
        <InstallIcon size={18} />
        {header ? (
          <span className="max-sm:hidden">Install app</span>
        ) : (
          <span className="whitespace-nowrap">
            Add <span className="max-sm:hidden">TwoDo </span>to <span className="max-sm:hidden">your </span>home screen
          </span>
        )}
      </button>

      {steps && (
        <div
          role="dialog"
          aria-label="How to install TwoDo"
          style={box ? { left: box.left, width: box.width } : undefined}
          className={`animate-bounce-in absolute top-[calc(100%+10px)] z-50 flex w-[290px] flex-col gap-3 rounded-[18px] border-2 border-ink bg-white p-4 text-left text-[15px] text-ink shadow-[0_14px_30px_-12px_rgba(27,26,46,0.4)] ${
            header ? "right-0 origin-top-right" : "left-0 origin-top-left"
          } ${box ? "" : "invisible"}`}
        >
          <span className="font-hand text-[22px] leading-none font-bold text-coral">put it on your home screen</span>
          {way === "ios" ? (
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              <Step n={1}>
                Tap <ShareIcon size={18} className="mx-0.5 inline align-[-3px]" /> <strong>Share</strong> in the browser’s toolbar.
              </Step>
              <Step n={2}>
                Choose <strong>Add to Home Screen</strong>. You may need to scroll down a little.
              </Step>
              <Step n={3}>
                Tap <strong>Add</strong>. TwoDo opens from your home screen like any app.
              </Step>
            </ol>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              <Step n={1}>
                In Safari’s menu bar, choose <strong>File</strong>, then <strong>Add to Dock</strong>.
              </Step>
              <Step n={2}>
                Click <strong>Add</strong>. TwoDo opens from your Dock in its own window.
              </Step>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/** The steps box's width, and the space it keeps from the screen's edges, in px. */
const BOX_W = 290;
const EDGE = 12;

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5 leading-snug">
      <span className="grid size-6 flex-none place-items-center rounded-full bg-sun text-[13px] font-bold">{n}</span>
      <span>{children}</span>
    </li>
  );
}
