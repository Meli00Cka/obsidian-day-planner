import { describe, expect, test } from "vitest";

import {
  getTimeMarkerPrefix,
  insertOrReplaceTimeRange,
} from "../src/parser/parser";

describe("getTimeMarkerPrefix", () => {
  test("Extracts the emoji between {task} and {time} in the default format", () => {
    expect(getTimeMarkerPrefix("{task} ⏰ {time} 📅 {date}")).toBe("⏰");
  });

  test("Works with a custom prefix, not just the default emoji", () => {
    expect(getTimeMarkerPrefix("{task} @ {time} 📅 {date}")).toBe("@");
  });

  test("Returns an empty string when the format has no {time} placeholder", () => {
    expect(getTimeMarkerPrefix("{task} 📅 {date}")).toBe("");
  });

  test("Returns an empty string when the format has no {task} placeholder", () => {
    expect(getTimeMarkerPrefix("⏰ {time} 📅 {date}")).toBe("");
  });

  test("Returns an empty string when {time} comes before {task}, rather than throwing", () => {
    expect(getTimeMarkerPrefix("{time} {task}")).toBe("");
  });

  test("Returns an empty string for a malformed format with no placeholders at all", () => {
    expect(getTimeMarkerPrefix("just some text")).toBe("");
  });
});

describe("insertOrReplaceTimeRange", () => {
  const defaultFormat = "{task} ⏰ {time} 📅 {date}";

  test("Replaces an existing time range in place, ignoring the format", () => {
    expect(
      insertOrReplaceTimeRange(
        "Task 09:00 - 10:00 Meeting 📅 2026-08-05",
        "11:00 - 12:00",
        defaultFormat,
      ),
    ).toBe("Task 11:00 - 12:00 Meeting 📅 2026-08-05");
  });

  test("Inserts the configured prefix right before an existing due-date marker", () => {
    expect(
      insertOrReplaceTimeRange(
        "Task A 📅 2026-08-05",
        "09:00 - 09:30",
        defaultFormat,
      ),
    ).toBe("Task A ⏰ 09:00 - 09:30 📅 2026-08-05");
  });

  test("Prepends normally when there's no existing time and no due-date marker", () => {
    expect(
      insertOrReplaceTimeRange("Task A", "09:00 - 09:30", defaultFormat),
    ).toBe("⏰ 09:00 - 09:30 Task A");
  });

  test("Falls back to a bare time range when the format has no recognizable prefix", () => {
    expect(
      insertOrReplaceTimeRange(
        "Task A 📅 2026-08-05",
        "09:00 - 09:30",
        "{task} {date}",
      ),
    ).toBe("Task A 09:00 - 09:30 📅 2026-08-05");
  });
});
