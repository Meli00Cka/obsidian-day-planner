import { describe, expect, test } from "vitest";

import type { TimeBlock } from "../src/time-block-types";
import {
  getColumnIndex,
  getSpan,
} from "../src/ui/components/multi-day/multi-day-row-layout";

function createLocalAllDayTask(props: {
  startTime: moment.Moment;
  durationMinutes: number;
}): TimeBlock {
  return {
    id: "test-id",
    text: "Multi-day trip",
    isAllDayEvent: true,
    ...props,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

describe("getSpan", () => {
  test("A local task spanning 5 days gets a span of 5, not 1", () => {
    const task = createLocalAllDayTask({
      startTime: window.moment("2026-01-01"),
      // 2026-01-06 00:00, exclusive end — 5 full days
      durationMinutes: 5 * 24 * 60,
    });

    expect(getSpan(task)).toBe(5);
  });

  test("A local task spanning a single day gets a span of 1", () => {
    const task = createLocalAllDayTask({
      startTime: window.moment("2026-01-01"),
      durationMinutes: 24 * 60,
    });

    expect(getSpan(task)).toBe(1);
  });

  test("A plain due-date-only task (1h placeholder duration) still gets a span of 1, not 0", () => {
    // Mirrors the real output of obsidian-tasks-extension-service.ts for
    // `- [ ] Task 📅 2026-01-01` with no time in the line: a 1-hour
    // placeholder duration, well under 24h. A span of 0 is invalid CSS
    // and silently breaks grid placement — see comment on getSpan.
    const task = createLocalAllDayTask({
      startTime: window.moment("2026-01-01"),
      durationMinutes: 60,
    });

    expect(getSpan(task)).toBe(1);
  });

  test("A task with no duration at all gets a span of 1", () => {
    expect(
      getSpan({
        id: "test-id",
        text: "Some task",
        startTime: window.moment("2026-01-01"),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any),
    ).toBe(1);
  });
});

describe("getColumnIndex", () => {
  test("Finds the column matching the task's start day", () => {
    const dateRange = [
      window.moment("2026-01-01"),
      window.moment("2026-01-02"),
      window.moment("2026-01-03"),
    ];

    const task = createLocalAllDayTask({
      startTime: window.moment("2026-01-02"),
      durationMinutes: 24 * 60,
    });

    expect(getColumnIndex(task, dateRange)).toBe(2);
  });

  test("Falls back to the first column when the task starts before the visible range", () => {
    const dateRange = [
      window.moment("2026-01-05"),
      window.moment("2026-01-06"),
    ];

    const task = createLocalAllDayTask({
      startTime: window.moment("2026-01-01"),
      durationMinutes: 10 * 24 * 60,
    });

    expect(getColumnIndex(task, dateRange)).toBe(1);
  });
});
