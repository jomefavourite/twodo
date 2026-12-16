import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Member } from "./lib";
import { DEFAULT_LEAD, LEADS } from "./reminders";

/*
 * Push notifications: to your partner when you add a to-do and when you finish one, and to you
 * before your timed to-dos (reminders.ts). Each device
 * that turned them on (in the profile) is a `pushSubs` row; which kinds someone wants is on their
 * user. Sending happens in pushNode.ts (it needs Node for web-push), scheduled from the mutation
 * that made the change. Nothing is sent until the VAPID keys are set on the deployment
 * (scripts/setup-push.mjs).
 */

export type PushKind = "added" | "done";
export const vKind = v.union(v.literal("added"), v.literal("done"), v.literal("remind"));
const ALL = { added: true, done: true, remind: true };

async function signedIn(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("NOT_SIGNED_IN");
  const user = await ctx.db.get("users", userId);
  if (!user) throw new ConvexError("NOT_SIGNED_IN");
  return user;
}

/**
 * What the profile needs: the key a browser subscribes with (null until push is set up), which
 * kinds you get, and the devices you get them on (so the app can tell whether this one is one).
 */
export const settings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get("users", userId) : null;
    if (!user) return null;
    const subs = await ctx.db.query("pushSubs").withIndex("by_user", (q) => q.eq("userId", user._id)).collect();
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY ?? null,
      notify: { ...ALL, ...user.notify },
      lead: user.remindLead ?? DEFAULT_LEAD,
      endpoints: subs.map((s) => s.endpoint),
    };
  },
});

/** Saves this device's push subscription for the caller (moving it over if someone else had it). */
export const subscribe = mutation({
  args: { endpoint: v.string(), p256dh: v.string(), auth: v.string() },
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    if (!args.endpoint.startsWith("https://")) throw new ConvexError("BAD_SUBSCRIPTION");
    const have = await ctx.db.query("pushSubs").withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint)).unique();
    if (have) await ctx.db.patch("pushSubs", have._id, { userId: user._id, p256dh: args.p256dh, auth: args.auth });
    else await ctx.db.insert("pushSubs", { userId: user._id, ...args });
  },
});

/** Stops pushes to one of the caller's devices. */
export const unsubscribe = mutation({
  args: { endpoint: v.string() },
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    const have = await ctx.db.query("pushSubs").withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint)).unique();
    if (have && have.userId === user._id) await ctx.db.delete("pushSubs", have._id);
  },
});

/** Turns one kind of push on or off, on all of the caller's devices. */
export const setNotify = mutation({
  args: { kind: vKind, on: v.boolean() },
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    const notify = { ...ALL, ...user.notify, [args.kind]: args.on };
    await ctx.db.patch("users", user._id, { notify });
  },
});

/** How many minutes before a timed to-do the caller's reminders come. */
export const setLead = mutation({
  args: { minutes: v.number() },
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    if (!(LEADS as readonly number[]).includes(args.minutes)) throw new ConvexError("BAD_LEAD");
    await ctx.db.patch("users", user._id, { remindLead: args.minutes });
  },
});

/** The devices to push `kind` to for `userId`: none if they turned that kind off. */
export const targets = internalQuery({
  args: { userId: v.id("users"), kind: vKind },
  handler: async (ctx, args) => {
    const user = await ctx.db.get("users", args.userId);
    if (!user || user.notify?.[args.kind] === false) return [];
    return await ctx.db.query("pushSubs").withIndex("by_user", (q) => q.eq("userId", args.userId)).collect();
  },
});

/** Forgets a device whose subscription the push service says is gone. */
export const drop = internalMutation({
  args: { endpoint: v.string() },
  handler: async (ctx, args) => {
    const have = await ctx.db.query("pushSubs").withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint)).unique();
    if (have) await ctx.db.delete("pushSubs", have._id);
  },
});

/**
 * Tells the caller's partner that the caller added or finished `title`. Does nothing when there's no
 * partner yet or push isn't set up on this deployment.
 */
export async function notifyPartner(ctx: MutationCtx, m: Member, kind: PushKind, title: string, joint = false) {
  const partner = m.board.members.find((id) => id !== m.userId);
  if (!partner || !process.env.VAPID_PRIVATE_KEY) return;
  const me = await ctx.db.get("users", m.userId);
  const name = me?.displayName || me?.name?.trim().split(/\s+/)[0] || "Your partner";
  const what = joint ? "a joint to-do" : "a to-do";
  await ctx.scheduler.runAfter(0, internal.pushNode.send, {
    to: partner,
    kind,
    title: kind === "added" ? `${name} added ${what}` : `${name} finished ${what}`,
    body: kind === "done" ? `✓ ${title}` : title,
  });
}
