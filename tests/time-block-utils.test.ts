import { describe, expect, test } from "vitest";

import { defaultSettingsForTests } from "../src/settings";
import {
  create,
  createInboxTaskText,
  getDayKeysBetween,
  removeScheduledAndStartMarkers,
  removeTimeRangeAndAlarm,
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
