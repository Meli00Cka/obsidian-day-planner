import { describe, expect, test } from "vitest";

import type { RecurrenceRule } from "../src/util/recurrence";
import {
  computeShadowOccurrences,
  materializeShadow,
} from "../src/util/recurring-shadows";

describe("computeShadowOccurrences", () => {
  test("Finds a single future occurrence of a timed recurring task", () => {
    const rule: RecurrenceRule = { interval: 1, unit: "week", whenDone: false };
    const source = {
      startTime: window.moment("2026-08-01 15:20"),
      durationMinutes: 10,
      isAllDayEvent: false,
    };

    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2026-08-05"),
      end: window.moment("2026-08-12"),
    });

    expect(result).toEqual([
      {
        startTime: window.moment("2026-08-08 15:20"),
        durationMinutes: 10,
        isAllDayEvent: false,
      },
    ]);
  });

  test("Finds every occurrence when a range spans several of them (daily habit over a week)", () => {
    const rule: RecurrenceRule = { interval: 1, unit: "day", whenDone: false };
    const source = {
      startTime: window.moment("2026-08-01 23:45"),
      durationMinutes: 15,
      isAllDayEvent: false,
    };

    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2026-08-02"),
      end: window.moment("2026-08-05"),
    });

    expect(result.map((o) => o.startTime.format("YYYY-MM-DD"))).toEqual([
      "2026-08-02",
      "2026-08-03",
      "2026-08-04",
      "2026-08-05",
    ]);
  });

  test("Preserves a multi-day task's span when projecting shadows forward", () => {
    const rule: RecurrenceRule = { interval: 2, unit: "week", whenDone: false };
    // A 5-day trip, 2026-08-01 through 2026-08-05 (exclusive end 08-06).
    const source = {
      startTime: window.moment("2026-08-01"),
      durationMinutes: 5 * 24 * 60,
      isAllDayEvent: true,
    };

    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2026-08-10"),
      end: window.moment("2026-08-20"),
    });

    expect(result).toHaveLength(1);
    expect(result[0].startTime.format("YYYY-MM-DD")).toBe("2026-08-15");
    // Same 5-day span, not collapsed to a single day.
    expect(result[0].durationMinutes).toBe(5 * 24 * 60);
    expect(
      result[0].startTime
        .clone()
        .add(result[0].durationMinutes, "minutes")
        .format("YYYY-MM-DD"),
    ).toBe("2026-08-20");
  });

  test("A single-day all-day task's shadow is also single-day", () => {
    const rule: RecurrenceRule = { interval: 1, unit: "week", whenDone: false };
    const source = {
      startTime: window.moment("2026-08-01"),
      durationMinutes: 60,
      isAllDayEvent: true,
    };

    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2026-08-05"),
      end: window.moment("2026-08-12"),
    });

    expect(result).toEqual([
      {
        startTime: window.moment("2026-08-08"),
        durationMinutes: 60,
        isAllDayEvent: true,
      },
    ]);
  });

  test("Has no upper limit on how far in the future the visible range is", () => {
    const rule: RecurrenceRule = { interval: 1, unit: "year", whenDone: false };
    const source = {
      startTime: window.moment("2026-08-01 09:00"),
      durationMinutes: 30,
      isAllDayEvent: false,
    };

    // A random week in 2030, several years and recurrences away.
    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2030-07-28"),
      end: window.moment("2030-08-04"),
    });

    expect(result).toEqual([
      {
        startTime: window.moment("2030-08-01 09:00"),
        durationMinutes: 30,
        isAllDayEvent: false,
      },
    ]);
  });

  test("Returns nothing when no occurrence overlaps the visible range", () => {
    const rule: RecurrenceRule = {
      interval: 1,
      unit: "month",
      whenDone: false,
    };
    const source = {
      startTime: window.moment("2026-01-01 09:00"),
      durationMinutes: 30,
      isAllDayEvent: false,
    };

    const result = computeShadowOccurrences(rule, source, {
      start: window.moment("2026-01-05"),
      end: window.moment("2026-01-10"),
    });

    expect(result).toEqual([]);
  });
});

describe("materializeShadow", () => {
  test("Strips the recurrence clause and targets a line directly above the source", () => {
    const shadow = {
      text: "Shower ⏰ 15:10 - 16:40 #habit 🔁 every week on Saturday 📅 2026-08-08",
      symbol: "-",
      status: " ",
      startTime: window.moment("2026-08-08 15:10"),
      durationMinutes: 90,
      isAllDayEvent: false,
      path: "daily/2026-08-08.md",
      position: {
        start: { line: 4, col: 0, offset: 0 },
        end: { line: 4, col: 80, offset: 80 },
      },
    };

    const result = materializeShadow(shadow);

    expect(result.text).toBe("Shower ⏰ 15:10 - 16:40 #habit 📅 2026-08-08");
    expect(result.symbol).toBe("-");
    expect(result.status).toBe(" ");
    expect(result.startTime).toEqual(window.moment("2026-08-08 15:10"));
    expect(result.durationMinutes).toBe(90);
    expect(result.isAllDayEvent).toBe(false);
    expect(result.source).toBe("unwritten");
    expect(result.destination).toEqual({
      type: "line",
      path: "daily/2026-08-08.md",
      line: 4,
    });
  });

  test("Only strips recurrence from the first line, preserving sub-content", () => {
    const shadow = {
      text: "Water plants 🔁 every day\nSome note underneath",
      symbol: "-",
      status: " ",
      startTime: window.moment("2026-08-10"),
      durationMinutes: 60,
      isAllDayEvent: true,
      path: "Inbox.md",
      position: {
        start: { line: 0, col: 0, offset: 0 },
        end: { line: 0, col: 30, offset: 30 },
      },
    };

    const result = materializeShadow(shadow);

    expect(result.text).toBe("Water plants\nSome note underneath");
  });

  test("Gives every materialized task a fresh, distinct id", () => {
    const shadow = {
      text: "Water plants 🔁 every day",
      symbol: "-",
      status: " ",
      startTime: window.moment("2026-08-10"),
      durationMinutes: 60,
      isAllDayEvent: true,
      path: "Inbox.md",
      position: {
        start: { line: 0, col: 0, offset: 0 },
        end: { line: 0, col: 30, offset: 30 },
      },
    };

    const first = materializeShadow(shadow);
    const second = materializeShadow(shadow);

    expect(first.id).not.toBe(second.id);
  });
});
