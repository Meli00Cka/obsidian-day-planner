import { describe, expect, test } from "vitest";

import { ObsidianTasksExtensionService } from "../src/service/index/extensions/obsidian-tasks-extension-service";
import { defaultSettingsForTests } from "../src/settings";

function createTaskListItem(text: string) {
  return {
    listItemCache: { task: " " },
    rawListItemEntry: { id: "test-id", text },
    listItemText: text,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

describe("ObsidianTasksExtensionService", () => {
  const service = new ObsidianTasksExtensionService(defaultSettingsForTests);

  test("Recognizes the original ⏳ scheduled marker", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing ⏳ 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({ dayKeys: ["2026-01-05"], isAllDay: true }),
    ]);
  });

  test("Recognizes 📅 as an exact synonym for ⏳", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({ dayKeys: ["2026-01-05"], isAllDay: true }),
    ]);
  });

  test("A 🛫 start date on the same day as the scheduled date does not create a span", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05 🛫 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        dayKeys: ["2026-01-05"],
        startDate: "2026-01-05",
        isAllDay: true,
      }),
    ]);
  });

  test("Has no startDate field at all when there's no 🛫 marker", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05"),
    );

    expect(planEntries?.[0]).not.toHaveProperty("startDate");
  });

  test("Skips list items with no recognized scheduled marker", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Just a plain task, nothing scheduled"),
    );

    expect(planEntries).toEqual([]);
  });

  test("Skips non-task list items even if they contain a scheduled marker", () => {
    const result = service.forFile()({
      listItemCache: {},
      rawListItemEntry: { id: "test-id", text: "Not a task 📅 2026-01-05" },
      listItemText: "Not a task 📅 2026-01-05",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    expect(result).toEqual({});
  });
});

describe("ObsidianTasksExtensionService — multi-day tasks", () => {
  const service = new ObsidianTasksExtensionService(defaultSettingsForTests);

  test("Renders as a stretched all-day span when 🛫 is before the scheduled date", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05 🛫 2026-01-01"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        isAllDay: true,
        startDate: "2026-01-01",
        dayKeys: [
          "2026-01-01",
          "2026-01-02",
          "2026-01-03",
          "2026-01-04",
          "2026-01-05",
        ],
        start: "2026-01-01 00:00:00",
        end: "2026-01-06 00:00:00",
      }),
    ]);
  });

  test("Ignores an explicit ⏰ time when the task is multi-day", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem(
        "Do the thing ⏰ 09:00 - 17:00 📅 2026-01-05 🛫 2026-01-01",
      ),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        isAllDay: true,
        start: "2026-01-01 00:00:00",
        end: "2026-01-06 00:00:00",
      }),
    ]);
  });

  test("Is unaffected by marker order in the line", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("🛫 2026-01-01 Do the thing 📅 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        isAllDay: true,
        dayKeys: [
          "2026-01-01",
          "2026-01-02",
          "2026-01-03",
          "2026-01-04",
          "2026-01-05",
        ],
      }),
    ]);
  });

  test("A 🛫 after the scheduled date is not treated as multi-day", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05 🛫 2026-01-10"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        dayKeys: ["2026-01-05"],
        startDate: "2026-01-10",
      }),
    ]);
  });

  test("A single-day all-day task's end is day-aligned, matching the multi-day convention", () => {
    // Regression test: this used to be a 1-hour placeholder
    // (`scheduledDate + 1 hour`), which doesn't line up with the
    // exclusive, day-aligned `end` used for genuinely multi-day tasks
    // (`dueDate + 1 day, at midnight`). That mismatch corrupted the
    // due-date math whenever a single-day task got resized into a
    // multi-day one.
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        start: "2026-01-05 00:00:00",
        end: "2026-01-06 00:00:00",
      }),
    ]);
  });
});
