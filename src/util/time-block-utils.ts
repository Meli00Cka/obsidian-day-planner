import { pipe } from "effect";
import type { Moment } from "moment";
import { get } from "svelte/store";

import { bullet, defaultDayFormat } from "../constants";
import { settings } from "../global-store/settings";
import { insertOrReplaceTimeRange } from "../parser/parser";
import {
  obsidianBlockIdRegExp,
  shortScheduledPropRegExp,
  startPropRegExp,
  timeRangeRegExp,
  timeRangeWithOptionalAlarmRegExp,
} from "../regexp";
import type { DayPlannerSettings } from "../settings";
import {
  isListItemSourced,
  isRemote,
  type EditableTimeBlock,
  type PlanTimeBlock,
  type RemoteTimeBlock,
  type TimeBlock,
  type UnwrittenTimeBlock,
  type WithDuration,
  type WriteDestination,
} from "../time-block-types";

import { getId } from "./id";
import {
  type Node,
  createMarkdownListTokens,
  getFirstLine,
  getFirstLineAsMarkdown,
  getIndentationForListParagraph,
  indentLines,
  removeListTokens,
} from "./markdown";
import * as m from "./moment";
import {
  addMinutes,
  getMinutesSinceMidnight,
  minutesToMoment,
  minutesToMomentOfDay,
} from "./moment";
import {
  deleteProps,
  removeStartDatePropFromText,
  setStartDatePropInText,
  updateScheduledPropInText,
} from "./props";
import { stripReminderOffsetCluster } from "./reminder-offsets";

export function getEndMinutes(timeBlock: {
  startTime: Moment;
  durationMinutes: number;
}) {
  return (
    getMinutesSinceMidnight(timeBlock.startTime) + timeBlock.durationMinutes
  );
}

export function getEndTime(timeBlock: {
  startTime: Moment;
  durationMinutes: number;
}) {
  return timeBlock.startTime.clone().add(timeBlock.durationMinutes, "minutes");
}

export function isWithDuration<T extends TimeBlock>(
  timeBlock: T,
): timeBlock is WithDuration<T> {
  return Object.hasOwn(timeBlock, "durationMinutes");
}

const keySeparator = ":";

function getRemoteTimeBlockIdentity(timeBlock: RemoteTimeBlock) {
  const key: string[] = [];

  key.push(
    timeBlock.calendar.name,
    timeBlock.startTime.toISOString(false),
    timeBlock.summary,
  );

  return key.join(keySeparator);
}

// todo: should remove?
export function getRenderKey(timeBlock: WithDuration<TimeBlock> | TimeBlock) {
  if (isRemote(timeBlock)) {
    return getRemoteTimeBlockIdentity(timeBlock);
  }

  const key: string[] = [];

  if (isWithDuration(timeBlock)) {
    key.push(
      String(getMinutesSinceMidnight(timeBlock.startTime)),
      String(getEndMinutes(timeBlock)),
    );
  }

  if (isListItemSourced(timeBlock)) {
    const {
      path,
      position: {
        start: { line },
      },
    } = timeBlock;

    key.push(path, String(line));
  }

  key.push(timeBlock.text);

  return key.join(keySeparator);
}

export function getNotificationKey(timeBlock: WithDuration<PlanTimeBlock>) {
  if (isRemote(timeBlock)) {
    return getRemoteTimeBlockIdentity(timeBlock);
  }

  const key: string[] = [];

  key.push(
    timeBlock.path,
    String(getMinutesSinceMidnight(timeBlock.startTime)),
    String(timeBlock.durationMinutes),
    timeBlock.text,
  );

  return key.join(keySeparator);
}

/**
 * Copies of tasks-plugin blocks go right under the original block, copies of
 * daily-note blocks get sent under the planner heading of the note matching
 * their start time.
 */
export function copy(
  original: WithDuration<EditableTimeBlock>,
): WithDuration<UnwrittenTimeBlock> {
  if (original.source === "unwritten") {
    throw new Error("Cannot copy unwritten time blocks");
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { path, position, ...withoutFileLocation } = original;

  return {
    ...withoutFileLocation,
    source: "unwritten",
    destination: getCopyDestination(original),
    id: getId(),
  };
}

function getCopyDestination(original: PlanTimeBlock): WriteDestination {
  return {
    type: "line",
    path: original.path,
    line: original.position.end.line + 1,
  };
}

export function createTimestamp(
  startMinutes: number,
  durationMinutes: number,
  format: string,
  separator = " - ",
) {
  const start = minutesToMoment(startMinutes);
  const end = addMinutes(start, durationMinutes);

  return `${start.format(format)}${separator}${end.format(format)}`;
}

export function getEmptyTimeBlocksForDay() {
  return { withTime: [], noTime: [] };
}

export function getDayKey(day: Moment) {
  return day.format(defaultDayFormat);
}

export function getDayKeysBetween(start: Moment, end: Moment) {
  const dayKeys: string[] = [];
  let current = start.clone().startOf("day");
  const last = end.clone().startOf("day");

  while (!current.isAfter(last, "day")) {
    dayKeys.push(getDayKey(current));
    current = current.add(1, "day");
  }

  return dayKeys;
}

export function toString(timeBlock: WithDuration<EditableTimeBlock>) {
  const updatedTimestamp = createTimestamp(
    getMinutesSinceMidnight(timeBlock.startTime),
    timeBlock.durationMinutes,
    get(settings).timestampFormat,
  );
  const listTokens = createMarkdownListTokens(timeBlock);

  const withUpdatedOrDeletedTimeRange = timeBlock.isAllDayEvent
    ? removeTimeRange(getFirstLine(timeBlock.text))
    : insertOrReplaceTimeRange(
        getFirstLine(timeBlock.text),
        updatedTimestamp,
        get(settings).newTaskFormat,
      );

  // A genuinely multi-day all-day task spans more than one calendar day
  // (internally, `end` is exclusive — one day past the inclusive due
  // day). For those, 📅 marks the due day and 🛫 marks the start day,
  // separately. For everything else — a plain timed task, or a
  // single-day all-day task — there's only one meaningful day, and 📅
  // alone marks it, same as it always has; any 🛫 left over from a task
  // that used to be multi-day gets cleaned up.
  const spansMultipleDays =
    timeBlock.isAllDayEvent &&
    getEndTime(timeBlock).diff(timeBlock.startTime, "days") > 1;

  const dueDayKey = spansMultipleDays
    ? getDayKey(getEndTime(timeBlock).clone().subtract(1, "day"))
    : getDayKey(timeBlock.startTime);

  const withUpdatedScheduledProp = updateScheduledPropInText(
    withUpdatedOrDeletedTimeRange,
    dueDayKey,
  );

  const updatedFirstLineText = spansMultipleDays
    ? setStartDatePropInText(
        withUpdatedScheduledProp,
        getDayKey(timeBlock.startTime),
      )
    : removeStartDatePropFromText(withUpdatedScheduledProp);

  return assembleListItemText(listTokens, updatedFirstLineText, timeBlock);
}

/**
 * Formats a brand-new task's text from the configurable `newTaskFormat`
 * template, replacing {task}/{time}/{date}. Unlike `toString()`, this
 * doesn't try to update an existing time range or scheduled prop in the
 * task's text — there isn't one yet, since the task has never been written
 * anywhere before.
 */
export function createInboxTaskText(
  timeBlock: UnwrittenTimeBlock,
  format: string,
) {
  const timestamp = createTimestamp(
    getMinutesSinceMidnight(timeBlock.startTime),
    timeBlock.durationMinutes,
    get(settings).timestampFormat,
  );
  const listTokens = createMarkdownListTokens(timeBlock);

  const firstLine = format
    .replace("{task}", getFirstLine(timeBlock.text))
    .replace("{time}", timestamp)
    .replace("{date}", getDayKey(timeBlock.startTime));

  return assembleListItemText(listTokens, firstLine, timeBlock);
}

function assembleListItemText(
  listTokens: string,
  firstLine: string,
  timeBlock: WithDuration<EditableTimeBlock>,
) {
  const paragraphs = timeBlock.text
    .split("\n")
    .slice(1)
    .map((line) => getIndentationForListParagraph() + line)
    .join("\n");

  let result = `${listTokens} ${firstLine}`;

  if (paragraphs) {
    result += "\n";
    result += paragraphs;
  }

  if (timeBlock.children && timeBlock.children.length > 0) {
    result += "\n";
    result += timeBlock.children
      .map((child) => getIndentedText(child, "\t"))
      .join("\n");
  }

  return result;
}

export function appendText(taskText: string, toAppend: string) {
  const blockIdMatch = taskText.match(obsidianBlockIdRegExp);

  if (blockIdMatch) {
    const blockId = blockIdMatch[0];

    return taskText.slice(0, blockIdMatch.index) + toAppend + blockId;
  }

  return taskText + toAppend;
}

export function create(props: {
  day: Moment;
  startMinutes: number;
  settings: DayPlannerSettings;
}): WithDuration<UnwrittenTimeBlock> {
  const { day, startMinutes, settings } = props;

  return {
    id: getId(),
    source: "unwritten",
    destination:
      settings.newTaskDestination === "dailyNote"
        ? { type: "plannerHeading" }
        : { type: "inbox" },
    durationMinutes: settings.defaultDurationMinutes,
    text: "New item",
    startTime: minutesToMomentOfDay(startMinutes, day),
    isAllDayEvent: false,
    symbol: "-",
    status: settings.taskStatusOnCreation,
  };
}

export function getOneLineSummary(timeBlock: TimeBlock) {
  if (isRemote(timeBlock)) {
    return timeBlock.summary;
  }

  return pipe(
    getFirstLine(timeBlock.text),
    stripReminderOffsetCluster,
    removeTimeRangeAndAlarm,
    removeScheduledAndStartMarkers,
  );
}

export function truncateToRange<T extends WithDuration<TimeBlock>>(
  timeBlock: T,
  range: m.Range,
): T {
  const start = timeBlock.startTime.clone().startOf("day");
  const end = getEndTime(timeBlock).clone().endOf("day");

  const startOfRange = range.start.clone().startOf("day");
  const endOfRange = range.end.clone().add(1, "day").startOf("day");

  const truncatedBase = { ...timeBlock };

  if (start.isBefore(startOfRange)) {
    truncatedBase.durationMinutes = getEndTime(timeBlock).diff(
      startOfRange,
      "minutes",
    );

    truncatedBase.startTime = startOfRange;
    truncatedBase.truncated = [...(truncatedBase.truncated ?? []), "left"];
  }

  if (end.isAfter(endOfRange)) {
    truncatedBase.durationMinutes = m.getDiffInMinutes(
      truncatedBase.startTime,
      endOfRange,
    );

    truncatedBase.truncated = [...(truncatedBase.truncated ?? []), "right"];
  }

  return truncatedBase;
}

export function removeTimeRange(text: string) {
  return text.replace(timeRangeRegExp, "").trim().replace(/\s+/g, " ");
}

/**
 * Display-only: unlike `removeTimeRange`, this also swallows a leading ⏰ so
 * the emoji doesn't linger on the calendar after its value is gone. Not used
 * when writing back to the file — only there would we want to keep the
 * emoji even when clearing a time range.
 */
export function removeTimeRangeAndAlarm(text: string) {
  return text
    .replace(timeRangeWithOptionalAlarmRegExp, "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Display-only: hides the ⏳/📅 scheduled marker and the 🛫 start marker
 * (each together with its date) from the calendar, since they recur on
 * every task and add no information once the task is already placed on the
 * right day.
 */
export function removeScheduledAndStartMarkers(text: string) {
  return text
    .replace(shortScheduledPropRegExp, "")
    .replace(startPropRegExp, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function isTimeEqual(a: EditableTimeBlock, b: EditableTimeBlock) {
  return (
    a.startTime.isSame(b.startTime) &&
    a.durationMinutes === b.durationMinutes &&
    a.isAllDayEvent === b.isAllDayEvent
  );
}

export function clamp<T extends WithDuration<TimeBlock>>(
  timeBlock: T,
  start: Moment,
  end: Moment,
): T {
  const clampedStartTime = timeBlock.startTime.isBefore(start)
    ? start
    : timeBlock.startTime;
  const endTime = getEndTime(timeBlock);
  const clampedEndTime = endTime.isAfter(end) ? end : endTime;
  const clampedDurationMinutes = clampedEndTime.diff(
    clampedStartTime,
    "minutes",
  );

  return {
    ...timeBlock,
    startTime: clampedStartTime,
    durationMinutes: clampedDurationMinutes,
  };
}

export function getBlockProps(timeBlock: TimeBlock) {
  const result: string[] = [];

  if (isRemote(timeBlock)) {
    result.push(timeBlock.calendar.name);
  }

  return result.join(` ${bullet} `);
}

export function toRenderableMarkdown(timeBlock: Node) {
  const formattedFirstLine = pipe(
    timeBlock,
    getFirstLineAsMarkdown,
    (node) => (timeBlock.status ? node : removeListTokens(node)),
    deleteProps,
    removeTimeRangeAndAlarm,
    removeScheduledAndStartMarkers,
  );

  const [, ...linesAfterFirst] = timeBlock.text.split("\n");

  const nestedListItems = timeBlock.children
    ?.map((child) => getIndentedText(child))
    .join("\n");

  return {
    listItem: formattedFirstLine,
    paragraphs: linesAfterFirst.join("\n"),
    nestedListItems,
  };
}

function getIndentedText(root: Node, parentIndentation: string = ""): string {
  const firstLine = getFirstLineAsMarkdown(root);
  const [, ...linesAfterFirst] = root.text.split("\n");

  let listItemLineWithParagraphs = parentIndentation + firstLine;

  if (linesAfterFirst.length > 0) {
    const indentedParagraphs = indentLines(
      linesAfterFirst,
      parentIndentation + getIndentationForListParagraph(),
    ).join("\n");

    listItemLineWithParagraphs += "\n";
    listItemLineWithParagraphs += indentedParagraphs;
  }

  return (root.children ?? []).reduce<string>((result, current) => {
    const indentation = "\t" + parentIndentation;

    return result + "\n" + getIndentedText(current, indentation);
  }, listItemLineWithParagraphs);
}

export function isCompleted(taskCheckmark?: string) {
  return taskCheckmark !== undefined && taskCheckmark.toLowerCase() === "x";
}
