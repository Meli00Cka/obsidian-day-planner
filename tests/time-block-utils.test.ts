import { describe, expect, test } from "vitest";

import { defaultSettingsForTests } from "../src/settings";
import type { EditableTimeBlock, WithDuration } from "../src/time-block-types";
import {
  create,
  createInboxTaskText,
  getDayKeysBetween,
  getOneLineSummary,
  removeScheduledAndStartMarkers,
  removeTimeRangeAndAlarm,
  toRenderableMarkdown,
  toString,
} from "../src/util/time-block-utils";

function createNewTask(text: string) {
  return {
    id: "test-id",
    text,
    startTime: window.moment("2026-01-05 13:00"),
    durationMinutes: 60,
    symbol: "-",
    status: " ",
    source: "unwritten" as const,
    destination: { type: "inbox" as const },
  };
}

describe("getDayKeysBetween", () => {
  test("Enumerates every day between two dates, inclusive", () => {
    expect(
      getDayKeysBetween(
        window.moment("2026-01-01"),
        window.moment("2026-01-04"),
      ),
    ).toEqual(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"]);
  });

  test("Returns a single day when start and end are the same day", () => {
    expect(
      getDayKeysBetween(
        window.moment("2026-01-01 09:00"),
        window.moment("2026-01-01 17:00"),
      ),
    ).toEqual(["2026-01-01"]);
  });
});

describe("create", () => {
  test("Destination is the Inbox by default", () => {
    const task = create({
      day: window.moment("2026-01-05"),
      startMinutes: 60,
      settings: defaultSettingsForTests,
    });

    expect(task.destination).toEqual({ type: "inbox" });
  });

  test("Destination is the daily note's planner heading when configured", () => {
    const task = create({
      day: window.moment("2026-01-05"),
      startMinutes: 60,
      settings: { ...defaultSettingsForTests, newTaskDestination: "dailyNote" },
    });

    expect(task.destination).toEqual({ type: "plannerHeading" });
  });
});

describe("createInboxTaskText", () => {
  test("Fills in {task}, {time}, and {date} from the default format", () => {
    const result = createInboxTaskText(
      createNewTask("Buy milk"),
      "{task} ⏰ {time} 📅 {date}",
    );

    expect(result).toBe("- [ ] Buy milk ⏰ 13:00 - 14:00 📅 2026-01-05");
  });

  test("Respects any order the format puts the placeholders in", () => {
    const result = createInboxTaskText(
      createNewTask("Buy milk"),
      "📅 {date} — {task} (⏰ {time})",
    );

    expect(result).toBe("- [ ] 📅 2026-01-05 — Buy milk (⏰ 13:00 - 14:00)");
  });
});

describe("removeTimeRangeAndAlarm", () => {
  test("Removes the alarm emoji together with its time range", () => {
    expect(
      removeTimeRangeAndAlarm("Buy milk ⏰ 13:00 - 14:00 📅 2026-01-05"),
    ).toBe("Buy milk 📅 2026-01-05");
  });

  test("Also removes a bare time range with no alarm emoji", () => {
    expect(removeTimeRangeAndAlarm("13:00 - 14:00 Buy milk")).toBe("Buy milk");
  });
});

describe("removeScheduledAndStartMarkers", () => {
  test("Removes the scheduled marker together with its date", () => {
    expect(removeScheduledAndStartMarkers("Buy milk 📅 2026-01-05")).toBe(
      "Buy milk",
    );
  });

  test("Removes the start marker together with its date", () => {
    expect(
      removeScheduledAndStartMarkers("Buy milk 📅 2026-01-05 🛫 2026-01-01"),
    ).toBe("Buy milk");
  });

  test("Leaves text with no recognized markers untouched", () => {
    expect(removeScheduledAndStartMarkers("Buy milk")).toBe("Buy milk");
  });
});

describe("toString", () => {
  // Base shape shared by every case below — individual tests only
  // override what's relevant to them.
  function createEditedTask(
    overrides: Partial<WithDuration<EditableTimeBlock>>,
  ): WithDuration<EditableTimeBlock> {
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
      startTime: window.moment("2026-08-05 09:00"),
      durationMinutes: 60,
      text: "- [ ] Task",
      ...overrides,
    } as WithDuration<EditableTimeBlock>;
  }

  test("A plain timed task keeps using startTime for the scheduled marker (regression)", () => {
    const task = createEditedTask({
      text: "Task 09:00 - 10:00 Meeting 📅 2026-08-01",
      startTime: window.moment("2026-08-05 09:00"),
      durationMinutes: 60,
    });

    expect(toString(task)).toBe(
      "- [ ] Task 09:00 - 10:00 Meeting 📅 2026-08-05",
    );
  });

  test("A single-day all-day task (no 🛫) just updates the date, and inserts no start marker", () => {
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task 📅 2026-08-01",
      startTime: window.moment("2026-08-05 00:00"),
      durationMinutes: 60,
    });

    expect(toString(task)).toBe("- [ ] Task 📅 2026-08-05");
  });

  test("Dragging a multi-day task shifts both the start and due markers together", () => {
    // Original: 🛫 06 📅 08 (a 3-day span). Dragged 2 days earlier,
    // preserving the span.
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task A 🛫 2026-08-06 📅 2026-08-08",
      startTime: window.moment("2026-08-04 00:00"),
      durationMinutes: 3 * 24 * 60,
    });

    expect(toString(task)).toBe("- [ ] Task A 🛫 2026-08-04 📅 2026-08-06");
  });

  test("Resizing from the start keeps the due date anchored", () => {
    // Original: 🛫 04 📅 07. Start dragged to 05; due should stay put.
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task B 🛫 2026-08-04 📅 2026-08-07",
      startTime: window.moment("2026-08-05 00:00"),
      durationMinutes: window
        .moment("2026-08-08")
        .diff(window.moment("2026-08-05"), "minutes"),
    });

    expect(toString(task)).toBe("- [ ] Task B 🛫 2026-08-05 📅 2026-08-07");
  });

  test("Resizing from the due date keeps the start date anchored", () => {
    // Original: 🛫 04 📅 05. Due stretched forward to 07.
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task D 🛫 2026-08-04 📅 2026-08-05",
      startTime: window.moment("2026-08-04 00:00"),
      durationMinutes: window
        .moment("2026-08-08")
        .diff(window.moment("2026-08-04"), "minutes"),
    });

    expect(toString(task)).toBe("- [ ] Task D 🛫 2026-08-04 📅 2026-08-07");
  });

  test("Shrinking a multi-day task down to a single day removes the start marker", () => {
    // Original: 🛫 05 📅 07, resized down to exactly one day.
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task E 🛫 2026-08-05 📅 2026-08-07",
      startTime: window.moment("2026-08-05 00:00"),
      durationMinutes: 24 * 60,
    });

    expect(toString(task)).toBe("- [ ] Task E 📅 2026-08-05");
  });

  test("Stretching a single-day all-day task into a multi-day span inserts a start marker", () => {
    const task = createEditedTask({
      isAllDayEvent: true,
      text: "Task F 📅 2026-08-05",
      startTime: window.moment("2026-08-05 00:00"),
      durationMinutes: window
        .moment("2026-08-08")
        .diff(window.moment("2026-08-05"), "minutes"),
    });

    expect(toString(task)).toBe("- [ ] Task F 🛫 2026-08-05 📅 2026-08-07");
  });

  test("Converting an all-day task to timed inserts the configured ⏰ marker before the due date, not a bare-prepended range (regression)", () => {
    // Mirrors what transform.ts's all-day-to-timed branch actually
    // produces: isAllDayEvent flips to false, startTime becomes the
    // pointer's timed position, durationMinutes becomes the default —
    // but the task's text still has no existing time marker, only the
    // 📅 it had while it was all-day.
    const task = createEditedTask({
      isAllDayEvent: false,
      text: "Task G 📅 2026-08-05",
      startTime: window.moment("2026-08-05 09:00"),
      durationMinutes: 30,
    });

    expect(toString(task)).toBe("- [ ] Task G ⏰ 09:00 - 09:30 📅 2026-08-05");
  });
});

describe("toRenderableMarkdown", () => {
  test("Keeps the list token and checkbox when status is set — a real task renders this through Obsidian's own markdown renderer, where it becomes an actual clickable checkbox", () => {
    const result = toRenderableMarkdown({
      text: "Shower ⏰ 15:10 - 16:40 #habit",
      symbol: "-",
      status: " ",
    });

    expect(result.listItem).toBe("- [ ] Shower #habit");
  });

  test("Strips the list token and checkbox when status is undefined", () => {
    const result = toRenderableMarkdown({
      text: "Shower ⏰ 15:10 - 16:40 #habit",
      symbol: "-",
      status: undefined,
    });

    expect(result.listItem).toBe("Shower #habit");
  });

  test("Strips an asterisk bullet the same way as a dash (regression: shadow display previously always kept '- [ ]', regardless of bullet style)", () => {
    const result = toRenderableMarkdown({
      text: "Water plants",
      symbol: "*",
      status: undefined,
    });

    expect(result.listItem).toBe("Water plants");
  });

  test("Keeps the checkbox for a checked task too, not just an unchecked one", () => {
    const result = toRenderableMarkdown({
      text: "Water plants",
      symbol: "+",
      status: "x",
    });

    expect(result.listItem).toBe("+ [x] Water plants");
  });
});

describe("getOneLineSummary", () => {
  function createTask(text: string) {
    return {
      id: "id",
      symbol: "-",
      status: " ",
      source: "dailyNoteDate" as const,
      path: "path",
      position: {
        start: { line: 0, col: 0, offset: 0 },
        end: { line: 0, col: 0, offset: 0 },
      },
      isAllDayEvent: false,
      startTime: window.moment("2026-08-16 10:52"),
      durationMinutes: 48,
      text,
    };
  }

  // Reproduces the exact tasks from a live bug report: notification text
  // was showing the due date, plus the time range twice — once because
  // it was still embedded in the summary (the default template puts
  // {task} before {time}, not after, so the old start-of-line-only
  // stripping never touched it), once because the timestamp is also
  // appended separately when building the notification.

  test("Strips the due date and the time range wherever it appears, not just at the start of the line", () => {
    expect(
      getOneLineSummary(createTask("A ⏰ 10:52 - 11:40 📅 2026-08-16")),
    ).toBe("A");
  });

  test("Strips an additive reminder offset cluster along with the time range", () => {
    expect(
      getOneLineSummary(createTask("B ⏰ 10:52 - 11:40 -1m 📅 2026-08-16")),
    ).toBe("B");
  });

  test("Strips an exclusive reminder offset cluster along with the time range", () => {
    expect(
      getOneLineSummary(createTask("C ⏰ 10:52 - 11:40 o-1m 📅 2026-08-16")),
    ).toBe("C");
  });

  test("Leaves other content — tags, block IDs — untouched", () => {
    expect(
      getOneLineSummary(createTask("D ⏰ 10:52 - 11:40 #tag 📅 2026-08-16")),
    ).toBe("D #tag");
  });

  test("Only takes the first line, ignoring any sub-content", () => {
    expect(
      getOneLineSummary(
        createTask("Task ⏰ 10:52 - 11:40\nSome note underneath"),
      ),
    ).toBe("Task");
  });
});
