"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import TwoDoShell from "./TwoDoApp";

const noop = () => () => {};

/**
 * The board and its sign-in live in the browser (Convex client, localStorage), so the server renders
 * a blank placeholder and the browser swaps in the board right after hydration. The page is still
 * rendered on the server (it draws nothing until the board exists), so Next can check that moving
 * between pages is instant.
 */
export function TwoDoClient({ children }: { children: ReactNode }) {
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  return inBrowser ? <TwoDoShell>{children}</TwoDoShell> : <div className="min-h-screen">{children}</div>;
}
