import { describe, expect, test } from "vitest";

import { createDeleteTaskHandler } from "../../src/create-update-handler";
import { defaultSettingsForTests } from "../../src/settings";
import type { PlanTimeBlock } from "../../src/time-block-types";
import { getPathToDiff } from "../util/diff";

import { setUp } from "./util/setup";

describe("Deleting tasks", () => {
  test("Deletes a task, leaving the rest of the file untouched", async () => {
    const { vault, findByText, periodicNotes, transactionWriter } = await setUp(
      {
        visibleDays: ["2025-07-19"],
      },
    );

    const deleteTask = createDeleteTaskHandler({
      settings: () => defaultSettingsForTests,
      periodicNotes,
      transactionWriter,
      onConfirmed: () => {},
    });

    await deleteTask(
      findByText("List item under planner heading") as PlanTimeBlock,
    );

    expect(getPathToDiff(vault.initialState, vault.state)).toMatchSnapshot();
  });

  test("Deletes a parent task together with its nested child, without touching sibling tasks", async () => {
    const { vault, findByText, periodicNotes, transactionWriter } = await setUp(
      {
        visibleDays: ["2025-07-28"],
      },
    );

    const deleteTask = createDeleteTaskHandler({
      settings: () => defaultSettingsForTests,
      periodicNotes,
      transactionWriter,
      onConfirmed: () => {},
    });

    await deleteTask(findByText("Parent") as PlanTimeBlock);

    expect(getPathToDiff(vault.initialState, vault.state)).toMatchSnapshot();
  });
});
