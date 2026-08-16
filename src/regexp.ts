const ulToken = `[-*+]`;
const olToken = `\\d+[.)]`;
const listToken = `(${ulToken}|${olToken})`;
const listTokenWithSpaces = `^\\s*${listToken}\\s+`;

const checkbox = `\\s*\\[(?<completion>[^\\]])]\\s+`;

const hours12h = "[0-1]?\\d";
const hours24h = "[0-2]?\\d";
const minutes = "[0-5]\\d";
const hourMinuteSeparator = "[:.]";
const ampm = "\\s?[apAP][mM](?!\\w)";

const time12h = `(${hours12h})(?:${hourMinuteSeparator}?(${minutes}))(${ampm})`;
const time24h = `(${hours24h})(?:${hourMinuteSeparator}(${minutes}))`;
const time = `(?:${time12h}|${time24h})`;

const timeRangeSeparator = `\\s?-\\s?`;
const timeRange = `(?<start>${time})(?:${timeRangeSeparator}(?<end>${time}))?`;

export const timeRegExp = new RegExp(time);

export const timeRangeRegExp = new RegExp(timeRange, "im");
export const timeRangeAtStartOfLineRegExp = new RegExp(`^${timeRange}`, "im");

const datePattern = "\\d{4}-\\d{2}-\\d{2}";

export const listTokenWithSpacesRegExp = new RegExp(listTokenWithSpaces);
export const checkboxRegExp = new RegExp(checkbox);

export const headingRegExp = /^(#+)\s/;
export const obsidianBlockIdRegExp = /\s\^[a-z1-9-]+$/i;
export const listItemRegExp = new RegExp(
  "^[\\s>]*(?<symbol>\\d+\\.|\\d+\\)|\\*|-|\\+)\\s*(?:\\[(?<task>.)\\])?\\s*(?<text>.*)$",
  "mu",
);

export const scheduledPropRegExp = new RegExp(
  `(\\[scheduled\\s*::\\s*)(?<date>${datePattern})(])`,
);

export const keylessScheduledPropRegExp = new RegExp(
  `(\\(scheduled\\s*::\\s*)(?<date>${datePattern})(\\))`,
);

// `hourglass` is the original marker this fork used for a task's scheduled
// date. `calendarEmoji` is treated as an exact synonym for it — either one
// written in a task means the same thing: "this task happens on this date".
export const hourglass = "⏳";
export const calendarEmoji = "📅";
const scheduledEmoji = `(?:${hourglass}|${calendarEmoji})`;

// A task's optional start date, used for multi-day tasks. Parsed and
// stripped from the calendar display like the other markers below, but not
// yet used to render anything — see Phase 6, Iteration 4.
export const airplaneEmoji = "🛫";

export const alarmEmoji = "⏰";

export const shortScheduledPropRegExp = new RegExp(
  `(${scheduledEmoji}\\s*)(?<date>${datePattern})`,
);

export const startPropRegExp = new RegExp(
  `(${airplaneEmoji}\\s*)(?<date>${datePattern})`,
);

// The Tasks plugin's recurrence marker. Only the marker itself is a fixed
// symbol — everything after it is a free-text rule ("every week", "every
// 2 months when done", ...), parsed separately in `util/recurrence.ts`.
export const recurrenceEmoji = "🔁";

// Captures the free-text rule after 🔁, stopping at the next recognized
// marker (so "🔁 every week 📅 2026-01-05" doesn't swallow the date) or the
// end of the line.
export const recurrenceRuleRegExp = new RegExp(
  `${recurrenceEmoji}\\s*(?<rule>.+?)(?=\\s*(?:${alarmEmoji}|${scheduledEmoji}|${airplaneEmoji})|$)`,
);

export const scheduledPropRegExps = [
  scheduledPropRegExp,
  keylessScheduledPropRegExp,
  shortScheduledPropRegExp,
];

// Same shape as `timeRange` above, but also swallows a leading alarm emoji
// when there is one, so display code can strip marker + value as one unit
// instead of leaving a bare "⏰" behind.
export const timeRangeWithOptionalAlarmRegExp = new RegExp(
  `(?:${alarmEmoji}\\s*)?${timeRange}`,
  "im",
);

export const propRegexp = /\[([^\]]+)::([^\]]+)]/g;

export const dashOrNumberWithMultipleSpaces = /(-|\d+[.)])\s+/g;
export const escapedSquareBracket = /\\\[/g;
export const escapedUnderscore = /\\_/g;

// A cluster of glued-together reminder offsets right after a time range —
// e.g. " -5m+1h" or " O-5m+10m". The leading whitespace is required (it's
// what separates the cluster from the time range itself), but there must
// be no whitespace *within* the cluster. Group 1 = the single leading o/O
// exclusivity flag, if present. Group 2 = the offset tokens themselves.
// "mo" (months) is checked before "m" (minutes) in the token pattern so
// "5mo" isn't misread as "5m" followed by a stray "o".
const reminderOffsetToken = "[+-]\\d+(?:mo|m|h|d|y)";

export const reminderOffsetClusterRegExp = new RegExp(
  `^\\s+([oO])?((?:${reminderOffsetToken})+)`,
);
export const reminderOffsetTokenRegExp = new RegExp(
  "([+-])(\\d+)(mo|m|h|d|y)",
  "g",
);
