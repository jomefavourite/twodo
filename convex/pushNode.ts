"use node";

import { v } from "convex/values";
import webpush, { WebPushError } from "web-push";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { vKind } from "./push";

/**
 * Sends one push to every device of `to` that wants this kind. Devices the push service says are
 * gone (404 or 410) are forgotten. Set up by scripts/setup-push.mjs; see push.ts.
 */
export const send = internalAction({
  args: { to: v.id("users"), kind: vKind, title: v.string(), body: v.string(), tag: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const pub = process.env.VAPID_PUBLIC_KEY;
    const priv = process.env.VAPID_PRIVATE_KEY;
    if (!pub || !priv) return;
    // A web address of the app, so push services know who sends (Safari won't take a localhost one).
    webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "https://twodo.favouritejome.com", pub, priv);

    const subs = await ctx.runQuery(internal.push.targets, { userId: args.to, kind: args.kind });
    const payload = JSON.stringify({ title: args.title, body: args.body, tag: args.tag ?? `twodo-${args.kind}`, url: "/" });
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        } catch (e) {
          if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) {
            await ctx.runMutation(internal.push.drop, { endpoint: s.endpoint });
          } else {
            console.error("push failed", e instanceof WebPushError ? e.statusCode : e);
          }
        }
      }),
    );
  },
});
