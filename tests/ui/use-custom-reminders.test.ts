import { get, writable } from "svelte/store";
import { describe, expect, test } from "vitest";

import { defaultSettingsForTests } from "../../src/settings";
import type {
  DailyNoteDateTimeBlock,
  WithDuration,
} from "../../src/time-block-types";
import { useCustomReminders } from "../../src/ui/hooks/use-custom-reminders";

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
    text: "Task ⏰ 15:00 - 15:30 -5m",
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

  const dueReminders = useCustomReminders({
    settings,
    currentTime,
    tasksWithTimeForToday,
  });

  return { settings, currentTime, tasksWithTimeForToday, dueReminders };
}

describe("useCustomReminders", () => {
  test("Does nothing when notifications are turned off", () => {
    const task = createTask({});
    const { settings, currentTime, dueReminders } = setUp(
      [task],
      "2026-08-15 14:56",
    );

    settings.set({ ...defaultSettingsForTests, showTaskNotification: false });
    currentTime.set(window.moment("2026-08-15 14:56"));

    expect(get(dueReminders)).toEqual([]);
  });

  test("Fires once the reminder moment arrives, not before", () => {
    const task = createTask({}); // -5m offset off a 15:00 start = 14:55
    const { currentTime, dueReminders } = setUp([task], "2026-08-15 14:50");

    currentTime.set(window.moment("2026-08-15 14:50"));
    expect(get(dueReminders)).toEqual([]);

    currentTime.set(window.moment("2026-08-15 14:55"));
    const due = get(dueReminders);

    expect(due).toHaveLength(1);
    expect(due[0].offset).toEqual({
      signedAmount: -5,
      unit: "minute",
    });
  });

  test("Only fires a given reminder once, even on later ticks", () => {
    const task = createTask({});
    const { currentTime, dueReminders } = setUp([task], "2026-08-15 14:50");

    currentTime.set(window.moment("2026-08-15 14:55"));
    expect(get(dueReminders)).toHaveLength(1);

    currentTime.set(window.moment("2026-08-15 14:56"));
    expect(get(dueReminders)).toEqual([]);

    currentTime.set(window.moment("2026-08-15 15:10"));
    expect(get(dueReminders)).toEqual([]);
  });

  test("Fires each offset on a task independently, at its own moment", () => {
    const task = createTask({ text: "Task ⏰ 15:00 - 15:30 -5m+10m" });
    const { currentTime, dueReminders } = setUp([task], "2026-08-15 14:50");

    currentTime.set(window.moment("2026-08-15 14:55"));
    const firstDue = get(dueReminders);

    expect(firstDue).toHaveLength(1);
    expect(firstDue[0].offset.signedAmount).toBe(-5);

    currentTime.set(window.moment("2026-08-15 14:56"));
    expect(get(dueReminders)).toEqual([]);

    currentTime.set(window.moment("2026-08-15 15:10"));
    const secondDue = get(dueReminders);

    expect(secondDue).toHaveLength(1);
    expect(secondDue[0].offset.signedAmount).toBe(10);
  });

  test("A task with no offsets never produces a reminder", () => {
    const task = createTask({ text: "Task ⏰ 15:00 - 15:30" });
    const { currentTime, dueReminders } = setUp([task], "2026-08-15 15:00");

    currentTime.set(window.moment("2026-08-15 16:00"));

    expect(get(dueReminders)).toEqual([]);
  });

  test("Forgets a reminder once its task is no longer in today's list", () => {
    const task = createTask({});
    const { currentTime, tasksWithTimeForToday, dueReminders } = setUp(
      [task],
      "2026-08-15 14:50",
    );

    currentTime.set(window.moment("2026-08-15 14:55"));
    expect(get(dueReminders)).toHaveLength(1);

    // Task edited/removed — no longer in the list at all.
    tasksWithTimeForToday.set([]);
    currentTime.set(window.moment("2026-08-15 14:56"));
    expect(get(dueReminders)).toEqual([]);

    // The same task (by identity — same path/time/duration/text) shows
    // up again later, e.g. an undo, or the day's list gets recomputed.
    // It should be treated as a fresh reminder, not "already fired".
    tasksWithTimeForToday.set([task]);
    currentTime.set(window.moment("2026-08-15 14:57"));
    expect(get(dueReminders)).toHaveLength(1);
  });

  test("A remote (iCal) task is ignored — there's no markdown text to parse", () => {
    const remoteTask = {
      id: "remote-id",
      source: "ical" as const,
      calendar: { name: "Test", url: "https://example.com/cal.ics" },
      summary: "Remote event",
      startTime: window.moment("2026-08-15 15:00"),
      durationMinutes: 30,
    };
    const { currentTime, dueReminders } = setUp(
      [remoteTask as never],
      "2026-08-15 14:50",
    );

    currentTime.set(window.moment("2026-08-15 16:00"));

    expect(get(dueReminders)).toEqual([]);
  });
});
