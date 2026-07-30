import type { Moment } from "moment";

import { recurrenceRuleRegExp } from "../regexp";

export type RecurrenceUnit = "day" | "week" | "month" | "year";

export interface RecurrenceRule {
  interval: number;
  unit: RecurrenceUnit;
  /**
   * ISO weekday numbers (0 = Sunday .. 6 = Saturday) the recurrence is
   * pinned to, for "every Monday" or "every weekday" style rules. When
   * present, `interval`/`unit` are not used for date math — the next
   * occurrence is just the next matching weekday.
   */
  daysOfWeek?: number[];
  /**
   * Parsed for completeness, but not currently used to change how a
   * *preview* next-date is computed — with no real completion event to
   * anchor to, previews are always computed from the task's own current
   * scheduled date, matching the non-"when done" behavior.
   */
  whenDone: boolean;
}

const weekdayNames: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const weekday = Object.keys(weekdayNames).join("|");
const singleWeekdayRuleRegExp = new RegExp(`^every (${weekday})$`);
const intervalRuleRegExp = /^every (\d+)? ?(day|week|month|year)s?$/;

/**
 * Parses a task's text for a 🔁 recurrence rule.
 *
 * Supports: "every [N] day(s)/week(s)/month(s)/year(s)", "every <weekday>",
 * and "every weekday", each with an optional trailing "when done". Rules
 * outside this set (e.g. "every month on the 15th") are not recognized —
 * returns `undefined` rather than guessing.
 */
export function parseRecurrenceRule(text: string): RecurrenceRule | undefined {
  const match = text.match(recurrenceRuleRegExp);
  const rawRule = match?.groups?.["rule"]?.trim().toLowerCase();

  if (!rawRule) {
    return undefined;
  }

  const whenDone = rawRule.endsWith("when done");
  const rule = whenDone ? rawRule.replace(/\s*when done$/, "").trim() : rawRule;

  if (rule === "every weekday") {
    return { interval: 1, unit: "day", daysOfWeek: [1, 2, 3, 4, 5], whenDone };
  }

  const weekdayMatch = rule.match(singleWeekdayRuleRegExp);

  if (weekdayMatch) {
    return {
      interval: 1,
      unit: "week",
      daysOfWeek: [weekdayNames[weekdayMatch[1]]],
      whenDone,
    };
  }

  const intervalMatch = rule.match(intervalRuleRegExp);

  if (intervalMatch) {
    return {
      interval: intervalMatch[1] ? Number(intervalMatch[1]) : 1,
      unit: intervalMatch[2] as RecurrenceUnit,
      whenDone,
    };
  }

  return undefined;
}

/**
 * Computes the next occurrence after `fromDate` (typically the task's own
 * current scheduled date) for a parsed rule.
 */
export function getNextOccurrence(rule: RecurrenceRule, fromDate: Moment) {
  if (rule.daysOfWeek) {
    const next = fromDate.clone().add(1, "day");

    while (!rule.daysOfWeek.includes(next.day())) {
      next.add(1, "day");
    }

    return next;
  }

  return fromDate.clone().add(rule.interval, rule.unit);
}
