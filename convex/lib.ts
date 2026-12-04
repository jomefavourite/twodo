import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

/** How the client names people: from its own side, "me" is the caller and "pa" the partner. */
export const vWho = v.union(v.literal("me"), v.literal("pa"));
export const vOwnerArg = v.union(v.literal("me"), v.literal("pa"), v.literal("both"));

/** The signed-in caller and the board they are on. Throws for anyone else. */
export async function requireMember(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("NOT_SIGNED_IN");
  const user = await ctx.db.get("users", userId);
  if (!user?.boardId) throw new ConvexError("NO_BOARD");
  const board = await ctx.db.get("boards", user.boardId);
  if (!board || !board.members.includes(userId)) throw new ConvexError("NO_BOARD");
  return { userId, board, boardId: board._id };
}

export type Member = Awaited<ReturnType<typeof requireMember>>;

/** Turns the client's "me" / "pa" into a user id. */
export function resolveWho(m: Member, who: "me" | "pa"): Id<"users"> {
  if (who === "me") return m.userId;
  const partner = m.board.members.find((id) => id !== m.userId);
  if (!partner) throw new ConvexError("NO_PARTNER");
  return partner;
}

export function resolveOwner(m: Member, by: "me" | "pa" | "both"): Id<"users"> | "both" {
  return by === "both" ? "both" : resolveWho(m, by);
}

/** The person a win or step is credited to when its owner is "both": whoever acted. */
export const personFor = (m: Member, by: Id<"users"> | "both") => (by === "both" ? m.userId : by);

type BoardTable = "tasks" | "goals" | "bucket" | "habits" | "wins" | "routines";

/** Loads a document and checks it belongs to the caller's board. */
export async function own<T extends BoardTable>(ctx: QueryCtx | MutationCtx, m: Member, table: T, id: Id<T>) {
  const doc = (await ctx.db.get(table, id as never)) as Doc<T> | null;
  if (!doc || doc.boardId !== m.boardId) throw new ConvexError("NOT_FOUND");
  return doc;
}

export const clean = (text: string, max = 300) => text.trim().slice(0, max);

/** Removes the wins logged for a finished goal or bucket-list item. */
export async function dropWins(ctx: MutationCtx, boardId: Id<"boards">, match: { goalId?: Id<"goals">; bucketId?: Id<"bucket"> }) {
  const wins = await ctx.db.query("wins").withIndex("by_board", (q) => q.eq("boardId", boardId)).collect();
  for (const w of wins) {
    if ((match.goalId && w.goalId === match.goalId) || (match.bucketId && w.bucketId === match.bucketId)) {
      await ctx.db.delete("wins", w._id);
    }
  }
}
