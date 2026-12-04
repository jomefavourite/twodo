/**
 * The "DONE!" rubber stamp that lands on a row when you tick it off. The row it sits in needs
 * `relative`; give the row `stamp-thud` at the same time for the little bump as it lands. It plays
 * once and fades by itself (timed to the celebration in useTwoDo), and holds still for reduced motion.
 */
export function Stamp({ on, label = "Done!" }: { on: boolean; label?: string }) {
  if (!on) return null;
  return (
    <span className="stamp" aria-hidden="true">
      {label}
    </span>
  );
}
