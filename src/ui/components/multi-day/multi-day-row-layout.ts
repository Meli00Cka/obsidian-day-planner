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

  return getDaySpanFromDurationMinutes(task);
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
