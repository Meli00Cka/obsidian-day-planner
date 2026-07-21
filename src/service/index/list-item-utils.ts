import type { ListItemCache } from "obsidian";
import { isNotVoid } from "typed-assert";

import {
  createTaskEntryId,
  type DenormalizedListItemEntry,
} from "../../redux/index/index-slice";
import { listItemRegExp } from "../../regexp";
import { getFirstLine } from "../../util/markdown";
import { getTextAtPosition } from "../../util/metadata";

export function flatten<T extends { children?: T[]; id: string }>(
  node: T,
): Array<Omit<T, "children"> & { childIds?: string[] }> {
  const { children, ...rest } = node;

  return [
    {
      ...rest,
      ...(children
        ? { childIds: (children ?? []).map((child) => child.id) }
        : {}),
    },
    ...(children ?? []).flatMap(flatten),
  ];
}

function parseListItemLine(line: string) {
  const match = line.match(listItemRegExp);
  const groups = match?.groups;

  if (!groups) {
    // Obsidian's own list-item metadata can, in practice, include an entry
    // whose captured text doesn't start with a recognizable bullet marker
    // (seen with large/loosely-formatted nested content under a task).
    // Previously this threw, which silently took down indexing for the
    // *entire file* — every task in it, not just this one line. Degrade
    // gracefully instead: treat it as plain, non-task text, so the rest of
    // the file — including this item's own parent task — still indexes.
    return { task: undefined, symbol: "-", text: line.trim() };
  }

  const { symbol, text = "", task } = groups;

  isNotVoid(symbol);

  return { task, symbol, text: text.trim() };
}

export function createListItemEntry(props: {
  path: string;
  contents: string;
  listItemCache: ListItemCache;
}): DenormalizedListItemEntry {
  const { path, listItemCache, contents } = props;

  const id = createTaskEntryId(path, listItemCache.position.start.line);

  const fullListItemText = getTextAtPosition(contents, listItemCache.position);
  const rawFirstLine = getFirstLine(fullListItemText);

  const { text: firstLineText, symbol, task } = parseListItemLine(rawFirstLine);

  const trimmedLinesAfterFirst = fullListItemText
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .join("\n");

  const listItemTextInIndex =
    trimmedLinesAfterFirst.length > 0
      ? firstLineText + "\n" + trimmedLinesAfterFirst
      : firstLineText;

  return {
    id,
    text: listItemTextInIndex,
    symbol,
    task,
    position: listItemCache.position,
    path,
    children: [],
    logEntries: [],
    planEntries: [],
  };
}
