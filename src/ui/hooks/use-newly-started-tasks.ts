import { Array } from "effect";
import type { Moment } from "moment";
import { derived, get, type Readable } from "svelte/store";

import type { DayPlannerSettings } from "../../settings";
import type {
  PlanTimeBlock,
  TimeBlock,
  WithDuration,
} from "../../time-block-types";
import { parseReminderOffsets } from "../../util/reminder-offsets";
import { getEndTime, getNotificationKey } from "../../util/time-block-utils";

interface UseNewlyStartedTasksProps {
  settings: Readable<DayPlannerSettings>;
  currentTime: Readable<Moment>;
  tasksWithTimeForToday: Readable<Array<WithDuration<TimeBlock>>>;
}

export function useNewlyStartedTasks(props: UseNewlyStartedTasksProps) {
  const { settings, currentTime, tasksWithTimeForToday } = props;
  let previousTasksInProgress: Array<WithDuration<PlanTimeBlock>> = [];

  return derived([settings, currentTime], ([$settings, $currentTime]) => {
    if (!$settings.showTaskNotification) {
      return [];
    }

    const tasksInProgress = get(tasksWithTimeForToday).filter<
      WithDuration<PlanTimeBlock>
    >(
      (task): task is PlanTimeBlock =>
        task.startTime.isBefore($currentTime) &&
        getEndTime(task).isAfter($currentTime) &&
        task.source !== "unwritten" &&
        // A task with an exclusive custom reminder ("O-5m", etc.) opts
        // out of the normal start-time notification entirely — it only
        // wants its own custom-offset reminders, handled separately by
        // useCustomReminders. Checked via an `in` guard rather than a
        // `source` check, deliberately — this needs to keep matching
        // exactly the same tasks the checks above already did (which,
        // per getNotificationKey's own remote-task branch just below,
        // can include remote/iCal tasks that don't have `.text` at all)
        // and only additionally exclude ones that do have parseable
        // text and turn out to be exclusive.
        (!("text" in task) || !parseReminderOffsets(task.text).exclusive),
    );

    const newlyStarted = Array.differenceWith<WithDuration<PlanTimeBlock>>(
      (a, b) => getNotificationKey(a) === getNotificationKey(b),
    )(tasksInProgress, previousTasksInProgress);

    previousTasksInProgress = tasksInProgress;

    return newlyStarted;
  });
}
