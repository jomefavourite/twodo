"use client";

import type { Who } from "@/lib/twodo/data";

/** Whose things to show: everyone's, yours or your partner's. */
export type WhoShown = "all" | Who;

/**
 * A row of chips to narrow a list to yours or your partner's, each with how many there are. The
 * chosen chip is ink.
 */
export function WhoFilter({
  value,
  onChange,
  counts,
  partner,
  label,
}: {
  value: WhoShown;
  onChange: (v: WhoShown) => void;
  counts: Record<WhoShown, number>;
  partner: string;
  label: string;
}) {
  const name = (f: WhoShown) => (f === "all" ? "Everyone" : f === "me" ? "You" : partner);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {(["all", "me", "pa"] as const).map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={value === f}
          onClick={() => onChange(f)}
          className="flex max-w-full items-center gap-1.5 rounded-full border-2 border-transparent bg-white px-3 py-1 text-[13px] font-bold text-ink hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
        >
          <span className="truncate">{name(f)}</span>
          <span className="opacity-70">{counts[f]}</span>
        </button>
      ))}
    </div>
  );
}
