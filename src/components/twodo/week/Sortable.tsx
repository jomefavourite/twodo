"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { GripIcon } from "../icons";

type Drag = { id: string; from: number; to: number; startY: number; dy: number; mids: number[]; shift: number };

/**
 * A list whose rows can be dragged into a new order by the grip handle each row is given: with a
 * mouse, a finger (the handle doesn't scroll the page), or the arrow keys once the handle has focus.
 * While dragging, the other rows slide out of the way; on drop `onReorder` gets every id in the new order.
 * With `canMove`, the list can only be sorted if every row can be moved (your partner's list isn't yours to order).
 */
export function SortableList<T extends { id: string; title: string }>({
  items,
  onReorder,
  render,
  className = "flex flex-col gap-2",
  canMove,
}: {
  items: T[];
  onReorder: (ids: string[]) => void;
  /** Draws one row; put `handle` where the grip should go. */
  render: (item: T, handle: ReactNode, dragging: boolean) => ReactNode;
  className?: string;
  canMove?: (item: T) => boolean;
}) {
  const rows = useRef(new Map<string, HTMLDivElement>());
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const [drag, setDrag] = useState<Drag | null>(null);
  // After a keyboard move the row is drawn in its new place; keep focus on its handle.
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    if (!refocus.current) return;
    handles.current.get(refocus.current)?.focus();
    refocus.current = null;
  });

  const ids = items.map((t) => t.id);
  // Nothing to drag with one row, or when some rows aren't yours to move.
  const sortable = items.length > 1 && (!canMove || items.every(canMove));
  const move = (from: number, to: number) => {
    if (from === to) return;
    const next = [...ids];
    const [id] = next.splice(from, 1);
    next.splice(to, 0, id);
    onReorder(next);
  };

  const start = (e: PointerEvent<HTMLButtonElement>, id: string, from: number) => {
    if (!sortable || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const boxes = ids.map((x) => rows.current.get(x)!.getBoundingClientRect());
    // How far a row moves to make room: the dragged row's height plus the gap between rows.
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    setDrag({
      id, from, to: from, startY: e.clientY, dy: 0,
      mids: boxes.map((b) => b.top + b.height / 2), shift: boxes[from].height + gap,
    });
  };

  const moveTo = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const mid = drag.mids[drag.from] + dy;
    // Its new place: after every other row whose middle it has passed.
    const to = drag.mids.filter((m, i) => i !== drag.from && m < mid).length;
    setDrag({ ...drag, dy, to });
  };

  const end = () => {
    if (!drag) return;
    setDrag(null);
    move(drag.from, drag.to);
  };

  const keys = (e: KeyboardEvent<HTMLButtonElement>, id: string, i: number) => {
    const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1;
    if (to < 0 || to >= items.length) return;
    e.preventDefault();
    refocus.current = id;
    move(i, to);
  };

  const offset = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -drag.shift;
    if (drag.to < drag.from && i >= drag.to && i < drag.from) return drag.shift;
    return 0;
  };

  if (items.length === 0) return null;
  return (
    <div className={className}>
      {items.map((t, i) => {
        const dragging = drag?.id === t.id;
        const handle = sortable && (
          <button
            ref={(el) => {
              if (el) handles.current.set(t.id, el);
              else handles.current.delete(t.id);
            }}
            type="button"
            aria-label={`Move ${t.title}. Use the up and down arrow keys.`}
            title="Drag to reorder"
            onPointerDown={(e) => start(e, t.id, i)}
            onPointerMove={moveTo}
            onPointerUp={end}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => keys(e, t.id, i)}
            className={`-ml-1.5 grid h-9 w-6 flex-none touch-none place-items-center rounded-[8px] text-muted select-none hover:text-ink focus-visible:text-ink ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <GripIcon size={16} />
          </button>
        );
        return (
          <div
            key={t.id}
            ref={(el) => {
              if (el) rows.current.set(t.id, el);
              else rows.current.delete(t.id);
            }}
            style={drag ? { transform: `translateY(${offset(i)}px)` } : undefined}
            className={`relative ${dragging ? "z-20 [&>*]:shadow-[0_14px_30px_-12px_rgba(27,26,46,0.45)]" : drag ? "transition-transform duration-150" : ""}`}
          >
            {render(t, handle, dragging)}
          </div>
        );
      })}
    </div>
  );
}
