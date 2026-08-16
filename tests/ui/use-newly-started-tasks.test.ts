import { get, writable } from "svelte/store";
import { describe, expect, test } from "vitest";

import { defaultSettingsForTests } from "../../src/settings";
import type {
  DailyNoteDateTimeBlock,
  WithDuration,
} from "../../src/time-block-types";
import { useNewlyStartedTasks } from "../../src/ui/hooks/use-newly-started-tasks";

function createTask(
  overrides: Partial<WithDuration<DailyNoteDateTimeBlock>>,
): WithDuration<DailyNoteDateTimeBlock> {
  return {
    id: "test-id",
    source: "dailyNoteDate",
    path: "test.md",
    position: {
      start: { line: 0, col: 0, offset: 0 },
      end: { line: 0, col: 0, offset: 0 },
    },
    symbol: "-",
    text: "Task ⏰ 15:00 - 15:30",
    startTime: window.moment("2026-08-15 15:00"),
    durationMinutes: 30,
    ...overrides,
  };
}

function setUp(
  initialTasks: WithDuration<DailyNoteDateTimeBlock>[],
  initialTime: string,
) {
  const settings = writable({
    ...defaultSettingsForTests,
    showTaskNotification: true,
  });
  const currentTime = writable(window.moment(initialTime));
  const tasksWithTimeForToday = writable(initialTasks);

  const newlyStartedTasks = useNewlyStartedTasks({
    settings,
    currentTime,
    tasksWithTimeForToday,
  });

  return { settings, currentTime, tasksWithTimeForToday, newlyStartedTasks };
}

describe("useNewlyStartedTasks", () => {
  test("Notifies for a normal task the moment it starts", () => {
    const task = createTask({});
    const { currentTime, newlyStartedTasks } = setUp(
      [task],
      "2026-08-15 14:59",
    );

    expect(get(newlyStartedTasks)).toEqual([]);

    currentTime.set(window.moment("2026-08-15 15:01"));

    expect(get(newlyStartedTasks)).toHaveLength(1);
  });

  test("Still notifies for a task with additive (non-exclusive) offsets", () => {
    const task = createTask({ text: "Task ⏰ 15:00 - 15:30 -5m" });
    const { currentTime, newlyStartedTasks } = setUp(
      [task],
      "2026-08-15 14:59",
    );

    currentTime.set(window.moment("2026-08-15 15:01"));

    expect(get(newlyStartedTasks)).toHaveLength(1);
  });

  test("Does not notify for a task with an exclusive custom reminder", () => {
    const task = createTask({ text: "Task ⏰ 15:00 - 15:30 O-5m" });
    const { currentTime, newlyStartedTasks } = setUp(
      [task],
      "2026-08-15 14:59",
    );

    currentTime.set(window.moment("2026-08-15 15:01"));

    expect(get(newlyStartedTasks)).toEqual([]);
  });
});
