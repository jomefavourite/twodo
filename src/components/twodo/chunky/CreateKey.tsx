import { ACCENT } from "@/lib/twodo/data";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { BackIcon, CopyIcon, SparkIcon } from "../icons";

export function CreateKey({ app }: { app: TwoDo }) {
  const { s, patch, actions, people } = app;

  return (
    <main className="mx-auto mt-2 max-w-[580px] sm:mt-6">
      <div className="card flex flex-col gap-5 px-5 pt-5 pb-6 sm:px-8 sm:pt-7 sm:pb-8">
        <button className="icon-btn -ml-2" onClick={() => patch({ screen: "lock" })} aria-label="Back to the lock screen">
          <BackIcon />
        </button>
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-[30px] leading-[1.05] font-bold sm:text-[38px]">Make a key for two</h1>
          <p className="m-0 text-[17px] leading-normal text-muted">
            One key, one board, two holders. Share it with your accountability partner. Once they&apos;ve joined, it
            stops working for anyone else.
          </p>
        </div>

        {!s.newKey ? (
          <button className="btn w-full text-[19px]" style={{ background: ACCENT }} onClick={actions.generate}>
            <SparkIcon size={22} />
            Generate our key
          </button>
        ) : (
          <div className="flex animate-bounce-in flex-col gap-4">
            <div className="flex flex-col items-center gap-3.5 rounded-[20px] border-3 border-dashed border-ink bg-butter px-[18px] py-[22px]">
              <span className="text-sm font-extrabold tracking-[1.5px] text-muted uppercase">Your shared key</span>
              <span className="text-center font-display text-[24px] font-bold tracking-[1.5px] break-all sm:text-[34px] sm:tracking-[3px]">{s.newKey}</span>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button className="btn min-h-[46px]" onClick={actions.copyKey}>
                  <CopyIcon size={20} />
                  {s.copied ? "Copied!" : "Copy key"}
                </button>
                {s.holders < 2 && <button className="btn min-h-[46px]" onClick={actions.generate}>Shuffle</button>}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-[15px] font-extrabold">Key holders · {s.holders} of 2</span>
              <div className="flex items-center gap-3 rounded-[18px] border-3 border-ink px-3.5 py-3">
                <span className="av">{people.me.initial}</span>
                <span className="flex-1 font-bold">{people.me.name}</span>
                <span className="rounded-full border-2 border-ink bg-mint px-3 py-1 text-[13px] font-extrabold">Holding</span>
              </div>
              {s.holders >= 2 ? (
                <div className="flex items-center gap-3 rounded-[18px] border-3 border-ink px-3.5 py-3">
                  <span className="av pa">{people.pa.initial}</span>
                  <span className="flex-1 font-bold">{people.pa.name}</span>
                  <span className="rounded-full border-2 border-ink bg-mint px-3 py-1 text-[13px] font-extrabold">Joined</span>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-[18px] border-3 border-dashed border-ink px-3.5 py-3">
                  <span className="av waiting">?</span>
                  <span className="flex-1 font-bold">Your partner</span>
                  <span className="rounded-full border-2 border-dashed border-ink bg-white px-3 py-1 text-[13px] font-extrabold">Waiting for them</span>
                </div>
              )}
              <p className="m-0 text-sm leading-normal text-muted">
                {s.holders >= 2
                  ? `${people.pa.name} is in. The board is sealed to the two of you.`
                  : "There's no third slot. When your partner signs in and enters this key, the board seals to the two of you."}
              </p>
            </div>

            <button className="btn w-full text-[19px]" style={{ background: ACCENT }} onClick={() => patch({ screen: "app" })}>
              Open our board
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
