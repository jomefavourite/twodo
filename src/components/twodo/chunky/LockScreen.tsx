import { ACCENT } from "@/lib/twodo/data";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { BigLockIcon, KeyIcon } from "../icons";
import { GoogleG, SignedInAs } from "../shared";

export function LockScreen({ app }: { app: TwoDo }) {
  const { s, patch, actions } = app;

  return (
    <main className="mx-auto mt-4 flex sm:mt-10 max-w-[480px] flex-col gap-5">
      {/* Re-keying on each failed attempt replays the shake. */}
      <div
        key={s.shakeN}
        className={`card flex flex-col items-center gap-[18px] px-5 pt-8 pb-6 text-center sm:px-8 sm:pt-10 sm:pb-8 ${s.lockError ? "animate-shake" : ""}`}
      >
        <div className="grid size-28 -rotate-6 place-items-center rounded-[34px] border-3 border-ink bg-sun shadow-[4px_4px_0_var(--color-ink)]">
          <BigLockIcon className="text-ink" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-[44px] leading-none font-bold tracking-[-0.5px]">TwoDo</h1>
          <p className="m-0 text-[17px] leading-normal text-muted">
            {app.signedIn
              ? "Enter your partner's key to join their board, or make a new one."
              : "A board for two. Sign in, then share one key with your partner."}
          </p>
        </div>
        {!app.signedIn ? (
          <div className="flex w-full flex-col gap-2">
            <button className="btn w-full bg-white text-[19px]" onClick={actions.signIn}>
              <GoogleG />
              Sign in with Google
            </button>
            {s.lockError && (
              <p role="alert" className="mt-0.5 mb-0 rounded-[14px] border-2 border-ink bg-blush px-3.5 py-2.5 text-[15px] leading-[1.4] font-bold">
                {s.lockError}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="flex w-full flex-col gap-2 text-left">
              <label htmlFor="key-in" className="text-[15px] font-extrabold">
                Your shared key
              </label>
              <input
                id="key-in"
                className="field text-center font-display text-[19px] tracking-[1px] uppercase sm:text-[22px] sm:tracking-[2px]"
                value={s.keyInput}
                onChange={(e) => patch({ keyInput: e.target.value, lockError: "" })}
                onKeyDown={(e) => e.key === "Enter" && actions.unlock()}
                placeholder="WORD-0000-WORD"
                autoComplete="off"
                spellCheck={false}
              />
              {s.lockError && (
                <p role="alert" className="mt-0.5 mb-0 rounded-[14px] border-2 border-ink bg-blush px-3.5 py-2.5 text-[15px] leading-[1.4] font-bold">
                  {s.lockError}
                </p>
              )}
            </div>
            <button className="btn w-full text-[19px]" style={{ background: ACCENT }} onClick={actions.unlock}>
              <KeyIcon size={22} />
              Join our board
            </button>
            <div className="flex w-full items-center gap-3 text-sm font-bold text-muted">
              <span className="h-[3px] flex-1 rounded-[3px] bg-line" />
              or
              <span className="h-[3px] flex-1 rounded-[3px] bg-line" />
            </div>
            <button className="btn w-full" onClick={() => patch({ screen: "create", lockError: "" })}>
              Create a new key for two
            </button>
            <SignedInAs app={app} className="text-muted" />
          </>
        )}
      </div>

      <div className="rounded-[18px] border-[2.5px] border-dashed border-ink bg-white/90 px-[18px] py-3.5 text-sm leading-normal">
        <strong>How it works:</strong> you both sign in with Google. One of you creates the board and shares its key; the
        other types it here. A board holds two people, so nobody else can get in.
      </div>
    </main>
  );
}
