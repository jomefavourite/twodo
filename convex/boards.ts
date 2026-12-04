import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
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

/** The address of someone's uploaded photo, or "" when they haven't added one. */
async function photoUrl(ctx: QueryCtx, photo: Id<"_storage"> | undefined) {
  return photo ? ((await ctx.storage.getUrl(photo)) ?? "") : "";
}

/** Everything the signed-in person can see, or null when signed out. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (!user) return null;
    const me = { id: user._id, name: user.name ?? "", displayName: user.displayName ?? "", image: user.image ?? "", photo: await photoUrl(ctx, user.photo) };
    const board = user.boardId ? await ctx.db.get("boards", user.boardId) : null;
    if (!board || !board.members.includes(userId)) return { me, board: null };

    const boardId = board._id;
    const members = await Promise.all(
      board.members.map(async (id) => {
        const u = await ctx.db.get("users", id);
        return { id, name: u?.name ?? "", displayName: u?.displayName ?? "", image: u?.image ?? "", photo: await photoUrl(ctx, u?.photo) };
      }),
    );
    const [tasks, goals, bucket, wins, years, habits, reflections, routines] = await Promise.all([
      ctx.db.query("tasks").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("bucket").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("wins").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("years").withIndex("by_board_year", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("habits").withIndex("by_board_month_by", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("reflections").withIndex("by_board_year", (q) => q.eq("boardId", boardId)).collect(),
      ctx.db.query("routines").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect(),
    ]);
    return { me, board: { id: boardId, key: board.key, members }, tasks, goals, bucket, wins, years, habits, reflections, routines };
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

/**
 * Joins the board with this key. A board holds two people. Someone who made a board of their own
 * and is still alone on it can join their partner's instead; with `bring`, everything on their own
 * board moves across with them (see `moveBoard`) and the empty board is removed. "own" means the key
 * is for the board they're already on.
 */
export const join = mutation({
  args: { key: v.string(), bring: v.optional(v.boolean()) },
  returns: v.union(v.literal("ok"), v.literal("unknown"), v.literal("full"), v.literal("own")),
  handler: async (ctx, args) => {
    const user = await signedIn(ctx);
    const key = args.key.trim().toUpperCase().replace(/\s+/g, "");
    const board = await ctx.db.query("boards").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (!board) return "unknown";
    if (board.members.includes(user._id)) {
      if (user.boardId === board._id) return "own";
      await ctx.db.patch("users", user._id, { boardId: board._id });
      return "ok";
    }
    if (board.members.length >= 2) return "full";
    if (user.boardId) {
      const mine = await ctx.db.get("boards", user.boardId);
      const alone = !!mine && mine.members.length === 1 && mine.members[0] === user._id;
      if (alone && args.bring) {
        await moveBoard(ctx, mine._id, board._id);
        await ctx.db.delete("boards", mine._id);
      } else {
        await leaveBoard(ctx, user._id, user.boardId);
      }
    }
    await ctx.db.patch("boards", board._id, { members: [...board.members, user._id] });
    await ctx.db.patch("users", user._id, { boardId: board._id });
    return "ok";
  },
});

/**
 * Moves everything on one board onto another. Most things simply change board; goals go after the
 * ones already in each month, and a year's word and reflections are merged rather than overwritten.
 */
async function moveBoard(ctx: MutationCtx, from: Id<"boards">, to: Id<"boards">) {
  for (const table of ["tasks", "bucket", "wins", "routines"] as const) {
    const rows = await ctx.db.query(table).withIndex("by_board", (q) => q.eq("boardId", from)).collect();
    for (const row of rows) await ctx.db.patch(table, row._id, { boardId: to });
  }
  const habits = await ctx.db.query("habits").withIndex("by_board_month_by", (q) => q.eq("boardId", from)).collect();
  for (const h of habits) await ctx.db.patch("habits", h._id, { boardId: to });

  // Goals keep their order, after the ones already planned in that month.
  const theirs = await ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", to)).collect();
  const count: Record<string, number> = {};
  for (const g of theirs) count[g.month] = Math.max(count[g.month] ?? 0, g.priority);
  const goals = await ctx.db.query("goals").withIndex("by_board", (q) => q.eq("boardId", from)).collect();
  goals.sort((a, b) => (a.month === b.month ? a.priority - b.priority : a.month < b.month ? -1 : 1));
  for (const g of goals) {
    count[g.month] = (count[g.month] ?? 0) + 1;
    await ctx.db.patch("goals", g._id, { boardId: to, priority: count[g.month] });
  }

  // A year's word: theirs stays if they have one.
  const years = await ctx.db.query("years").withIndex("by_board_year", (q) => q.eq("boardId", from)).collect();
  for (const y of years) {
    const there = await ctx.db.query("years").withIndex("by_board_year", (q) => q.eq("boardId", to).eq("year", y.year)).unique();
    if (!there) await ctx.db.patch("years", y._id, { boardId: to });
    else {
      if (!there.word && y.word) await ctx.db.patch("years", there._id, { word: y.word });
      await ctx.db.delete("years", y._id);
    }
  }

  // Reflections: both sets of words are kept, filling empty slots first.
  const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join("\n\n");
  const fill = (a: string[], b: string[]) => {
    const out = [...a];
    for (const x of b.filter((t) => t.trim())) {
      const i = out.findIndex((t) => !t.trim());
      if (i >= 0) out[i] = x;
      else out.push(x);
    }
    return out;
  };
  const reflections = await ctx.db.query("reflections").withIndex("by_board_year", (q) => q.eq("boardId", from)).collect();
  for (const r of reflections) {
    const there = await ctx.db.query("reflections").withIndex("by_board_year", (q) => q.eq("boardId", to).eq("year", r.year)).unique();
    if (!there) await ctx.db.patch("reflections", r._id, { boardId: to });
    else {
      await ctx.db.patch("reflections", there._id, {
        lessons: join(there.lessons, r.lessons),
        grateful: fill(there.grateful, r.grateful),
        grown: fill(there.grown, r.grown),
        carry: join(there.carry, r.carry),
      });
      await ctx.db.delete("reflections", r._id);
    }
  }
}
