import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { ArchiveIcon, CheckIcon } from "../icons";

export function ArchiveView({ app }: { app: TwoDo }) {
  const { archive, people, actions } = app;
  return (
    <section className="card flex w-full flex-col gap-[18px] p-5 sm:p-7" aria-labelledby="arch-h">
      <div className="flex items-center gap-3.5">
        <div className="grid size-[60px] flex-none -rotate-[5deg] place-items-center rounded-[18px] border-3 border-ink bg-mint">
          <ArchiveIcon className="text-ink" />
        </div>
        <div>
          <h2 id="arch-h" className="m-0 font-display text-[26px] font-bold sm:text-[32px]">The done pile</h2>
          <p className="mt-0.5 mb-0 font-bold text-muted">{archive.length} to-dos finished between you two</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {archive.map((t) => {
          const who = people[t.by];
          return (
            <div key={t.id} className="flex items-center gap-2.5 rounded-[18px] border-3 border-ink bg-cream py-2.5 pr-2.5 pl-3 sm:gap-3.5 sm:pl-3.5">
              <span className="grid size-9 flex-none place-items-center rounded-full border-3 border-ink bg-mint">
                <CheckIcon size={18} strokeWidth={3.6} className="text-ink" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-extrabold">{t.title}</span>
                <span className="text-sm font-bold text-muted">
                  Done {t.doneOn} by {who.name}
                </span>
              </span>
              <span className={`av max-sm:hidden ${t.by === "pa" ? "pa" : ""}`}>{who.initial}</span>
              <button className="btn min-h-11 flex-none px-3.5 text-[15px] sm:px-4" onClick={() => actions.setDay(t.id, null)}>
                Restore
              </button>
            </div>
          );
        })}
        {archive.length === 0 && (
          <p className="m-0 rounded-[18px] border-[2.5px] border-dashed border-ink p-6 text-center font-bold">
            Nothing here yet. Tick something off and it lands here.
          </p>
        )}
      </div>
    </section>
  );
}
