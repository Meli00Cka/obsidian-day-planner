import { isNotVoid } from "typed-assert";

import { codeFence, indentBeforeListParagraph } from "../constants";
import {
  checkboxRegExp,
  headingRegExp,
  listTokenWithSpacesRegExp,
} from "../regexp";
import type { DayPlannerSettings } from "../settings";
import type { ListItemTokens } from "../time-block-types";

const baseIndentation = "\t";

export function toggleCheckbox(line: string) {
  if (line.includes("[ ]")) {
    return line.replace("[ ]", "[x]");
  }

  return line.replace("[x]", "[ ]");
}

export function createHeading(level: number, text: string) {
  return `${"#".repeat(level)} ${text}`;
}

export function updateLine(
  contents: string,
  lineNumber: number,
  editFn: (line: string) => string,
) {
  const lines = contents.split("\n");
  const originalLine = lines[lineNumber];

  isNotVoid(
    originalLine,
    `No line #${lineNumber} in text with ${lines.length} lines`,
  );

  lines[lineNumber] = editFn(originalLine);

  return lines.join("\n");
}

export function indentLines(lines: string[], indentation: string) {
  return lines.map((line) => indentation + line);
}

export function indent(text: string, indentation: string) {
  return indentLines(text.split("\n"), indentation).join("\n");
}

export function getFirstLine(text: string) {
  const firstLine = text.split("\n")[0];

  isNotVoid(firstLine);

  return firstLine;
}

export function getLinesAfterFirst(text: string) {
  return text.split("\n").slice(1).join("\n");
}

export function removeMarkdownExtension(path: string) {
  return path.replace(/\.md$/, "");
}

export function removeListTokens(text: string) {
  return text
    .replace(listTokenWithSpacesRegExp, "")
    .replace(checkboxRegExp, "");
}

// todo: account for user settings
export function createIndentation(level: number) {
  return baseIndentation.repeat(level);
}

export function checkbox(status: string) {
  return `[${status}]`;
}

export function appendHeading(contents: string, heading: string) {
  let result = contents;

  if (contents.length > 0) {
    result = result.trimEnd();
    result = result.concat("\n", "\n");
  }

  return result.concat(heading, "\n", "\n");
}

/**
 * We need to limit our updates to the scope of the heading because mdast-util-to-markdown breaks invalid markdown that we see in user templates.
 */
export function applyScopedUpdates(
  contents: string,
  headingScope: string,
  updateFn: (scopedContents: string) => string,
  settings?: { createHeading: boolean; settings: DayPlannerSettings },
) {
  if (headingScope.trim().length === 0) {
    return contents;
  }

  const heading = findHeading(contents, headingScope);

  if (heading?.start === undefined) {
    if (settings?.createHeading) {
      const { plannerHeadingLevel, plannerHeading } = settings.settings;
      const withHeading = appendHeading(
        contents,
        createHeading(plannerHeadingLevel, plannerHeading),
      );

      return applyScopedUpdates(withHeading, headingScope, updateFn);
    }

    return contents;
  }

  const lines = contents.split("\n");
  const beforeHeading = lines.slice(0, heading.start);
  const afterHeadingIndex = heading.start + heading.length;
  const toUpdate = lines.slice(heading.start, afterHeadingIndex).join("\n");
  const afterHeading = lines.slice(afterHeadingIndex);

  const updated = updateFn(toUpdate).split("\n");

  return beforeHeading.concat(updated, afterHeading).join("\n");
}

/**
 * Where a line should be inserted so a new Inbox task always ends up at
 * the top, without the file ever going through mdast at all — no
 * parse/reserialize round-trip means nothing else in the file (YAML
 * frontmatter, tags, unrelated formatting) is at risk of being rewritten
 * by it, which is the whole reason this exists instead of reusing the
 * scoped-mdast mechanism above. "Top" means right before the first
 * existing list item, after skipping frontmatter if there is any — a
 * file with no list yet gets the new task at that same starting point.
 */
export function getInboxInsertionLine(lines: string[]) {
  const searchStart = getFrontmatterEnd(lines);

  const firstListItemIndex = lines
    .slice(searchStart)
    .findIndex((line) => listTokenWithSpacesRegExp.test(line));

  return firstListItemIndex === -1
    ? searchStart
    : searchStart + firstListItemIndex;
}

/**
 * Index of the line right after a file's closing frontmatter `---`, or 0
 * if the file doesn't start with frontmatter (or the frontmatter has no
 * closing delimiter, which isn't valid frontmatter to begin with).
 */
function getFrontmatterEnd(lines: string[]) {
  if (lines[0]?.trim() !== "---") {
    return 0;
  }

  const closingIndex = lines
    .slice(1)
    .findIndex((line) => line.trim() === "---");

  return closingIndex === -1 ? 0 : closingIndex + 2;
}

function findHeadingInLine(line: string) {
  const headingMatch = line.match(headingRegExp);

  if (!headingMatch) {
    return undefined;
  }

  const [, tokens] = headingMatch;

  return { level: tokens.length };
}

function findHeading(text: string, headingText: string) {
  const lines = text.split("\n");

  const result: {
    start: number | undefined;
    length: number;
    level: number;
  } = {
    start: undefined,
    length: 0,
    level: 0,
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = findHeadingInLine(line);
    const insideHeading = result.start !== undefined;

    if (insideHeading) {
      if (heading && heading.level <= result.level) {
        return result;
      }

      result.length++;
    } else {
      if (heading && line.includes(headingText)) {
        result.start = i;
        result.level = heading.level;
        result.length = 1;
      }
    }
  }

  if (result.start === undefined) {
    return undefined;
  }

  return result;
}

export function createCodeBlock(props: {
  language: "yaml" | "yml";
  text: string;
}) {
  return codeFence + props.language + "\n" + props.text + codeFence;
}

export interface Node {
  text: string;
  symbol: string;
  children?: Node[];
  status?: string;
}

export function getIndentationForListParagraph() {
  return " ".repeat(indentBeforeListParagraph);
}

export function getFirstLineAsMarkdown(listItemEntry: Node) {
  const firstLine = listItemEntry.text.split("\n")[0];

  isNotVoid(firstLine);

  return `${createMarkdownListTokens(listItemEntry)} ${firstLine}`;
}

export function createMarkdownListTokens(listItem: ListItemTokens) {
  if (listItem.status === undefined && listItem.task === undefined) {
    return listItem.symbol;
  }

  return `${listItem.symbol} ${checkbox(listItem.status || listItem.task || " ")}`;
}
