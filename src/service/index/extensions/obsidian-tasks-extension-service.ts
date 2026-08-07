import { clockFormat } from "../../../constants";
import { getTimeFromLine } from "../../../parser/parser";
import { createId } from "../../../redux/index/index-slice";
import { scheduledPropRegExps, startPropRegExp } from "../../../regexp";
import type { DayPlannerSettings } from "../../../settings";
import { isTaskCache } from "../../../util/metadata";
import { strictParse } from "../../../util/moment";
import {
  getDayKey,
  getDayKeysBetween,
  getEndTime,
} from "../../../util/time-block-utils";
import type {
  ListItemIndexExtensionService,
  RawListItemEntryWithContext,
} from "../list-item-index-extension-service";

export class ObsidianTasksExtensionService
  implements ListItemIndexExtensionService
{
  constructor(private readonly settings: DayPlannerSettings) {}

  forFile() {
    return ({
      listItemCache,
      rawListItemEntry,
    }: RawListItemEntryWithContext) => {
      if (!isTaskCache(listItemCache)) {
        return {};
      }

      return {
        planEntries: this.getObsidianTasksEntries({
          firstLine: rawListItemEntry.text,
          parentId: rawListItemEntry.id,
        }),
      };
    };
  }

  private parseScheduledDateFromInlineProp(line: string) {
    for (const regexp of scheduledPropRegExps) {
      const dateMatch = line.match(regexp)?.groups?.["date"];

      if (dateMatch) {
        return strictParse(dateMatch);
      }
    }
  }

  private parseStartDateFromInlineProp(line: string) {
    const dateMatch = line.match(startPropRegExp)?.groups?.["date"];

    if (dateMatch) {
      return strictParse(dateMatch);
    }
  }

  private getObsidianTasksEntries(props: {
    firstLine: string;
    parentId: string;
  }) {
    const { firstLine, parentId } = props;

    const scheduledDate = this.parseScheduledDateFromInlineProp(firstLine);

    if (!scheduledDate) {
      return [];
    }

    const startDate = this.parseStartDateFromInlineProp(firstLine);

    if (startDate && startDate.isBefore(scheduledDate, "day")) {
      return [
        {
          id: createId(parentId, "tasks-scheduled"),
          dayKeys: getDayKeysBetween(startDate, scheduledDate),
          // todo P3: we can add parent id later
          parentId,
          source: "tasksPluginProp" as const,
          startDate: getDayKey(startDate),
          start: startDate.clone().startOf("day").format(clockFormat),
          // Exclusive end (start of the day *after* the due date), matching
          // how remote iCal all-day events already represent their span.
          // Using endOf("day") here instead would make every day-count
          // calculation downstream (multi-day-row's column span, the
          // single-vs-multi-day routing check) come out one short.
          end: scheduledDate
            .clone()
            .add(1, "day")
            .startOf("day")
            .format(clockFormat),
          isAllDay: true,
        },
      ];
    }

    const result = {
      id: createId(parentId, "tasks-scheduled"),
      dayKeys: [getDayKey(scheduledDate)],
      // todo P3: we can add parent id later
      parentId,
      source: "tasksPluginProp" as const,
      ...(startDate && { startDate: getDayKey(startDate) }),
    };

    const time = getTimeFromLine({
      line: firstLine,
      day: scheduledDate,
    });

    if (!time) {
      return [
        {
          ...result,
          start: scheduledDate.format(clockFormat),
          // Day-aligned, exclusive end — one day past the due day at
          // midnight — matching the convention used for genuinely
          // multi-day tasks below. A single-day all-day task is just a
          // multi-day task with a span of one; giving it a different,
          // non-day-aligned representation (e.g. a 1-hour placeholder)
          // breaks any math that anchors off this end time, such as
          // resizing the task's start date while keeping its due date
          // fixed.
          end: scheduledDate
            .clone()
            .add(1, "day")
            .startOf("day")
            .format(clockFormat),
          isAllDay: true,
        },
      ];
    }

    return [
      {
        ...result,
        start: time.startTime.format(clockFormat),
        // todo: duplication
        end: getEndTime({
          startTime: time.startTime,
          durationMinutes:
            time.durationMinutes ?? this.settings.defaultDurationMinutes,
        }).format(clockFormat),
      },
    ];
  }
}
