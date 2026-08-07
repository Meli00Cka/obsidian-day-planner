import { isNotVoid } from "typed-assert";

import type { DayPlannerSettings } from "../../../../settings";
import { type EditableTimeBlock } from "../../../../time-block-types";
import type { PointerDateTime } from "../../../../types";
import * as t from "../../../../util/time-block-utils";
import { EditMode, type EditOperation } from "../types";

import { editBlocks } from "./edit-blocks";

function getEditType(mode: EditMode) {
  if (
    mode === EditMode.DRAG ||
    mode === EditMode.DRAG_AND_SHIFT_OTHERS ||
    mode === EditMode.DRAG_AND_SHRINK_OTHERS
  ) {
    return "move";
  }

  if (
    mode === EditMode.CREATE ||
    mode === EditMode.RESIZE ||
    mode === EditMode.RESIZE_AND_SHIFT_OTHERS ||
    mode === EditMode.RESIZE_AND_SHRINK_OTHERS
  ) {
    return "end";
  }

  return "start";
}

function getEditInteraction(mode: EditMode) {
  if (
    mode === EditMode.DRAG_AND_SHRINK_OTHERS ||
    mode === EditMode.RESIZE_AND_SHRINK_OTHERS ||
    mode === EditMode.RESIZE_FROM_TOP_AND_SHRINK_OTHERS
  ) {
    return "shrink";
  }

  if (
    mode === EditMode.DRAG_AND_SHIFT_OTHERS ||
    mode === EditMode.RESIZE_AND_SHIFT_OTHERS ||
    mode === EditMode.RESIZE_FROM_TOP_AND_SHIFT_OTHERS
  ) {
    return "push";
  }

  return "none";
}

export function transform(
  baseline: EditableTimeBlock[],
  operation: EditOperation,
  settings: DayPlannerSettings,
  pointerDateTime: PointerDateTime,
) {
  const result = baseline.slice();

  const isInBaseline = baseline.find((task) => task.id === operation.task.id);

  if (!isInBaseline) {
    result.push({
      ...operation.task,
      startTime: pointerDateTime.dateTime,
    });
  }

  const indexOfEditedTask = result.findIndex(
    (task) => task.id === operation.task.id,
  );

  if (pointerDateTime.type === "date") {
    const minAllDayDurationMinutes = 24 * 60;

    if (
      operation.task.isAllDayEvent &&
      operation.mode === EditMode.RESIZE_FROM_TOP
    ) {
      const currentEnd = t.getEndTime(operation.task);
      // Without this clamp, dragging the start handle past the due date
      // doesn't just refuse to shrink further — it silently teleports the
      // whole block to [pointerDate, pointerDate + 1 day], disconnected
      // from the due date the user was dragging toward. Clamping the
      // *start* itself (not just the resulting duration) keeps the due
      // date as the anchor, matching how the RESIZE (end-edge) branch
      // below already keeps the start date as its anchor.
      const latestAllowedStart = currentEnd
        .clone()
        .subtract(minAllDayDurationMinutes, "minutes");
      const requestedStart = pointerDateTime.dateTime.clone().startOf("day");
      const newStart = requestedStart.isAfter(latestAllowedStart)
        ? latestAllowedStart
        : requestedStart;

      return result.with(indexOfEditedTask, {
        ...operation.task,
        isAllDayEvent: true,
        startTime: newStart,
        durationMinutes: currentEnd.diff(newStart, "minutes"),
      });
    }

    if (operation.task.isAllDayEvent && operation.mode === EditMode.RESIZE) {
      const newEnd = pointerDateTime.dateTime
        .clone()
        .add(1, "day")
        .startOf("day");

      return result.with(indexOfEditedTask, {
        ...operation.task,
        isAllDayEvent: true,
        durationMinutes: Math.max(
          minAllDayDurationMinutes,
          newEnd.diff(operation.task.startTime, "minutes"),
        ),
      });
    }

    return result.with(indexOfEditedTask, {
      ...operation.task,
      isAllDayEvent: true,
      startTime: pointerDateTime.dateTime,
      // A task that was already all-day (e.g. a multi-day span) keeps its
      // duration when dragged — only a task becoming all-day for the first
      // time (e.g. dragging an unscheduled task onto the calendar) gets the
      // placeholder duration.
      durationMinutes: operation.task.isAllDayEvent
        ? operation.task.durationMinutes
        : 60,
    });
  }

  if (operation.task.isAllDayEvent) {
    // The task was all-day when this edit started, but the pointer has
    // now moved into the timed (hourly) area — the user is converting
    // it into a normal timed task by dragging or resizing it down. Its
    // original, day-scale duration doesn't make sense as a starting
    // point for a timed block, and the general move/resize reflow logic
    // below isn't meant for a block whose size changes by orders of
    // magnitude mid-edit. Drop it in as a simple, fixed-size block at
    // the pointer's position instead — same default duration a
    // brand-new task gets, resizable normally afterwards.
    result[indexOfEditedTask] = {
      ...operation.task,
      isAllDayEvent: false,
      startTime: pointerDateTime.dateTime,
      durationMinutes: settings.defaultDurationMinutes,
    };

    return result;
  }

  result[indexOfEditedTask] = {
    ...operation.task,
    isAllDayEvent: false,
  };

  const idToTaskLookup = new Map(result.map((it) => [it.id, it]));

  const editableBlocks = result
    .map((it) => ({
      id: it.id,
      start: it.startTime.unix(),
      end: t.getEndTime(it).unix(),
    }))
    .toSorted((a, b) => a.start - b.start);

  const transformed = editBlocks(
    editableBlocks,
    operation.task.id,
    pointerDateTime.dateTime.unix(),
    getEditType(operation.mode),
    getEditInteraction(operation.mode),
    settings.minimalDurationMinutes * 60,
  );

  return transformed.map((it) => {
    const task = idToTaskLookup.get(it.id);

    isNotVoid(task);

    return {
      ...task,
      startTime: window.moment.unix(it.start),
      durationMinutes: (it.end - it.start) / 60,
    };
  });
}
