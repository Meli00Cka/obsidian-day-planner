import type { ListItemCache } from "obsidian";
import { test, expect } from "vitest";

import { createListItemEntry } from "../src/service/index/list-item-utils";

test("Doesn't throw when a list item's captured text has no recognizable bullet marker", () => {
  // Obsidian's own list-item metadata can, in practice, include an entry
  // whose position captures text that doesn't start with a bullet symbol —
  // seen with large/loosely-formatted nested content under a task. This
  // used to throw and silently take down indexing for the entire file.
  const parentLine = "- [ ] Parent task";
  const malformedLine =
    "Not a bullet - just a huge block of continuation text that Obsidian somehow tracked as its own list item, with no leading marker of its own.";
  const contents = `${parentLine}\n${malformedLine}\n`;

  const malformedLineStart = contents.indexOf(malformedLine);
  const malformedLineEnd = malformedLineStart + malformedLine.length;

  const malformedListItemCache: ListItemCache = {
    position: {
      start: { line: 1, col: 0, offset: malformedLineStart },
      end: { line: 1, col: malformedLine.length, offset: malformedLineEnd },
    },
    parent: 0,
  };

  expect(() =>
    createListItemEntry({
      path: "test.md",
      contents,
      listItemCache: malformedListItemCache,
    }),
  ).not.toThrow();

  const entry = createListItemEntry({
    path: "test.md",
    contents,
    listItemCache: malformedListItemCache,
  });

  expect(entry.task).toBeUndefined();
  expect(entry.symbol).toBe("-");
  expect(entry.text).toContain("Not a bullet");
});

test("Still parses a normal task line correctly", () => {
  const line = "- [ ] Buy milk";
  const contents = `${line}\n`;

  const listItemCache: ListItemCache = {
    position: {
      start: { line: 0, col: 0, offset: 0 },
      end: { line: 0, col: line.length, offset: line.length },
    },
    parent: -1,
    task: " ",
  };

  const entry = createListItemEntry({
    path: "test.md",
    contents,
    listItemCache,
  });

  expect(entry.symbol).toBe("-");
  expect(entry.task).toBe(" ");
  expect(entry.text).toContain("Buy milk");
});
