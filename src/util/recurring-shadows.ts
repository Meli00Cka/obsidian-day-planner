import type { Moment } from "moment";
import type { Pos } from "obsidian";

import type { UnwrittenTimeBlock, WithDuration } from "../time-block-types";

import { getId } from "./id";
import type { RecurrenceRule } from "./recurrence";
import { getNextOccurrence, stripRecurrenceRule } from "./recurrence";
import * as t from "./time-block-utils";

export interface ShadowSourceTask {
  startTime: Moment;
  durationMinutes: number;
  isAllDayEvent?: boolean;
}

export interface ShadowOccurrence {
  startTime: Moment;
  durationMinutes: number;
  isAllDayEvent: boolean;
}

/**
 * What `materializeShadow` needs from a shadow. Deliberately a structural
 * shape rather than importing `RecurringShadow` from `index-selectors.ts`
 * — that file already imports from this one, so importing back would be
 * a real circular dependency. `RecurringShadow` satisfies this shape as
 * long as it carries `path`/`position`.
 */
export interface MaterializableShadow extends ShadowOccurrence {
  text: string;
  symbol: string;
  status: string;
  path: string;
  position: Pos;
}

/**
 * Turns a shadow into a real, non-recurring task ready to be written one
 * line above the source recurring task: same text minus the 🔁 clause,
 * same time/date as the specific occurrence the shadow was previewing.
 * Deliberately does not touch the source line at all — this only
 * *describes* a new line, matching `copy()`'s shape below (`source:
 * "unwritten"`, a `{ type: "line" }` destination), so it flows through
 * the exact same, already-tested write pipeline copies and new tasks do.
 */
export function materializeShadow(
  shadow: MaterializableShadow,
): WithDuration<UnwrittenTimeBlock> {
  const [firstLine, ...rest] = shadow.text.split("\n");
  const text = [stripRecurrenceRule(firstLine), ...rest].join("\n");

  return {
    text,
    symbol: shadow.symbol,
    status: shadow.status,
    startTime: shadow.startTime,
    durationMinutes: shadow.durationMinutes,
    isAllDayEvent: shadow.isAllDayEvent,
    source: "unwritten",
    destination: {
      type: "line",
      path: shadow.path,
      line: shadow.position.start.line,
    },
    id: getId(),
  };
}

// Defensive cap so a pathological input (shouldn't happen with a validly
// parsed rule, but cheap to guard against) can't hang the UI in a runaway
// loop — comfortably covers "every day" projected multiple decades out.
const maxIterations = 20_000;

/**
 * How many whole days the source task spans. 1 for a timed task or a
 * single-day all-day task (which, per the existing all-day representation,
 * gets a 60-minute placeholder duration rather than a real day-length one —
 * `getEndTime` alone would misreport those as spanning 0 days).
 */
function getSpanDays(task: ShadowSourceTask) {
  if (!task.isAllDayEvent) {
    return 1;
  }

  return Math.max(1, t.getEndTime(task).diff(task.startTime, "days"));
}

/**
 * The task's own due date — for a multi-day task this is its last day, not
 * its start day. This is what recurrence is calculated from, matching the
 * Tasks plugin's own due-date-first priority.
 */
function getReferenceDueDate(task: ShadowSourceTask, spanDays: number) {
  if (!task.isAllDayEvent) {
    return task.startTime;
  }

  return task.startTime
    .clone()
    .add(spanDays - 1, "days")
    .startOf("day");
}

function toShadowOccurrence(
  task: ShadowSourceTask,
  dueDate: Moment,
  spanDays: number,
): ShadowOccurrence {
  if (!task.isAllDayEvent) {
    return {
      startTime: dueDate,
      durationMinutes: task.durationMinutes,
      isAllDayEvent: false,
    };
  }

  const startTime = dueDate
    .clone()
    .subtract(spanDays - 1, "days")
    .startOf("day");

  return {
    startTime,
    // Single-day all-day tasks use the same 60-minute placeholder the rest
    // of the all-day handling already uses; multi-day tasks get their real,
    // exclusive-end span so the shadow stretches the same number of days.
    durationMinutes: spanDays === 1 ? 60 : spanDays * 24 * 60,
    isAllDayEvent: true,
  };
}

/**
 * Finds every future occurrence of a recurring task that overlaps
 * `visibleRange` — there's no cap on how far in the future that range can
 * be, since shadows are meant to remain useful for planning arbitrarily far
 * ahead. Preserves the source task's span (a multi-day task's shadows are
 * also multi-day, the same length).
 */
export function computeShadowOccurrences(
  rule: RecurrenceRule,
  sourceTask: ShadowSourceTask,
  visibleRange: { start: Moment; end: Moment },
): ShadowOccurrence[] {
  const spanDays = getSpanDays(sourceTask);
  const referenceDueDate = getReferenceDueDate(sourceTask, spanDays);

  const occurrences: ShadowOccurrence[] = [];
  let dueDate = referenceDueDate;

  for (let i = 0; i < maxIterations; i++) {
    dueDate = getNextOccurrence(rule, dueDate);

    if (dueDate.isAfter(visibleRange.end, "day")) {
      break;
    }

    const occurrence = toShadowOccurrence(sourceTask, dueDate, spanDays);
    const occurrenceEnd = t.getEndTime(occurrence);

    if (occurrenceEnd.isSameOrAfter(visibleRange.start, "day")) {
      occurrences.push(occurrence);
    }
  }

  return occurrences;
}
