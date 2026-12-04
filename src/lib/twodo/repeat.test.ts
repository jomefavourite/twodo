import { describe, expect, test } from "vitest";
import { parseRepeat, repeatLabel, repeatPhrase, weekdayIndex } from "./repeat";

describe("repeat", () => {
  test("labels", () => {
    expect(repeatLabel([6, 0, 1, 2, 3, 4, 5])).toBe("Every day");
    expect(repeatLabel([0, 1, 2, 3, 4])).toBe("Weekdays");
    expect(repeatLabel([6, 5])).toBe("Weekends");
    expect(repeatLabel([2])).toBe("Every Wednesday");
    expect(repeatLabel([4, 0, 2])).toBe("Mon, Wed, Fri");
    expect([[0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4], [2], [0, 2]].map(repeatPhrase)).toEqual(["every day", "on weekdays", "every Wednesday", "on Mon, Wed"]);
  });

  test("spots a repeat at the end of what's typed and keeps the rest as the title", () => {
    expect(parseRepeat("Read every day")).toEqual({ days: [0, 1, 2, 3, 4, 5, 6], title: "Read" });
    expect(parseRepeat("Read for 20 minutes daily")).toEqual({ days: [0, 1, 2, 3, 4, 5, 6], title: "Read for 20 minutes" });
    expect(parseRepeat("Stand-up every weekday")).toEqual({ days: [0, 1, 2, 3, 4], title: "Stand-up" });
    expect(parseRepeat("Long walk on weekends")).toEqual({ days: [5, 6], title: "Long walk" });
    expect(parseRepeat("Gym every Monday and Thursday")).toEqual({ days: [0, 3], title: "Gym" });
    expect(parseRepeat("Gym every mon, wed & fri")).toEqual({ days: [0, 2, 4], title: "Gym" });
    expect(parseRepeat("Piano mondays and thursdays")).toEqual({ days: [0, 3], title: "Piano" });
    expect(parseRepeat("Swim on Tuesdays")).toEqual({ days: [1], title: "Swim" });
  });

  test("leaves ordinary to-dos alone", () => {
    expect(parseRepeat("Buy milk")).toBeNull();
    expect(parseRepeat("Call mum on Monday")).toBeNull();
    expect(parseRepeat("every day")).toBeNull();
    expect(parseRepeat("Read the Daily Mail")).toBeNull();
  });

  test("weekday index is Monday first", () => {
    expect(weekdayIndex("2026-12-07")).toBe(0);
    expect(weekdayIndex("2026-12-06")).toBe(6);
  });
});
