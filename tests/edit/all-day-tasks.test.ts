import moment from "moment";
import { get } from "svelte/store";
import { test, expect, describe } from "vitest";

import type {
  EditableTimeBlock,
  WithDuration,
} from "../../src/time-block-types";
import { EditMode } from "../../src/ui/hooks/use-edit/types";
import * as t from "../../src/util/time-block-utils";

import {
  baseTasks,
  day,
  multiDayTask,
  nextDay,
  tasksWithUnscheduledTask,
} from "./util/fixtures";
import { setUp } from "./util/setup";

describe("all-day tasks", () => {
  const range = {
    start: day,
    end: nextDay,
  };

  test("an unscheduled task gets moved to another day", () => {
    const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
      setUp({
        tasks: tasksWithUnscheduledTask,
      });

    const task = tasksWithUnscheduledTask[0];

    handlers.handleGripMouseDown(task, EditMode.DRAG);
    moveCursorTo(moment("2023-01-02 01:00"), "date");

    expect(get(getDisplayedAllDayTasksForMultiDayRow)(range)).toMatchObject([
      {
        ...task,
        startTime: moment("2023-01-02 01:00"),
      },
    ]);
  });

  test("a scheduled task changes its type to all-day", () => {
    const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
      setUp({ tasks: baseTasks });

    const task = baseTasks[0];

    handlers.handleGripMouseDown(task, EditMode.DRAG);
    moveCursorTo(task.startTime, "date");

    expect(get(getDisplayedAllDayTasksForMultiDayRow)(range)).toMatchObject([
      {
        ...task,
        isAllDayEvent: true,
      },
    ]);
  });

  test("can copy a scheduled task to all-day", () => {
    const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
      setUp({ tasks: baseTasks });

    const task = baseTasks[0];

    if (task.source === "unwritten") {
      throw new Error("The fixture task must be a written one");
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { path, position, ...taskWithoutFileLocation } = task;

    handlers.handleGripMouseDown(t.copy(task), EditMode.DRAG);
    moveCursorTo(task.startTime, "date");

    expect(get(getDisplayedAllDayTasksForMultiDayRow)(range)).toMatchObject([
      {
        ...taskWithoutFileLocation,
        source: "unwritten",
        destination: { type: "line", path: task.path, line: 1 },
        id: expect.any(String),
        isAllDayEvent: true,
      },
    ]);
  });

  describe("multi-day tasks", () => {
    const multiDayRange = { start: day, end: moment("2023-01-10") };

    function getMultiDayResult(
      selector: ReturnType<
        typeof setUp
      >["getDisplayedAllDayTasksForMultiDayRow"],
    ) {
      const [result] = get(selector)(multiDayRange);

      return result as WithDuration<EditableTimeBlock>;
    }

    test("dragging the whole block preserves its duration", () => {
      const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
        setUp({ tasks: [multiDayTask] });

      handlers.handleGripMouseDown(multiDayTask, EditMode.DRAG);
      moveCursorTo(moment("2023-01-03 00:00"), "date");

      expect(
        get(getDisplayedAllDayTasksForMultiDayRow)(multiDayRange),
      ).toMatchObject([
        {
          startTime: moment("2023-01-03 00:00"),
          durationMinutes: multiDayTask.durationMinutes,
        },
      ]);
    });

    test("resizing from the start adjusts the start day and keeps the due date fixed", () => {
      const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
        setUp({ tasks: [multiDayTask] });

      const originalEnd = t.getEndTime(multiDayTask);

      handlers.handleResizerMouseDown(multiDayTask, EditMode.RESIZE_FROM_TOP);
      moveCursorTo(moment("2023-01-02 00:00"), "date");

      const result = getMultiDayResult(getDisplayedAllDayTasksForMultiDayRow);

      expect(result.startTime.format()).toBe(
        moment("2023-01-02 00:00").format(),
      );
      expect(t.getEndTime(result).format()).toBe(originalEnd.format());
    });

    test("resizing from the end adjusts the due date and keeps the start fixed", () => {
      const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
        setUp({ tasks: [multiDayTask] });

      handlers.handleResizerMouseDown(multiDayTask, EditMode.RESIZE);
      moveCursorTo(moment("2023-01-08 00:00"), "date");

      const result = getMultiDayResult(getDisplayedAllDayTasksForMultiDayRow);

      expect(result.startTime.format()).toBe(multiDayTask.startTime.format());
      expect(t.getEndTime(result).format()).toBe(
        moment("2023-01-09 00:00").format(),
      );
    });

    test("resizing never collapses the span below one day", () => {
      const { handlers, moveCursorTo, getDisplayedAllDayTasksForMultiDayRow } =
        setUp({ tasks: [multiDayTask] });

      handlers.handleResizerMouseDown(multiDayTask, EditMode.RESIZE_FROM_TOP);
      // Drag the start past the original due date (2023-01-06), but still
      // within the visible range being queried below.
      moveCursorTo(moment("2023-01-08 00:00"), "date");

      const result = getMultiDayResult(getDisplayedAllDayTasksForMultiDayRow);

      expect(result.durationMinutes).toBe(24 * 60);
      // The start must clamp to one day before the (unchanged) due date —
      // not jump to wherever the pointer currently is. Before this fix,
      // startTime would land on 2023-01-08 (the pointer's position), which
      // put the whole block a day *after* its own due date.
      expect(result.startTime.format()).toBe(
        moment("2023-01-05 00:00").format(),
      );
      expect(t.getEndTime(result).format()).toBe(
        moment("2023-01-06 00:00").format(),
      );
    });

    test("dragging an all-day task down into the hourly timeline converts it to a normal-sized timed task", () => {
      // Regression test: this used to preserve the task's original
      // day-scale duration into the timed reflow logic, which produced a
      // zero-duration task (visually "02:30 - 02:30") instead of
      // something usable.
      const { handlers, moveCursorTo, dayToDisplayedTasks } = setUp({
        tasks: [multiDayTask],
      });

      handlers.handleGripMouseDown(multiDayTask, EditMode.DRAG);
      moveCursorTo(moment("2023-01-01 14:00"), "dateTime");

      expect(get(dayToDisplayedTasks)).toMatchObject({
        [day.format("YYYY-MM-DD")]: {
          withTime: [
            {
              isAllDayEvent: false,
              startTime: moment("2023-01-01 14:00"),
              durationMinutes: 30,
            },
          ],
        },
      });
    });
  });
});
