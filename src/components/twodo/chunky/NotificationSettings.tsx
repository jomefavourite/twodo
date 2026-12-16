"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { currentSubscription, pushSupport, subscribeDevice, type PushSupport } from "@/lib/twodo/push";

/** How long before a timed to-do its reminder comes, in minutes (convex/reminders.ts LEADS). */
const LEADS = [
  [0, "At the time"],
  [5, "5 min"],
  [10, "10 min"],
  [15, "15 min"],
  [30, "30 min"],
  [60, "1 hr"],
] as const;

/**
 * Push notifications, in the profile: reminders before your timed to-dos, and news about your partner: turn them on or off for this device, and
 * pick which ones you get (they apply on every device you've turned them on). See convex/push.ts.
 */
export function NotificationSettings({ app }: { app: TwoDo }) {
  const settings = useQuery(api.push.settings, {});
  const subscribe = useMutation(api.push.subscribe);
  const unsubscribe = useMutation(api.push.unsubscribe);
  const setNotify = useMutation(api.push.setNotify).withOptimisticUpdate((st, a) => {
    const cur = st.getQuery(api.push.settings, {});
    if (cur) st.setQuery(api.push.settings, {}, { ...cur, notify: { ...cur.notify, [a.kind]: a.on } });
  });
  const setLead = useMutation(api.push.setLead).withOptimisticUpdate((st, a) => {
    const cur = st.getQuery(api.push.settings, {});
    if (cur) st.setQuery(api.push.settings, {}, { ...cur, lead: a.minutes });
  });
  const pa = app.people.pa.name;

  // The board only renders in the browser (TwoDoClient.tsx), so these can be read straight away.
  const [support] = useState<PushSupport>(pushSupport);
  const [blocked, setBlocked] = useState(() => support === "yes" && Notification.permission === "denied");
  // This device's subscription: undefined while it's being looked up.
  const [endpoint, setEndpoint] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    currentSubscription().then((sub) => setEndpoint(sub?.endpoint ?? null), () => setEndpoint(null));
  }, []);

  const on = !!endpoint && !!settings?.endpoints.includes(endpoint) && !blocked;

  const turnOn = async () => {
    if (!settings?.publicKey) return;
    setBusy(true);
    try {
      const sub = await subscribeDevice(settings.publicKey);
      if (sub === "denied") {
        setBlocked(Notification.permission === "denied");
        app.actions.say("Notifications weren't allowed");
        return;
      }
      await subscribe(sub);
      setEndpoint(sub.endpoint);
      app.actions.say("Notifications are on for this device");
    } catch {
      app.actions.say("Couldn't turn on notifications here");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await unsubscribe({ endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setEndpoint(null);
      app.actions.say("Notifications are off for this device");
    } catch {
      app.actions.say("Couldn't turn off notifications. Try again.");
    } finally {
      setBusy(false);
    }
  };

  let status: string;
  if (endpoint === undefined || settings === undefined) status = "Checking this device…";
  else if (support === "ios-install") status = "On iPhone and iPad, add TwoDo to your Home Screen first, then turn notifications on from here.";
  else if (support === "no") status = "This browser can't show notifications.";
  else if (!settings?.publicKey) status = "Notifications aren't set up on this server yet.";
  else if (blocked) status = "Notifications are blocked for TwoDo. Allow them in your browser's site settings, then come back.";
  else status = on ? "On for this device." : "Off for this device.";

  const canToggle = support === "yes" && !!settings?.publicKey && !blocked;

  return (
    <section aria-labelledby="notify-h" className="flex flex-col gap-3">
      <div>
        <span className="font-hand text-[20px] leading-none font-bold text-coral">on time, and in step with {pa}</span>
        <h2 id="notify-h" className="m-0 text-[24px] font-bold">Notifications</h2>
      </div>
      <div className="flex flex-col gap-3 rounded-[18px] border-2 border-line bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 min-w-0 flex-1 text-[15px] font-bold text-muted" role="status">{status}</p>
          {canToggle && (
            <button
              type="button"
              disabled={busy}
              onClick={on ? turnOff : turnOn}
              className={`rounded-full border-2 border-ink px-4 py-2 text-[14px] font-bold disabled:opacity-60 ${on ? "bg-white hover:bg-butter" : "bg-coral text-white hover:brightness-105"}`}
            >
              {busy ? "One moment…" : on ? "Turn off here" : "Turn on here"}
            </button>
          )}
        </div>
        {settings && (
          <div className="flex flex-col gap-1 border-t-2 border-line pt-2" role="group" aria-label="Which notifications you get">
            <Switch label="Before my to-dos with a time" on={settings.notify.remind} onChange={(v) => setNotify({ kind: "remind", on: v })} />
            {settings.notify.remind && (
              <div className="flex flex-wrap gap-1.5 px-1 pb-2" role="radiogroup" aria-label="How long before">
                {LEADS.map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={settings.lead === m}
                    onClick={() => setLead({ minutes: m })}
                    className="rounded-full border-2 border-line bg-white px-2.5 py-1 text-[13px] font-extrabold hover:border-ink aria-checked:border-ink aria-checked:bg-ink aria-checked:text-white"
                  >
                    {m ? `${label} before` : label}
                  </button>
                ))}
              </div>
            )}
            <Switch label={`When ${pa} adds a to-do`} on={settings.notify.added} onChange={(v) => setNotify({ kind: "added", on: v })} />
            <Switch label={`When ${pa} finishes a to-do`} on={settings.notify.done} onChange={(v) => setNotify({ kind: "done", on: v })} />
          </div>
        )}
      </div>
    </section>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-11 items-center justify-between gap-3 rounded-[12px] px-1 text-left text-[15px] font-bold hover:bg-[#f6f4ee]"
    >
      {label}
      <span aria-hidden="true" className={`relative h-7 w-12 flex-none rounded-full border-2 border-ink transition-colors ${on ? "bg-mint" : "bg-[#f3f1ea]"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full border-2 border-ink bg-white transition-[left] ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
