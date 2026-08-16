import type { Moment } from "moment";

import {
  reminderOffsetClusterRegExp,
  reminderOffsetTokenRegExp,
  timeRangeRegExp,
} from "../regexp";
import type { PlanTimeBlock, WithDuration } from "../time-block-types";

/**
 * Custom reminder offsets, glued onto the end of a task's time range —
 * e.g. `⏰ 15:00 - 15:30 -5m+1h` for a reminder 5 minutes before start and
 * another 1 hour after, or `⏰ 15:00 - 15:30 O-5m+1h` for the same two
 * reminders but *instead of* the normal start-time reminder, not in
 * addition to it. Units: m(inute), h(our), d(ay), mo(nth), y(ear).
 *
 * This mirrors the parser from the companion Android app exactly (same
 * regex shape, same semantics) — the syntax needs to parse identically on
 * both sides, since the same task text is read by both. Anchored to
 * wherever the plugin's own (more permissive, 12h/24h-aware) time range
 * match ends, rather than requiring a literal "⏰" immediately before it,
 * since the rest of this plugin's parsing doesn't require that either.
 */

export type ReminderOffsetUnit = "minute" | "hour" | "day" | "month" | "year";

export interface ReminderOffset {
  signedAmount: number;
  unit: ReminderOffsetUnit;
}

export interface ParsedReminders {
  offsets: ReminderOffset[];
  /**
   * True when the task's normal, start-time reminder should be skipped
   * in favor of only the offsets above. False whenever there's no
   * exclusivity flag, and also whenever there's a flag but no actual
   * offsets follow it (a stray "O" alone doesn't skip anything).
   */
  exclusive: boolean;
}

export interface DueReminder {
  task: WithDuration<PlanTimeBlock>;
  offset: ReminderOffset;
}

const noReminders: ParsedReminders = { offsets: [], exclusive: false };

const unitByToken: Record<string, ReminderOffsetUnit> = {
  m: "minute",
  h: "hour",
  d: "day",
  mo: "month",
  y: "year",
};

export function parseReminderOffsets(text: string): ParsedReminders {
  const timeRangeMatch = timeRangeRegExp.exec(text);

  if (!timeRangeMatch) {
    return noReminders;
  }

  const afterTimeRange = text.slice(
    timeRangeMatch.index + timeRangeMatch[0].length,
  );
  const clusterMatch = reminderOffsetClusterRegExp.exec(afterTimeRange);

  if (!clusterMatch) {
    return noReminders;
  }

  const [, flag, tokens] = clusterMatch;
  const offsets = [...tokens.matchAll(reminderOffsetTokenRegExp)].map(
    ([, sign, amount, unitToken]) => ({
      signedAmount: sign === "-" ? -Number(amount) : Number(amount),
      unit: unitByToken[unitToken],
    }),
  );

  return {
    offsets,
    exclusive: Boolean(flag) && offsets.length > 0,
  };
}

/**
 * Display-only: removes a reminder offset cluster (`-5m`, `O-5m+1h`, ...)
 * from a task's text, so it doesn't linger as clutter once its value has
 * already been read. Meant to run *before* stripping the time range
 * itself — like `parseReminderOffsets`, it locates the cluster by where
 * the time range ends, so the time range needs to still be there to find
 * it relative to.
 */
export function stripReminderOffsetCluster(text: string) {
  const timeRangeMatch = timeRangeRegExp.exec(text);

  if (!timeRangeMatch) {
    return text;
  }

  const afterTimeRangeIndex = timeRangeMatch.index + timeRangeMatch[0].length;
  const afterTimeRange = text.slice(afterTimeRangeIndex);
  const clusterMatch = reminderOffsetClusterRegExp.exec(afterTimeRange);

  if (!clusterMatch) {
    return text;
  }

  return (
    text.slice(0, afterTimeRangeIndex) +
    text.slice(afterTimeRangeIndex + clusterMatch[0].length)
  );
}

/**
 * The absolute moments each offset points to, relative to a task's own
 * start time — e.g. a "-5m" offset on a task starting at 15:00 becomes
 * 14:55 the same day.
 */
export function getReminderMoments(
  startTime: Moment,
  offsets: ReminderOffset[],
) {
  return offsets.map((offset) =>
    startTime.clone().add(offset.signedAmount, offset.unit),
  );
}
