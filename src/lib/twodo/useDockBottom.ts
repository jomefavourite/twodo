"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Keeps a `position: fixed` bar on the bottom edge of what is actually on screen, and returns
 * nothing. On iPhones a plain `bottom: 0` bar goes wrong: with the keyboard open it hides behind the
 * keyboard, and after the keyboard or Safari's toolbar changes size it can be left floating mid-screen.
 * So the bar is placed from the visual viewport (the part of the page you can see) instead, and moved
 * whenever that changes. Without visualViewport the bar's own `bottom: 0` still applies.
 * While the keyboard is up, the bar gets `data-keyboard`, so it can drop the room it keeps for the home bar.
 */
export function useDockBottom(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!el || !vv) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      // The keyboard (or anything else) covering the bottom of the layout viewport.
      const covered = window.innerHeight - (vv.offsetTop + vv.height);
      el.toggleAttribute("data-keyboard", covered > 80);
      el.style.top = "0px";
      el.style.bottom = "auto";
      el.style.transform = `translate3d(0, ${Math.round(vv.offsetTop + vv.height - el.offsetHeight)}px, 0)`;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    vv.addEventListener("resize", queue);
    vv.addEventListener("scroll", queue);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    const size = new ResizeObserver(queue);
    size.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", queue);
      vv.removeEventListener("scroll", queue);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      size.disconnect();
    };
  }, [ref]);
}
