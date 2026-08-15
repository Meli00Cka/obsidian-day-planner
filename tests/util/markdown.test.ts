import { describe, expect, test } from "vitest";

import { getInboxInsertionLine } from "../../src/util/markdown";

describe("getInboxInsertionLine", () => {
  test("Inserts right before the first existing list item", () => {
    const lines = ["- b", "- a"];

    expect(getInboxInsertionLine(lines)).toBe(0);
  });

  test("Inserts at the top when there's no list yet", () => {
    const lines = ["Some text, no list yet."];

    expect(getInboxInsertionLine(lines)).toBe(0);
  });

  test("Skips past frontmatter to find the first list item", () => {
    const lines = [
      "---",
      "tags:",
      "  - work",
      "  - personal",
      "---",
      "- b",
      "- a",
    ];

    expect(getInboxInsertionLine(lines)).toBe(5);
  });

  test("Skips past frontmatter even when there's no list yet", () => {
    const lines = [
      "---",
      "tags:",
      "  - work",
      "---",
      "Some text, no list yet.",
    ];

    expect(getInboxInsertionLine(lines)).toBe(4);
  });

  test("Skips past a heading between frontmatter and the first list", () => {
    const lines = ["---", "key: value", "---", "", "# Inbox", "", "- b", "- a"];

    expect(getInboxInsertionLine(lines)).toBe(6);
  });

  test("Recognizes asterisk and plus bullets, not just dashes", () => {
    expect(getInboxInsertionLine(["* b", "* a"])).toBe(0);
    expect(getInboxInsertionLine(["+ b", "+ a"])).toBe(0);
  });

  test("Recognizes numbered list items", () => {
    expect(getInboxInsertionLine(["1. b", "2. a"])).toBe(0);
  });

  test("Doesn't treat an unclosed frontmatter block as frontmatter", () => {
    // A single leading '---' with no closing delimiter isn't valid
    // frontmatter — could just as easily be a thematic break. Don't
    // skip anything in that case, rather than guessing.
    const lines = ["---", "- a"];

    expect(getInboxInsertionLine(lines)).toBe(1);
  });
});
