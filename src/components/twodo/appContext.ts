"use client";

import { createContext } from "react";
import type { TwoDo } from "@/lib/twodo/useTwoDo";

/** The board, provided by the layout's shell. Null until the browser-only shell has loaded. */
export const AppContext = createContext<TwoDo | null>(null);
