import { isLoaded, type Loaded } from "./sync";

/*
 * The last board this browser saw, kept so opening TwoDo can draw it at once instead of waiting
 * for the connection and sign-in (well over a second on a slow network). The live board replaces it
 * as soon as it arrives.
 *
 * It is only used for the sign-in it was saved under: Convex Auth's access token names the session
 * (`sub`), so a new sign-in, by anyone, starts without it. Signing out, or the server saying there's
 * no one signed in or no board, deletes it. Dev and prod keep separate copies, like their sign-ins.
 */

const VERSION = 1;
/** The deployment's address with non-alphanumerics stripped, as Convex Auth names its own keys. */
const ns = () => (process.env.NEXT_PUBLIC_CONVEX_URL ?? "").replace(/[^a-zA-Z0-9]/g, "");
const KEY = () => `twodo-board-cache_${ns()}`;

type Saved = { v: number; session: string; data: Loaded };

/** The board read at startup, for optimistic updates made before the live board arrives. */
let memory: Loaded | null = null;

/** The session this browser is signed in with, or null when it holds no sign-in. */
function sessionId(): string | null {
  try {
    if (!localStorage.getItem(`__convexAuthRefreshToken_${ns()}`)) return null;
    const jwt = localStorage.getItem(`__convexAuthJWT_${ns()}`);
    const part = jwt?.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

/** The saved board, if there is one for the session this browser is signed in with. */
export function readBoardCache(): Loaded | null {
  try {
    // Back from Google with a new sign-in: the old one's token may still be stored until it's redeemed.
    if (new URLSearchParams(location.search).has("code")) {
      clearBoardCache();
      return null;
    }
    const raw = localStorage.getItem(KEY());
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    const session = sessionId();
    if (saved.v !== VERSION || !session || saved.session !== session || !isLoaded(saved.data)) {
      clearBoardCache();
      return null;
    }
    memory = saved.data;
    return saved.data;
  } catch {
    clearBoardCache();
    return null;
  }
}

export function writeBoardCache(data: Loaded) {
  const session = sessionId();
  if (!session) return;
  try {
    localStorage.setItem(KEY(), JSON.stringify({ v: VERSION, session, data } satisfies Saved));
  } catch {
    // Storage full or blocked: the board still works, it just won't open instantly next time.
  }
}

export function clearBoardCache() {
  memory = null;
  try {
    localStorage.removeItem(KEY());
  } catch {}
}

/** The board read at startup, until the live one arrives (see `edit` in sync.ts). */
export const cachedBoard = () => memory;
