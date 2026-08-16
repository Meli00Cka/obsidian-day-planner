import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { defaultSettingsForTests } from "../src/settings";
import type {
  DailyNoteDateTimeBlock,
  WithDuration,
} from "../src/time-block-types";
import {
  notifyAboutDueReminders,
  notifyAboutStartedTasks,
} from "../src/util/notify-about-started-tasks";

function createTask(
  overrides: Partial<WithDuration<DailyNoteDateTimeBlock>>,
): WithDuration<DailyNoteDateTimeBlock> {
  return {
    id: "id",
    symbol: "-",
    status: " ",
    source: "dailyNoteDate",
    path: "path",
    position: {
      start: { line: 0, col: 0, offset: 0 },
      end: { line: 0, col: 0, offset: 0 },
    },
    isAllDayEvent: false,
    startTime: window.moment("2026-08-16 10:52"),
    durationMinutes: 48,
    text: "Task ⏰ 10:52 - 11:40",
    ...overrides,
  };
}

describe("notifyAboutStartedTasks", () => {
  let notificationSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    notificationSpy = vi.fn();
    vi.stubGlobal("Notification", notificationSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("Fires a notification for a single started task", () => {
    notifyAboutStartedTasks([createTask({})], defaultSettingsForTests);

    expect(notificationSpy).toHaveBeenCalledTimes(1);
  });

  test("Fires one notification per task when several start on the same tick, not just the first (regression)", () => {
    // A live bug: three tasks starting at the same time all showed up
    // as "newly started" in the same tick, but only the first one ever
    // got a real notification — the rest were silently dropped.
    const tasks = [
      createTask({ text: "A ⏰ 10:52 - 11:40" }),
      createTask({ text: "B ⏰ 10:52 - 11:40" }),
      createTask({ text: "D ⏰ 10:52 - 11:40" }),
    ];

    notifyAboutStartedTasks(tasks, defaultSettingsForTests);

    expect(notificationSpy).toHaveBeenCalledTimes(3);
  });

  test("Does nothing for an empty list", () => {
    notifyAboutStartedTasks([], defaultSettingsForTests);

    expect(notificationSpy).not.toHaveBeenCalled();
  });
});

describe("notifyAboutDueReminders", () => {
  let notificationSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    notificationSpy = vi.fn();
    vi.stubGlobal("Notification", notificationSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("Fires one notification per due reminder", () => {
    const task = createTask({ text: "Task ⏰ 10:52 - 11:40 -5m+10m" });

    notifyAboutDueReminders(
      [
        { task, offset: { signedAmount: -5, unit: "minute" } },
        { task, offset: { signedAmount: 10, unit: "minute" } },
      ],
      defaultSettingsForTests,
    );

    expect(notificationSpy).toHaveBeenCalledTimes(2);
  });

  test("Includes the offset in the notification, formatted the same way it was written", () => {
    const task = createTask({ text: "Task ⏰ 10:52 - 11:40 -5m" });

    notifyAboutDueReminders(
      [{ task, offset: { signedAmount: -5, unit: "minute" } }],
      defaultSettingsForTests,
    );

    expect(notificationSpy).toHaveBeenCalledWith(
      expect.stringContaining("-5m"),
    );
  });
});
