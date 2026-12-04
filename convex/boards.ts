import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

const WORDS = [
  "SUNNY", "MANGO", "PEACH", "KITE", "COMET", "MAPLE", "OTTER",
  "BERRY", "PIXEL", "TULIP", "LEMON", "CLOUD", "FERN", "BISCUIT",
];

const pick = () => WORDS[Math.floor(Math.random() * WORDS.length)];

/** A fresh, unused key like SUNNY-4821-MANGO. */
async function newKey(ctx: MutationCtx) {
  for (;;) {
    const a = pick();
    let b = pick();
    while (b === a) b = pick();
    const key = `${a}-${Math.floor(1000 + Math.random() * 9000)}-${b}`;
    const taken = await ctx.db.query("boards").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (!taken) return key;
  }
}

async function signedIn(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("NOT_SIGNED_IN");
  const user = await ctx.db.get("users", userId);
  if (!user) throw new ConvexError("NOT_SIGNED_IN");
  return user;
}

/** Takes someone off the board they are on. A board nobody holds any more is left as it is. */
async function leaveBoard(ctx: MutationCtx, userId: Id<"users">, boardId: Id<"boards">) {
  const board = await ctx.db.get("boards", boardId);
  if (board) await ctx.db.patch("boards", boardId, { members: board.members.filter((id) => id !== userId) });
}

/** Everything the signed-in person can see, or null when signed out. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (!user) return null;
    const me = { id: user._id, name: user.name ?? "", image: user.image ?? "" };
    const board = user.boardId ? await ctx.db.get("boards", user.boardId) : null;
    if (!board || !board.members.includes(userId)) return { me, board: null };

    const boardId = board._id;
    const members = await Promise.all(
      board.members.map(async (id) => {
        const u = await ctx.db.get("users", id);
        return { id, name: u?.name ?? "", image: u?.image ?? "" };
      }),
    );
    const [tasks, goals, bucket, wins, years, habits, reflections] = await Promise.all([
      ctx.db.query("tasks").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("bucket").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("wins").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("years").withIndex("by_board_year", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("habits").withIndex("by_board_month_by", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("reflections").withIndex("by_board_year", (q) => q.eq("boardId", boardId)).collect(),
    ]);
    return { me, board: { id: boardId, key: board.key, members }, tasks, goals, bucket, wins, years, habits, reflections };
  },
});

/** Starts a new board for the caller and returns its key. */
export const create = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const user = await signedIn(ctx);
    if (user.boardId) {
      const current = await ctx.db.get("boards", user.boardId);
      // Still alone on a board: hand back that key rather than making another board.
      if (current && current.members.length === 1 && current.members[0] === user._id) return current.key;
      await leaveBoard(ctx, user._id, user.boardId);
    }
    const key = await newKey(ctx);
    const boardId = await ctx.db.insert("boards", { key, members: [user._id] });
    await ctx.db.patch("users", user._id, { boardId });
    return key;
  },
});

/** A new key for a board nobody else has joined yet. */
export const reroll = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const user = await signedIn(ctx);
    const board = user.boardId ? await ctx.db.get("boards", user.boardId) : null;
    if (!board) throw new ConvexError("NO_BOARD");
    if (board.members.length > 1) return board.key;
    const key = await newKey(ctx);
    await ctx.db.patch("boards", board._id, { key });
    return key;
  },
});

/** Joins the board with this key. A board holds two people. */
export const join = mutation({
  args: { key: v.string() },
  returns: v.union(v.literal("ok"), v.literal("unknown"), v.literal("full")),
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    const key = args.key.trim().toUpperCase().replace(/\s+/g, "");
    const board = await ctx.db.query("boards").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (!board) return "unknown";
    if (board.members.includes(user._id)) {
      await ctx.db.patch("users", user._id, { boardId: board._id });
      return "ok";
    }
    if (board.members.length >= 2) return "full";
    if (user.boardId) await leaveBoard(ctx, user._id, user.boardId);
    await ctx.db.patch("boards", board._id, { members: [...board.members, user._id] });
    await ctx.db.patch("users", user._id, { boardId: board._id });
    return "ok";
  },
});
