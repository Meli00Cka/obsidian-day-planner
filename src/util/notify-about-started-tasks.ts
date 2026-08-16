import { emDash } from "../constants";
import type { DayPlannerSettings } from "../settings";
import type { TimeBlock, WithDuration } from "../time-block-types";
import type { DueReminder, ReminderOffset } from "../util/reminder-offsets";

import { getMinutesSinceMidnight } from "./moment";
import { createTimestamp, getOneLineSummary } from "./time-block-utils";

export function notifyAboutStartedTasks(
  timeBlocks: WithDuration<TimeBlock>[],
  settings: DayPlannerSettings,
) {
  if (typeof Notification === "undefined" || timeBlocks.length === 0) {
    return;
  }

  const firstTimeBlock = timeBlocks[0];
  const summary = getOneLineSummary(firstTimeBlock);
  const timestamp = createTimestamp(
    getMinutesSinceMidnight(firstTimeBlock.startTime),
    firstTimeBlock.durationMinutes,
    settings.timestampFormat,
    emDash,
  );

  new Notification(`Task started: ${summary}
${timestamp}`);
}

const unitToken: Record<ReminderOffset["unit"], string> = {
  minute: "m",
  hour: "h",
  day: "d",
  month: "mo",
  year: "y",
};

function formatOffsetLabel(offset: ReminderOffset) {
  const sign = offset.signedAmount < 0 ? "-" : "+";

  return `${sign}${Math.abs(offset.signedAmount)}${unitToken[offset.unit]}`;
}

/**
 * Fires one notification per due custom reminder, not just the first —
 * unlike `notifyAboutStartedTasks`, these are individually, deliberately
 * configured by the person writing the task, so silently dropping one
 * because another happened to come due on the same tick would be more
 * surprising than a rare double notification.
 */
export function notifyAboutDueReminders(
  dueReminders: DueReminder[],
  settings: DayPlannerSettings,
) {
  if (typeof Notification === "undefined") {
    return;
  }

  dueReminders.forEach(({ task, offset }) => {
    const summary = getOneLineSummary(task);
    const timestamp = createTimestamp(
      getMinutesSinceMidnight(task.startTime),
      task.durationMinutes,
      settings.timestampFormat,
      emDash,
    );

    new Notification(`Reminder (${formatOffsetLabel(offset)}): ${summary}
${timestamp}`);
  });
}
