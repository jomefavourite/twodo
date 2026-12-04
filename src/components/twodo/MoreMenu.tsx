"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon } from "./icons";

/** The dropdown's width, in px (w-[240px] below). */
const MENU_W = 240;

export type MenuItem = {
  label: string;
  icon: ReactNode;
  run: () => void;
  danger?: boolean;
  /** For a choice of one: true on the chosen item, false on the rest (shows a tick). */
  checked?: boolean;
  /** Shown faded, for a choice that isn't available yet (its `run` explains why). */
  muted?: boolean;
};

/**
 * A "⋯" button that opens a small dropdown of labelled actions. While open it takes focus, the arrow
 * keys move between items, and Escape or a tap anywhere else closes it. `children` and
 * `triggerClassName` swap the "⋯" for any other button (such as an avatar); `align` picks the side
 * the dropdown lines up with (it switches sides if it would run off the screen). Items with `checked` make it a pick-one menu with a tick on the choice.
 */
export function MoreMenu({
  label,
  menuLabel,
  items,
  badge,
  children,
  triggerClassName = "icon-btn size-9 text-[18px] font-bold",
  align = "right",
}: {
  label: string;
  menuLabel: string;
  items: MenuItem[];
  badge?: number;
  children?: ReactNode;
  triggerClassName?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState(align);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const box = wrap.current;
    const list = () => Array.from(box?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? []);
    (box?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? list()[0])?.focus();
    const onDown = (e: PointerEvent) => {
      if (box && !box.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const els = list();
        const i = els.indexOf(document.activeElement as HTMLButtonElement);
        els[(i + (e.key === "ArrowDown" ? 1 : els.length - 1)) % els.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative flex-none">
      <button
        ref={trigger}
        type="button"
        className={triggerClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          // Open on the side asked for, unless the dropdown would run off the screen there.
          const r = trigger.current?.getBoundingClientRect();
          if (r) setSide(align === "right" ? (r.right < MENU_W + 8 ? "left" : "right") : r.left + MENU_W + 8 > window.innerWidth ? "right" : "left");
          setOpen((o) => !o);
        }}
      >
        {children ?? "⋯"}
        {badge ? <span className="badge">{badge}</span> : null}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={menuLabel}
          className={`animate-bounce-in absolute top-[calc(100%+8px)] z-30 flex w-[240px] flex-col ${side === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"} rounded-[18px] border-2 border-ink bg-white p-1.5 text-ink shadow-[0_14px_30px_-12px_rgba(27,26,46,0.4)]`}
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role={it.checked === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={it.checked}
              onClick={() => {
                setOpen(false);
                it.run();
              }}
              className={`flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[15px] font-bold outline-none ${
                it.danger ? "text-[#c2410c] hover:bg-blush focus-visible:bg-blush" : "text-ink hover:bg-butter focus-visible:bg-butter"
              } ${it.checked ? "bg-[#f6f4ee]" : ""} ${it.muted ? "opacity-50" : ""}`}
            >
              <span className="flex-none">{it.icon}</span>
              <span className="min-w-0 flex-1">{it.label}</span>
              {it.checked && <CheckIcon size={16} strokeWidth={3} className="flex-none" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
