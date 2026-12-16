import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { zonedToUtc } from "./ics";
import { plusDays } from "./routines";

/*
 * Reminders before timed to-dos, as push notifications on every device someone turned them on
 * (see push.ts). A cron (crons.ts) runs `tick` every minute: each to-do with a time that isn't done
 * gets one push per person it belongs to (both of you for a joint one), `remindLead` minutes before
 * it starts. The time is read in the clock of the one who planned it (their `tz`).
 */

/** The choices for how long before a to-do its reminder comes, in minutes. */
export const LEADS = [0, 5, 10, 15, 30, 60] as const;
export const DEFAULT_LEAD = 10;
/** A reminder this late (the to-do was timed for a moment already gone, or sending was held up) is skipped. */
const LATE = 15 * 60_000;

/** "9:30 AM" from "09:30". */
export function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "30 min", "1 hr", "1 hr 30 min". */
function span(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** What the reminder says: the to-do, then when it starts and for how long. `left` is minutes until it starts. */
export function reminderText(t: { title: string; time: string; minutes?: number; joint?: boolean }, left: number) {
  const parts = [left ? `In ${span(left)}` : "Starting now", clock(t.time)];
  if (t.minutes) parts.push(`for ${span(t.minutes)}`);
  if (t.joint) parts.push("joint");
  return { title: `⏰ ${t.title}`, body: parts.join(" · ") };
}

export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (!process.env.VAPID_PRIVATE_KEY) return;
    const now = Date.now();
    const today = new Date(now).toISOString().slice(0, 10);

    const users = new Map<Id<"users">, Doc<"users"> | null>();
    const user = async (id: Id<"users">) => {
      if (!users.has(id)) users.set(id, await ctx.db.get("users", id));
      return users.get(id) ?? null;
    };

    // Every time zone's today is within a day of UTC's.
    for (const day of [plusDays(today, -1), today, plusDays(today, 1)]) {
      const tasks = await ctx.db
        .query("tasks")
        .withIndex("by_day_time", (q) => q.eq("day", day).gte("time", "00:00"))
        .collect();
      for (const t of tasks) {
        if (t.done || t.missed || !t.time) continue;
        const tz = (await user(t.by))?.tz;
        const start = tz ? zonedToUtc(day, t.time, tz)?.getTime() : undefined;
        if (start === undefined || start < now - LATE) continue;

        const at = `${day} ${t.time}`;
        const sent = t.reminded?.at === at ? t.reminded.to : [];
        let people: Id<"users">[] = [t.by];
        if (t.joint) people = (await ctx.db.get("boards", t.boardId))?.members ?? people;

        const fresh: Id<"users">[] = [];
        for (const id of people) {
          if (sent.includes(id)) continue;
          const u = await user(id);
          if (!u || u.notify?.remind === false) continue;
          const lead = u.remindLead ?? DEFAULT_LEAD;
          const due = start - lead * 60_000;
          if (now < due || now - due > LATE) continue;
          fresh.push(id);
          const text = reminderText({ title: t.title, time: t.time, minutes: t.minutes, joint: t.joint }, Math.max(0, Math.round((start - now) / 60_000)));
          await ctx.scheduler.runAfter(0, internal.pushNode.send, { to: id, kind: "remind", ...text, tag: `twodo-remind-${t._id}` });
        }
        if (fresh.length) await ctx.db.patch("tasks", t._id, { reminded: { at, to: [...sent, ...fresh] } });
      }
    }
  },
});
