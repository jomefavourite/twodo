import { v } from "convex/values";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { internalMutation } from "./_generated/server";

const vMethod = v.object({ name: v.literal("google"), profile: vGoogleProfile });

export const createUserGoogle = internalMutation({
  args: { method: vMethod },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) => {
    return await ctx.db.insert("users", { name: profile.name, email: profile.email, image: profile.picture });
  },
});

/** Keeps the name and photo in step with the Google account on every sign-in. */
export const syncGoogleProfile = internalMutation({
  args: { method: vMethod, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { method: { profile }, userId }) => {
    await ctx.db.patch("users", userId, { name: profile.name, email: profile.email, image: profile.picture });
    return null;
  },
});
