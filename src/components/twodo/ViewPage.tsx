"use client";

import { useContext } from "react";
import type { View } from "@/lib/twodo/useTwoDo";
import { AppContext } from "./appContext";
import { chunkyViews } from "./chunky/ChunkyTheme";

/** A page of the board. Renders nothing until the board has loaded. */
export function ViewPage({ view }: { view: View }) {
  const app = useContext(AppContext);
  if (!app) return null;
  return chunkyViews[view](app);
}
