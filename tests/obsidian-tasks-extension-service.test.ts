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

  test("Attaches an optional 🛫 start date without changing the scheduled date", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("Do the thing 📅 2026-01-05 🛫 2026-01-01"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        dayKeys: ["2026-01-05"],
        startDate: "2026-01-01",
      }),
    ]);
  });

  test("Works regardless of where the markers sit in the line", () => {
    const { planEntries } = service.forFile()(
      createTaskListItem("🛫 2026-01-01 Do the thing 📅 2026-01-05"),
    );

    expect(planEntries).toEqual([
      expect.objectContaining({
        dayKeys: ["2026-01-05"],
        startDate: "2026-01-01",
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
