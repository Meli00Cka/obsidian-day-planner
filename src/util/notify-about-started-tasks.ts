import { emDash } from "../constants";
import type { DayPlannerSettings } from "../settings";
import type { TimeBlock, WithDuration } from "../time-block-types";
import type { DueReminder, ReminderOffset } from "../util/reminder-offsets";

import { getMinutesSinceMidnight } from "./moment";
import { createTimestamp, getOneLineSummary } from "./time-block-utils";

function buildTaskNotificationBody(
  timeBlock: WithDuration<TimeBlock>,
  settings: DayPlannerSettings,
) {
  const summary = getOneLineSummary(timeBlock);
  const timestamp = createTimestamp(
    getMinutesSinceMidnight(timeBlock.startTime),
    timeBlock.durationMinutes,
    settings.timestampFormat,
    emDash,
  );

  return `${summary}\n${timestamp}`;
}

/**
 * Fires one notification per newly-started task, not just the first —
 * several tasks can legitimately start on the same tick (e.g. a few all
 * scheduled for the same time), and silently dropping all but one of
 * them would mean some tasks just never notify at all.
 */
export function notifyAboutStartedTasks(
  timeBlocks: WithDuration<TimeBlock>[],
  settings: DayPlannerSettings,
) {
  if (typeof Notification === "undefined") {
    return;
  }

  timeBlocks.forEach((timeBlock) => {
    new Notification(
      `Task started: ${buildTaskNotificationBody(timeBlock, settings)}`,
    );
  });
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
    new Notification(
      `Reminder (${formatOffsetLabel(offset)}): ${buildTaskNotificationBody(task, settings)}`,
    );
  });
}
