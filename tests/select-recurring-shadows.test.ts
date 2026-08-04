import { describe, expect, test } from "vitest";

import { computeRecurringShadows } from "../src/redux/index/index-selectors";
import type { ListItemEntry, PlanEntry } from "../src/redux/index/index-slice";

function createEntries(props: {
  planEntry?: Partial<PlanEntry>;
  listItemEntry?: Partial<ListItemEntry>;
}) {
  const planEntry: PlanEntry = {
    id: "plan-1",
    parentId: "item-1",
    start: "2026-08-01 15:20:00",
    dayKeys: ["2026-08-01"],
    source: "tasksPluginProp",
    ...props.planEntry,
  };

  const listItemEntry: ListItemEntry = {
    id: "item-1",
    path: "tasks.md",
    text: "Water plants ⏰ 15:20 - 15:30 🔁 every week 📅 2026-08-01",
    symbol: "-",
    task: " ",
    position: {
      start: { line: 0, col: 0, offset: 0 },
      end: { line: 0, col: 0, offset: 0 },
    },
    ...props.listItemEntry,
  };

  return {
    planEntriesById: { [planEntry.id]: planEntry },
    listItemEntriesById: { [listItemEntry.id]: listItemEntry },
  };
}

describe("computeRecurringShadows", () => {
  test("Produces a shadow for a recognized, still-open recurring task", () => {
    const { planEntriesById, listItemEntriesById } = createEntries({});

    const result = computeRecurringShadows(
      planEntriesById,
      listItemEntriesById,
      {
        start: window.moment("2026-08-05"),
        end: window.moment("2026-08-12"),
      },
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      text: "Water plants ⏰ 15:20 - 15:30 🔁 every week 📅 2026-08-01",
      sourceTaskId: "plan-1",
      source: "recurringShadow",
      startTime: window.moment("2026-08-08 15:20"),
    });
  });

  test("Produces nothing for a task with no recurrence marker", () => {
    const { planEntriesById, listItemEntriesById } = createEntries({
      listItemEntry: { text: "Water plants ⏰ 15:20 - 15:30 📅 2026-08-01" },
    });

    const result = computeRecurringShadows(
      planEntriesById,
      listItemEntriesById,
      {
        start: window.moment("2026-08-05"),
        end: window.moment("2026-08-12"),
      },
    );

    expect(result).toEqual([]);
  });

  test("Produces nothing for a completed recurring task", () => {
    const { planEntriesById, listItemEntriesById } = createEntries({
      listItemEntry: { task: "x" },
    });

    const result = computeRecurringShadows(
      planEntriesById,
      listItemEntriesById,
      {
        start: window.moment("2026-08-05"),
        end: window.moment("2026-08-12"),
      },
    );

    expect(result).toEqual([]);
  });

  test("Produces nothing for an unrecognized recurrence pattern", () => {
    const { planEntriesById, listItemEntriesById } = createEntries({
      listItemEntry: {
        text: "Water plants 🔁 every month on the last Friday 📅 2026-08-01",
      },
    });

    const result = computeRecurringShadows(
      planEntriesById,
      listItemEntriesById,
      {
        start: window.moment("2026-08-05"),
        end: window.moment("2026-08-12"),
      },
    );

    expect(result).toEqual([]);
  });
});
