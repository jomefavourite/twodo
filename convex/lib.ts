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

/**
 * Whether the caller may change a to-do (tick it, mark it missed, edit, move, reorder or delete it):
 * it is theirs, it is joint, or it is a step of a goal you share. Anyone on the board can add notes.
 */
export async function canChange(ctx: QueryCtx | MutationCtx, m: Member, task: Doc<"tasks">) {
  if (task.by === m.userId || task.joint) return true;
  if (!task.goalId) return false;
  return (await ctx.db.get("goals", task.goalId))?.by === "both";
}

/** Loads a to-do on the caller's board that they may change; throws NOT_YOURS for a partner's own. */
export async function changeable(ctx: MutationCtx, m: Member, id: Id<"tasks">) {
  const task = await own(ctx, m, "tasks", id);
  if (!(await canChange(ctx, m, task))) throw new ConvexError("NOT_YOURS");
  return task;
}

/** Loads a routine the caller may change: their own, or a joint one. */
export async function changeableRoutine(ctx: MutationCtx, m: Member, id: Id<"routines">) {
  const r = await own(ctx, m, "routines", id);
  if (r.by !== m.userId && !r.joint) throw new ConvexError("NOT_YOURS");
  return r;
}
