/** Each page of the board and its URL. The URL is the source of truth for which page shows. */
export type View = "week" | "goals" | "archive" | "profile";
export type GoalTab = "year" | "month" | "wins" | "reflect" | "summary";

export const VIEW_PATH: Record<View, string> = {
  week: "/",
  goals: "/goals",
  archive: "/archive",
  profile: "/profile",
};

export const GOAL_PATH: Record<GoalTab, string> = {
  month: "/goals",
  year: "/goals/year",
  wins: "/goals/wins",
  reflect: "/goals/reflect",
  summary: "/goals/summary",
};

export function viewOf(path: string): View {
  if (path.startsWith("/goals")) return "goals";
  if (path.startsWith("/archive")) return "archive";
  if (path.startsWith("/profile")) return "profile";
  return "week";
}

export function goalTabOf(path: string): GoalTab {
  const tab = (Object.keys(GOAL_PATH) as GoalTab[]).find((t) => t !== "month" && path.startsWith(GOAL_PATH[t]));
  return tab ?? "month";
}
