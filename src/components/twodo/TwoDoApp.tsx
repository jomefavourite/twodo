"use client";

import type { ReactNode } from "react";
import { ConvexReactClient } from "convex/react";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { api } from "../../../convex/_generated/api";
import { useTwoDo } from "@/lib/twodo/useTwoDo";
import { AppContext } from "./appContext";
import { LandingV2 } from "./landing/LandingV2";
import { ChunkyTheme } from "./chunky/ChunkyTheme";
import { BoardSkeleton } from "./BoardSkeleton";

let convex: ConvexReactClient | undefined;
/** Created on first use in the browser, so importing this module on the server opens no connection. */
const convexClient = () => (convex ??= new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!));

/** The shared board, kept by the layout so it survives moving between pages. */
function Board({ children }: { children: ReactNode }) {
  const app = useTwoDo();
  // Still checking sign-in or fetching the board: the same frame the server drew, so nothing flashes.
  if (app.s.screen === "loading") return <BoardSkeleton />;
  // Signed out: the landing page, in one look for everyone, with sign-up buttons throughout.
  if (app.s.screen === "lock" && !app.signedIn) return <LandingV2 onSignIn={app.actions.signIn} error={app.s.lockError} />;

  return (
    <AppContext.Provider value={app}>
      <ChunkyTheme app={app}>{children}</ChunkyTheme>
    </AppContext.Provider>
  );
}

export default function TwoDoShell({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider
      client={convexClient()}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}
    >
      <Board>{children}</Board>
    </ConvexAuthProvider>
  );
}
