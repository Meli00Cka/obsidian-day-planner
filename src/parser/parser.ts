import type { Moment } from "moment";
import { isNotVoid } from "typed-assert";

import { scheduledPropRegExps, timeRangeRegExp } from "../regexp";
import { getDiffInMinutes } from "../util/moment";

import { parseTime } from "./time";

// The substring a task's configured format template puts between
// `{task}` and `{time}` — "⏰" for the default `{task} ⏰ {time} 📅
// {date}`. Used so a freshly-added time marker (see
// insertOrReplaceTimeRange below) looks the same whether the task got
// its time from being created fresh or from an existing task being
// scheduled for the first time.
export function getTimeMarkerPrefix(format: string) {
  const taskPlaceholder = "{task}";
  const timePlaceholder = "{time}";

  const taskIndex = format.indexOf(taskPlaceholder);
  const timeIndex = format.indexOf(timePlaceholder);

  if (taskIndex === -1 || timeIndex === -1 || timeIndex <= taskIndex) {
    return "";
  }

  return format.slice(taskIndex + taskPlaceholder.length, timeIndex).trim();
}

// Replaces a line's existing time range in place, same as before. If
// there's no existing time marker to replace at all (e.g. converting an
// all-day task to timed, or scheduling a previously-unscheduled task
// for the first time), rather than bare-prepending "HH:MM - HH:MM"
// ahead of everything else, this inserts it using the same prefix the
// task's own format template would use, positioned right before the
// due-date marker if the task already has one.
export function insertOrReplaceTimeRange(
  line: string,
  timeRange: string,
  format: string,
) {
  if (timeRangeRegExp.test(line)) {
    return line.replace(timeRangeRegExp, timeRange);
  }

  const prefix = getTimeMarkerPrefix(format);
  const marker = prefix ? `${prefix} ${timeRange}` : timeRange;

  const scheduledRegExp = scheduledPropRegExps.find((regExp) =>
    regExp.test(line),
  );

  if (!scheduledRegExp) {
    return `${marker} ${line}`;
  }

  return line.replace(scheduledRegExp, `${marker} $&`);
}

export function getTimeFromLine({ line, day }: { line: string; day: Moment }) {
  const match = line.match(timeRangeRegExp);

  if (!match?.groups) {
    return null;
  }

  const {
    groups: { start, end },
  } = match;

  isNotVoid(
    start,
    "Expected to find 'start' group on a timestamp regexp match",
  );

  const startTime = parseTime(start, day);

  let durationMinutes: number | undefined;

  if (end) {
    const endTime = parseTime(end, day);

    // todo: handle edge, use default duration
    if (endTime.isAfter(startTime)) {
      durationMinutes = getDiffInMinutes(endTime, startTime);
    } else {
      durationMinutes = getDiffInMinutes(
        startTime,
        endTime.clone().add(1, "day"),
      );
    }
  }

  return {
    startTime,
    durationMinutes,
  };
}

export function compareTimestamps(a: string, b: string) {
  const now = window.moment();

  const aTime = getTimeFromLine({ line: a, day: now });
  const bTime = getTimeFromLine({ line: b, day: now });

  if (!aTime && !bTime) {
    return 0;
  }

  if (!aTime) {
    return 1;
  }

  if (!bTime) {
    return -1;
  }

  return aTime.startTime.diff(bTime.startTime);
}
