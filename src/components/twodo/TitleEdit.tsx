"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * A to-do's (or bucket-list item's) title as a field, opened from "Edit" in its menu. It grows with the text; Enter or
 * tapping away saves, Escape puts it back. An empty title is ignored, so the old one stays.
 */
export function TitleEdit({
  value,
  onSave,
  onClose,
  hint,
  label = "To-do",
  className = "",
}: {
  value: string;
  onSave: (title: string) => void;
  onClose: () => void;
  hint?: string;
  /** What the field is for, read out by screen readers. */
  label?: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  // Closing unmounts the field, which can blur it too; this keeps one close from saving twice.
  const closed = useRef(false);
  const close = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    if (save) onSave(text);
    onClose();
  };
  useEffect(() => {
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  return (
    <span className="flex flex-col gap-1">
      <textarea
        ref={ref}
        rows={1}
        value={text}
        maxLength={300}
        aria-label={label}
        enterKeyHint="done"
        onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            close(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            close(false);
          }
        }}
        onBlur={() => close(true)}
        className={`w-full resize-none overflow-hidden rounded-[10px] border-2 border-ink bg-white px-2 py-1 leading-snug font-bold outline-none focus-visible:shadow-[0_0_0_3px_rgba(255,107,74,0.35)] ${className}`}
      />
      {hint && <span className="text-[12px] font-bold text-muted">{hint}</span>}
    </span>
  );
}
