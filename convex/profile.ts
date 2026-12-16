import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, type MutationCtx } from "./_generated/server";
import { clean, ZONE } from "./lib";

/** The longest name someone can choose, so it fits the header and the board. */
const NAME_MAX = 40;

/**
 * Sets the name the signed-in person goes by on their board, as their partner sees it. An empty
 * name goes back to the first name from their Google account.
 */
export const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const user = await me(ctx);
    const name = clean(args.name.replace(/\s+/g, " "), NAME_MAX);
    await ctx.db.patch("users", user._id, { displayName: name || undefined });
  },
});

/** The biggest photo kept; the app shrinks photos to a small square before uploading. */
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

async function me(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("NOT_SIGNED_IN");
  const user = await ctx.db.get("users", userId);
  if (!user) throw new ConvexError("NOT_SIGNED_IN");
  return user;
}

/** A one-time address the app uploads a new photo to, before `setPhoto` puts it on the profile. */
export const photoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await me(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Makes an uploaded file the signed-in person's photo, if it's an image of a sensible size, and
 * deletes the photo it replaces. Anything else is deleted and turned down with "bad" (not thrown:
 * a thrown error would undo the delete too, leaving the file behind).
 */
export const setPhoto = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const user = await me(ctx);
    const file = await ctx.db.system.get("_storage", storageId);
    if (!file) throw new ConvexError("NOT_FOUND");
    if (!file.contentType?.startsWith("image/") || file.size > PHOTO_MAX_BYTES) {
      await ctx.storage.delete(storageId);
      return "bad" as const;
    }
    if (user.photo && user.photo !== storageId) await ctx.storage.delete(user.photo);
    await ctx.db.patch("users", user._id, { photo: storageId });
    return "ok" as const;
  },
});

/** Takes the photo off the profile (and deletes it), so the initial shows again. */
export const removePhoto = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await me(ctx);
    if (!user.photo) return;
    await ctx.storage.delete(user.photo);
    await ctx.db.patch("users", user._id, { photo: undefined });
  },
});

/**
 * Keeps the caller's time zone in step with the device they're using, so reminders and the
 * calendar feed put their to-dos' times on the right hour. The app sends it each time it opens.
 */
export const setZone = mutation({
  args: { tz: v.string() },
  handler: async (ctx, args) => {
    const user = await me(ctx);
    if (ZONE.test(args.tz) && user.tz !== args.tz) await ctx.db.patch("users", user._id, { tz: args.tz });
  },
});
