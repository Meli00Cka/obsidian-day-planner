import type { Moment } from "moment";

import type { TimeBlock, WithDuration } from "../../../time-block-types";
import * as t from "../../../util/time-block-utils";

function getDaySpanFromDurationMinutes(task: WithDuration<TimeBlock>) {
  return t.getEndTime(task).diff(task.startTime, "days");
}

export function getSpan(task: TimeBlock) {
  if (!t.isWithDuration(task)) {
    return 1;
  }

  // A day-diff floors instead of rounding, so any all-day task under 24h
  // (e.g. a plain `📅 <date>` task with no time in the line, which gets a
  // 1-hour placeholder duration — see obsidian-tasks-extension-service.ts)
  // would otherwise compute to a span of 0. `grid-column: N / span 0` is
  // an invalid CSS value, so the browser drops the whole grid-column
  // declaration and falls back to auto-placement instead of erroring —
  // which looks exactly like "task always lands in the leftmost column."
  return Math.max(1, getDaySpanFromDurationMinutes(task));
}

export function getColumnIndex(task: TimeBlock, dateRange: Moment[]) {
  const foundIndex = dateRange.findIndex((date) =>
    date.isSame(task.startTime, "day"),
  );

  if (foundIndex > -1) {
    return foundIndex + 1;
  }

  // the task starts before the first day in the range
  return 1;
}
