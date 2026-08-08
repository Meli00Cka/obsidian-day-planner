import { describe, expect, test } from "vitest";

import {
  getNextOccurrence,
  parseRecurrenceRule,
  stripRecurrenceRule,
} from "../src/util/recurrence";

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

  test("Parses an interval combined with a single weekday ('every N weeks on <day>')", () => {
    expect(
      parseRecurrenceRule(
        "☀️Vitamin D ⏰ 15:20 - 15:30 #habit 🔁 every 3 weeks on Saturday 📅 2026-08-08",
      ),
    ).toEqual({
      interval: 3,
      unit: "week",
      daysOfWeek: [6],
      whenDone: false,
    });
  });

  test("Parses 'every week on <day>' (interval implied)", () => {
    expect(
      parseRecurrenceRule(
        "Shower ⏰ 18:10 - 18:20 #habit 🔁 every week on Saturday 📅 2026-08-01",
      ),
    ).toEqual({
      interval: 1,
      unit: "week",
      daysOfWeek: [6],
      whenDone: false,
    });
  });

  test("Parses a comma-separated weekday list", () => {
    expect(
      parseRecurrenceRule("Task 🔁 every week on Tuesday, Friday"),
    ).toEqual({
      interval: 1,
      unit: "week",
      daysOfWeek: [2, 5],
      whenDone: false,
    });
  });

  test("Parses a weekday list joined with 'and'", () => {
    expect(
      parseRecurrenceRule("Task 🔁 every 2 weeks on Monday and Thursday"),
    ).toEqual({
      interval: 2,
      unit: "week",
      daysOfWeek: [1, 4],
      whenDone: false,
    });
  });

  test("Returns undefined for day-of-month patterns, rather than guessing", () => {
    expect(
      parseRecurrenceRule("Task 🔁 every month on the last Friday"),
    ).toBeUndefined();
    expect(
      parseRecurrenceRule("Task 🔁 every January on the 15th"),
    ).toBeUndefined();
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

  test("Steps by the interval in weeks for a single pinned weekday with an interval", () => {
    // 2026-08-08 is a Saturday, matching "every 3 weeks on Saturday".
    const next = getNextOccurrence(
      { interval: 3, unit: "week", daysOfWeek: [6], whenDone: false },
      window.moment("2026-08-08"),
    );

    expect(next.format("YYYY-MM-DD dddd")).toBe("2026-08-29 Saturday");
  });

  test("Finds the next matching day from a list of weekdays", () => {
    // 2026-08-08 is a Saturday.
    const next = getNextOccurrence(
      { interval: 1, unit: "week", daysOfWeek: [2, 5], whenDone: false },
      window.moment("2026-08-08"),
    );

    expect(next.format("YYYY-MM-DD dddd")).toBe("2026-08-11 Tuesday");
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

describe("stripRecurrenceRule", () => {
  test("Removes the recurrence clause and the space that was around it", () => {
    expect(
      stripRecurrenceRule(
        "Shower ⏰ 15:10 - 16:40 #habit 🔁 every week on Saturday 📅 2026-08-08",
      ),
    ).toBe("Shower ⏰ 15:10 - 16:40 #habit 📅 2026-08-08");
  });

  test("Handles the recurrence clause at the very end of the line", () => {
    expect(
      stripRecurrenceRule("Water plants 📅 2026-08-08 🔁 every 3 days"),
    ).toBe("Water plants 📅 2026-08-08");
  });

  test("Leaves a line with no recurrence clause untouched", () => {
    expect(stripRecurrenceRule("Water plants 📅 2026-08-08")).toBe(
      "Water plants 📅 2026-08-08",
    );
  });
});
