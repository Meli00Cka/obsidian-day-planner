import type { Moment } from "moment";

import { recurrenceRuleRegExp } from "../regexp";

export type RecurrenceUnit = "day" | "week" | "month" | "year";

export interface RecurrenceRule {
  interval: number;
  unit: RecurrenceUnit;
  /**
   * ISO weekday numbers (0 = Sunday .. 6 = Saturday) the recurrence is
   * pinned to — "every Monday", "every weekday", "every 3 weeks on
   * Saturday", "every week on Tuesday, Friday".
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
// "every [N] week(s) on <day>[, <day>[, and <day>]]" — the Tasks plugin's
// own documented pattern for combining an interval with specific weekdays
// (e.g. "every 3 weeks on Friday", "every week on Tuesday, Friday").
const weekdayListRuleRegExp = new RegExp(
  `^every (\\d+)? ?weeks? on ((?:${weekday})(?:\\s*,?\\s*(?:and\\s*)?(?:${weekday}))*)$`,
);

/**
 * Parses a task's text for a 🔁 recurrence rule. Verified against the
 * Tasks plugin's own documentation (publish.obsidian.md/tasks).
 *
 * Supports: "every [N] day(s)/week(s)/month(s)/year(s)", "every <weekday>",
 * "every weekday", and "every [N] week(s) on <day1>[, <day2>, ...]" — each
 * with an optional trailing "when done". This deliberately doesn't cover
 * the plugin's day-of-month / Nth-weekday-of-month / month-name patterns
 * (e.g. "every month on the last Friday", "every January on the 15th") —
 * those are real, valid Tasks-plugin syntax, just not supported here yet.
 * Any rule outside this set returns `undefined` rather than a guess, so
 * no shadow renders for it — same as a task with no recurrence at all.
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

  const weekdayListMatch = rule.match(weekdayListRuleRegExp);

  if (weekdayListMatch) {
    const days = weekdayListMatch[2]
      .split(/\s*,\s*|\s+and\s+/)
      .map((day) => weekdayNames[day])
      .filter((day) => day !== undefined)
      .sort((a, b) => a - b);

    return {
      interval: weekdayListMatch[1] ? Number(weekdayListMatch[1]) : 1,
      unit: "week",
      daysOfWeek: days,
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
 * current scheduled date, which is assumed to already fall on one of
 * `daysOfWeek` when that's set) for a parsed rule.
 */
export function getNextOccurrence(rule: RecurrenceRule, fromDate: Moment) {
  if (rule.daysOfWeek) {
    // A single pinned weekday with a real interval ("every 3 weeks on
    // Friday"): since fromDate is already on that weekday, stepping by
    // the interval in weeks lands correctly on the next one.
    if (rule.daysOfWeek.length === 1 && rule.interval > 1) {
      return fromDate.clone().add(rule.interval, "weeks");
    }

    // Multiple pinned weekdays ("every week on Tuesday, Friday") or a
    // plain single weekday/weekday-only rule: just find the next matching
    // day. Doesn't account for interval > 1 combined with multiple
    // weekdays — the Tasks plugin's own docs don't demonstrate that
    // combination either, so this is a reasonable, documented boundary
    // rather than an attempt at exact rrule-level precision.
    const next = fromDate.clone().add(1, "day");

    while (!rule.daysOfWeek.includes(next.day())) {
      next.add(1, "day");
    }

    return next;
  }

  return fromDate.clone().add(rule.interval, rule.unit);
}

/**
 * Removes the whole 🔁 clause (marker + rule text) from a task's first
 * line, collapsing the leftover double space where it used to sit. Used
 * when materializing a real, non-recurring task out of a shadow — the
 * result should read exactly like the source task minus the recurrence,
 * not like the source task with an empty gap in it.
 */
export function stripRecurrenceRule(line: string) {
  return line.replace(recurrenceRuleRegExp, "").replace(/ {2,}/g, " ").trim();
}
