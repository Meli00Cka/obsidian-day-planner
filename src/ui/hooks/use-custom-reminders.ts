import type { Moment } from "moment";
import { derived, get, type Readable } from "svelte/store";

import type { DayPlannerSettings } from "../../settings";
import type {
  PlanTimeBlock,
  TimeBlock,
  WithDuration,
} from "../../time-block-types";
import type { DueReminder } from "../../util/reminder-offsets";
import {
  getReminderMoments,
  parseReminderOffsets,
} from "../../util/reminder-offsets";
import { getNotificationKey } from "../../util/time-block-utils";

interface UseCustomRemindersProps {
  settings: Readable<DayPlannerSettings>;
  currentTime: Readable<Moment>;
  tasksWithTimeForToday: Readable<Array<WithDuration<TimeBlock>>>;
}

/**
 * Surfaces custom reminder offsets (see `util/reminder-offsets.ts`) the
 * moment they come due, alongside the normal start-time notification
 * (`useNewlyStartedTasks`) rather than instead of it — a single task can
 * have both a base reminder and one or more custom ones, unless it opts
 * out of the base one with an exclusivity flag.
 *
 * Unlike start-time notifications, an offset's moment can be well before
 * or after a task is actually "in progress", so this can't reuse that
 * hook's in-progress-set-diffing approach. Instead it tracks which
 * specific (task, offset) reminders have already fired in a set that
 * persists across ticks, and fires each one exactly once, whenever its
 * moment has arrived. Entries for tasks no longer in today's list at all
 * — day rolled over, task edited or deleted — get forgotten so this
 * doesn't grow unbounded over a long-running session.
 */
export function useCustomReminders(props: UseCustomRemindersProps) {
  const { settings, currentTime, tasksWithTimeForToday } = props;
  const firedReminderKeys = new Set<string>();

  return derived([settings, currentTime], ([$settings, $currentTime]) => {
    if (!$settings.showTaskNotification) {
      return [];
    }

    const tasks = get(tasksWithTimeForToday).filter<
      WithDuration<PlanTimeBlock>
    >(
      (task): task is PlanTimeBlock =>
        // Remote/iCal tasks don't have `.text` at all — there's no
        // Obsidian markdown line for a custom reminder offset to live
        // in, so there's nothing for this to parse for those.
        task.source !== "unwritten" && "text" in task,
    );

    const dueReminders: DueReminder[] = [];
    const liveKeys = new Set<string>();

    tasks.forEach((task) => {
      const { offsets } = parseReminderOffsets(task.text);

      if (offsets.length === 0) {
        return;
      }

      const notificationKey = getNotificationKey(task);
      const moments = getReminderMoments(task.startTime, offsets);

      offsets.forEach((offset, index) => {
        const key = `${notificationKey}::${index}`;

        liveKeys.add(key);

        if (
          !firedReminderKeys.has(key) &&
          moments[index].isSameOrBefore($currentTime)
        ) {
          dueReminders.push({ task, offset });
          firedReminderKeys.add(key);
        }
      });
    });

    firedReminderKeys.forEach((key) => {
      if (!liveKeys.has(key)) {
        firedReminderKeys.delete(key);
      }
    });

    return dueReminders;
  });
}
