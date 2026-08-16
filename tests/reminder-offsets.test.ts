import { describe, expect, test } from "vitest";

import {
  getReminderMoments,
  parseReminderOffsets,
} from "../src/util/reminder-offsets";

describe("parseReminderOffsets", () => {
  test("A task with no offset cluster has no reminders", () => {
    expect(parseReminderOffsets("Task ⏰ 15:00 - 15:30 📅 2026-08-15")).toEqual(
      { offsets: [], exclusive: false },
    );
  });

  test("A task with no time range at all has no reminders", () => {
    expect(parseReminderOffsets("Just a task, no time")).toEqual({
      offsets: [],
      exclusive: false,
    });
  });

  test("A single offset, no exclusivity flag, is additive", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 -5m")).toEqual({
      offsets: [{ signedAmount: -5, unit: "minute" }],
      exclusive: false,
    });
  });

  test("Multiple offsets glued together all parse out", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 -5m+1h")).toEqual({
      offsets: [
        { signedAmount: -5, unit: "minute" },
        { signedAmount: 1, unit: "hour" },
      ],
      exclusive: false,
    });
  });

  test("An uppercase O flag with offsets makes them exclusive", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 O-5m+1h")).toEqual({
      offsets: [
        { signedAmount: -5, unit: "minute" },
        { signedAmount: 1, unit: "hour" },
      ],
      exclusive: true,
    });
  });

  test("A lowercase o flag works the same as uppercase", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 o-5m").exclusive).toBe(true);
  });

  test("A lone flag with nothing after it is not a valid cluster at all", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 O")).toEqual({
      offsets: [],
      exclusive: false,
    });
  });

  test("Whitespace breaks the glued cluster — only tokens before the gap are recognized", () => {
    // Matches the reference parser's actual behavior: the cluster match
    // just stops consuming at the first non-glued token, rather than
    // failing outright. The "+1h" here is silently left as ordinary
    // trailing text (same as a stray tag would be), not an error.
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 -5m +1h")).toEqual({
      offsets: [{ signedAmount: -5, unit: "minute" }],
      exclusive: false,
    });
  });

  test("'mo' (months) isn't misread as 'm' (minutes) plus a stray letter", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 +5mo")).toEqual({
      offsets: [{ signedAmount: 5, unit: "month" }],
      exclusive: false,
    });
  });

  test("Recognizes every unit: minute, hour, day, month, year", () => {
    expect(
      parseReminderOffsets("⏰ 15:00 - 15:30 -1m-1h-1d-1mo-1y").offsets,
    ).toEqual([
      { signedAmount: -1, unit: "minute" },
      { signedAmount: -1, unit: "hour" },
      { signedAmount: -1, unit: "day" },
      { signedAmount: -1, unit: "month" },
      { signedAmount: -1, unit: "year" },
    ]);
  });

  test("Multi-digit amounts parse correctly", () => {
    expect(parseReminderOffsets("⏰ 15:00 - 15:30 -120m").offsets).toEqual([
      { signedAmount: -120, unit: "minute" },
    ]);
  });

  test("Trailing content after the cluster (tags, due date) doesn't interfere", () => {
    expect(
      parseReminderOffsets("Task ⏰ 15:00 - 15:30 -5m #tag 📅 2026-08-15"),
    ).toEqual({
      offsets: [{ signedAmount: -5, unit: "minute" }],
      exclusive: false,
    });
  });
});

describe("getReminderMoments", () => {
  test("Applies a negative offset before the start time", () => {
    const startTime = window.moment("2026-08-15 15:00");

    const [moment] = getReminderMoments(startTime, [
      { signedAmount: -5, unit: "minute" },
    ]);

    expect(moment.format("YYYY-MM-DD HH:mm")).toBe("2026-08-15 14:55");
  });

  test("Applies a positive offset after the start time", () => {
    const startTime = window.moment("2026-08-15 15:00");

    const [moment] = getReminderMoments(startTime, [
      { signedAmount: 1, unit: "hour" },
    ]);

    expect(moment.format("YYYY-MM-DD HH:mm")).toBe("2026-08-15 16:00");
  });

  test("Doesn't mutate the original startTime", () => {
    const startTime = window.moment("2026-08-15 15:00");

    getReminderMoments(startTime, [{ signedAmount: -5, unit: "minute" }]);

    expect(startTime.format("YYYY-MM-DD HH:mm")).toBe("2026-08-15 15:00");
  });

  test("Returns one moment per offset, in order", () => {
    const startTime = window.moment("2026-08-15 15:00");

    const moments = getReminderMoments(startTime, [
      { signedAmount: -5, unit: "minute" },
      { signedAmount: 1, unit: "hour" },
    ]);

    expect(moments.map((m) => m.format("HH:mm"))).toEqual(["14:55", "16:00"]);
  });
});
