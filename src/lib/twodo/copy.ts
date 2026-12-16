type CelebrateInput = {
  /** Running count of celebrations, used to rotate praise lines. */
  n: number;
  /** True when this tick finished every task planned for today. */
  cleared: boolean;
  streak: number;
};

const pick = (list: string[], n: number) => list[n % list.length];
const rewardLine = (reward?: string) => (reward ? ` Reward unlocked: ${reward}.` : "");

/** The board's messages: errors on the key screen, toasts and the little status lines. */
export const copy = {
  lockErrors: {
    empty: "Type the key you and your partner share.",
    full: "This key already has two holders. A TwoDo key only ever opens for two people.",
    unknown: "That key doesn't open any board. Double-check it with your partner.",
    own: "That's the key to your own board. Ask your partner for theirs.",
  },
  planned: (day: string) => `Planned for ${day}`,
  unplannedLogged: "Logged. That counts too.",
  holdersLine: (h: number, pa: string) => (h >= 2 ? "2 of 2 holders · sealed" : `1 of 2 · waiting on ${pa}`),
  streakHint: (cleared: boolean, left: number) =>
    cleared ? "Today's done. Streak safe, go rest." : `${left} left today to keep the streak alive.`,
  celebrate: ({ n, cleared, streak }: CelebrateInput) =>
    cleared
      ? `Day cleared! Streak is now ${streak + 1} days.`
      : pick(["Nice one!", "Boom. Done.", "Look at you go!", "One less thing!", "Ticked off!", "Your partner will be proud."], n),
  /** How long the "DONE!" stamp stays on a ticked row, in ms (its animation in globals.css matches). */
  burstMs: 1300,
  goalDone: (title: string, reward?: string) => `Goal done: ${title}!${rewardLine(reward)}`,
};
