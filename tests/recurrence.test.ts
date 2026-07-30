import { describe, expect, test } from "vitest";

import { getNextOccurrence, parseRecurrenceRule } from "../src/util/recurrence";

describe("parseRecurrenceRule", () => {
  test("Parses 'every day'", () => {
    expect(parseRecurrenceRule("Water plants 🔁 every day")).toEqual({
      interval: 1,
      unit: "day",
      whenDone: false,
    });
  });

  test("Parses an explicit interval", () => {
    expect(parseRecurrenceRule("Water plants 🔁 every 3 days")).toEqual({
      interval: 3,
      unit: "day",
      whenDone: false,
    });
  });

  test("Parses weeks, months, and years", () => {
    expect(parseRecurrenceRule("Task 🔁 every 2 weeks")).toMatchObject({
      interval: 2,
      unit: "week",
    });
    expect(parseRecurrenceRule("Task 🔁 every month")).toMatchObject({
      interval: 1,
      unit: "month",
    });
    expect(parseRecurrenceRule("Task 🔁 every 6 years")).toMatchObject({
      interval: 6,
      unit: "year",
    });
  });

  test("Parses a specific weekday", () => {
    expect(parseRecurrenceRule("Standup 🔁 every monday")).toEqual({
      interval: 1,
      unit: "week",
      daysOfWeek: [1],
      whenDone: false,
    });
  });

  test("Parses 'every weekday'", () => {
    expect(parseRecurrenceRule("Standup 🔁 every weekday")).toEqual({
      interval: 1,
      unit: "day",
      daysOfWeek: [1, 2, 3, 4, 5],
      whenDone: false,
    });
  });

  test("Parses the 'when done' suffix", () => {
    expect(parseRecurrenceRule("Task 🔁 every week when done")).toEqual({
      interval: 1,
      unit: "week",
      whenDone: true,
    });
  });

  test("Stops at the next marker instead of swallowing it", () => {
    expect(
      parseRecurrenceRule("Task 🔁 every week 📅 2026-01-05"),
    ).toMatchObject({
      interval: 1,
      unit: "week",
    });
  });

  test("Is unaffected by marker order in the line", () => {
    expect(
      parseRecurrenceRule("📅 2026-01-05 Task 🔁 every week"),
    ).toMatchObject({
      interval: 1,
      unit: "week",
    });
  });

  test("Returns undefined when there's no 🔁 marker", () => {
    expect(parseRecurrenceRule("Just a task 📅 2026-01-05")).toBeUndefined();
  });

  test("Returns undefined for an unrecognized rule shape, rather than guessing", () => {
    expect(
      parseRecurrenceRule("Task 🔁 every month on the 15th"),
    ).toBeUndefined();
  });
});

describe("getNextOccurrence", () => {
  test("Adds the interval in the given unit", () => {
    const next = getNextOccurrence(
      { interval: 3, unit: "day", whenDone: false },
      window.moment("2026-01-01"),
    );

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-04");
  });

  test("Adds months correctly", () => {
    const next = getNextOccurrence(
      { interval: 1, unit: "month", whenDone: false },
      window.moment("2026-01-31"),
    );

    // moment's own add(1, "month") rolls Jan 31 to the last day of Feb —
    // documenting the behavior here rather than re-implementing it.
    expect(next.format("YYYY-MM-DD")).toBe("2026-02-28");
  });

  test("Finds the next matching weekday", () => {
    // 2026-01-01 is a Thursday.
    const next = getNextOccurrence(
      { interval: 1, unit: "week", daysOfWeek: [1], whenDone: false },
      window.moment("2026-01-01"),
    );

    expect(next.format("YYYY-MM-DD dddd")).toBe("2026-01-05 Monday");
  });

  test("Finds the next weekday for 'every weekday', skipping the weekend", () => {
    // 2026-01-02 is a Friday.
    const next = getNextOccurrence(
      {
        interval: 1,
        unit: "day",
        daysOfWeek: [1, 2, 3, 4, 5],
        whenDone: false,
      },
      window.moment("2026-01-02"),
    );

    expect(next.format("YYYY-MM-DD dddd")).toBe("2026-01-05 Monday");
  });

  test("Does not treat the fromDate itself as the next occurrence, even if it matches", () => {
    // 2026-01-05 is itself a Monday.
    const next = getNextOccurrence(
      { interval: 1, unit: "week", daysOfWeek: [1], whenDone: false },
      window.moment("2026-01-05"),
    );

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
  });
});
