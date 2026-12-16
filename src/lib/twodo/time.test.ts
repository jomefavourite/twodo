import { describe, expect, test } from "vitest";
import { byTime, endLabel, lengthLabel, parseTime, parseWhen, timeLabel, whenLabel } from "./time";
import { buildCalendar, googleDates, zonedToUtc } from "../../../convex/ics";

describe("reading times", () => {
  test("labels", () => {
    expect(timeLabel("00:05")).toBe("12:05 AM");
    expect(timeLabel("12:00")).toBe("12:00 PM");
    expect(timeLabel("19:30")).toBe("7:30 PM");
    expect(lengthLabel(45)).toBe("45 min");
    expect(lengthLabel(90)).toBe("1 hr 30 min");
    expect(whenLabel({ time: "07:00", minutes: 60 })).toBe("7:00 AM · 1 hr");
    expect(endLabel({ time: "23:30", minutes: 60 })).toBe("12:30 AM");
  });

  test("timed first, earliest first, untimed after in their own order", () => {
    const list = [{ id: "a" }, { id: "b", time: "18:00" }, { id: "c" }, { id: "d", time: "07:00" }];
    expect(byTime(list).map((t) => t.id)).toEqual(["d", "b", "a", "c"]);
  });
});

describe("spotting a time in what's typed", () => {
  test.each([
    ["Gym at 7am", "Gym", "07:00"],
    ["Call the bank 2:30pm", "Call the bank", "14:30"],
    ["Stand-up @ 9 a.m.", "Stand-up", "09:00"],
    ["Dinner at 19:45", "Dinner", "19:45"],
    ["Lunch with Sam at noon", "Lunch with Sam", "12:00"],
    ["Submit report by 5PM", "Submit report", "17:00"],
  ])("%s", (text, title, time) => {
    expect(parseTime(text)).toMatchObject({ title, time });
  });

  test("a length after the time", () => {
    expect(parseTime("Gym at 7am for 1.5 hours")).toEqual({ title: "Gym", time: "07:00", minutes: 90 });
    expect(parseTime("Stand-up 09:15 for 15 min")).toEqual({ title: "Stand-up", time: "09:15", minutes: 15 });
  });

  test("numbers that aren't times are left alone", () => {
    expect(parseTime("Read 2 chapters")).toBeNull();
    expect(parseTime("Run 5k")).toBeNull();
    expect(parseTime("at 7am")).toBeNull();
    expect(parseTime("Nap at 13pm")).toBeNull();
  });

  test("a time and a repeat, in either order", () => {
    expect(parseWhen("Gym every weekday at 7am", { time: true, repeat: true })).toEqual({ title: "Gym", when: { time: "07:00" }, days: [0, 1, 2, 3, 4] });
    expect(parseWhen("Gym at 7am every weekday", { time: true, repeat: true })).toEqual({ title: "Gym", when: { time: "07:00" }, days: [0, 1, 2, 3, 4] });
    // A repeat picked by hand: only the time is looked for, so "every weekday" stays in the title.
    expect(parseWhen("Gym at 7am every weekday", { time: true, repeat: false })).toEqual({ title: "Gym at 7am every weekday", when: null, days: null });
  });
});

describe("calendar files", () => {
  test("a wall-clock time in a zone becomes the right instant, across daylight saving", () => {
    expect(zonedToUtc("2026-11-19", "07:00", "Africa/Lagos")?.toISOString()).toBe("2026-11-19T06:00:00.000Z");
    expect(zonedToUtc("2026-07-01", "09:00", "America/New_York")?.toISOString()).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "09:00", "America/New_York")?.toISOString()).toBe("2026-12-01T14:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "09:00", "Not/AZone")).toBeNull();
  });

  test("events: timed, all-day, escaped and folded", () => {
    const ics = buildCalendar({
      name: "twodo",
      tz: "UTC",
      now: new Date("2026-11-19T00:00:00Z"),
      events: [
        { uid: "1@twodo", title: "Gym", day: "2026-11-19", time: "23:30", minutes: 60, alarm: 10 },
        { uid: "2@twodo", title: "Milk, eggs; bread", day: "2026-11-30", description: "a\nb" },
        { uid: "3@twodo", title: "x".repeat(200), day: "2026-11-30" },
      ],
    });
    expect(ics).toContain("DTSTART:20261119T233000Z\r\nDTEND:20261120T003000Z");
    expect(ics).toContain("TRIGGER:-PT10M");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261130\r\nDTEND;VALUE=DATE:20261201");
    expect(ics).toContain("SUMMARY:Milk\\, eggs\\; bread");
    expect(ics).toContain("DESCRIPTION:a\\nb");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });

  test("Google Calendar dates", () => {
    expect(googleDates({ day: "2026-11-19", time: "07:00", minutes: 90 })).toBe("20261119T070000/20261119T083000");
    expect(googleDates({ day: "2026-11-30" })).toBe("20261130/20261201");
  });
});
