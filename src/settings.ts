import { defaultDayFormat } from "./constants";

export interface IcalConfig {
  name: string;
  email?: string;
  url: string;
  color: string;
}

export const newTaskDestinations = ["inbox", "dailyNote"] as const;

export const firstDaysOfWeek = [
  "monday",
  "sunday",
  "saturday",
  "friday",
] as const;

export type TimelineColumnType = "timeTracker" | "planner";
export type TimelineColumns = Record<TimelineColumnType, boolean>;

export interface DayPlannerSettings {
  progressIndicator: "mini-timeline" | "pie" | "bar" | "none";
  showTaskNotification: boolean;
  zoomLevel: number;
  startHour: number;
  timelineDateFormat: string;
  centerNeedle: boolean;
  plannerHeading: string;
  plannerHeadingLevel: number;
  timestampFormat: string;
  hourFormat: string;
  extendDurationUntilNext: boolean;
  defaultDurationMinutes: number;
  minimalDurationMinutes: number;
  showUncheduledTasks: boolean;
  showTimelineInSidebar: boolean;
  showNow: boolean;
  showNext: boolean;
  snapStepMinutes: number;
  showCompletedTasks: boolean;
  showSubtasksInTaskBlocks: boolean;
  icals: Array<IcalConfig>;
  taskStatusOnCreation: string;
  /**
   * Vault-relative path of the Inbox note new tasks are written to when
   * `newTaskDestination` is "inbox". Can be any path, including in a
   * subfolder (e.g. "Tasks/Inbox.md") — missing parent folders are created
   * automatically. Defaults to "Inbox.md" at the vault root.
   */
  inboxPath: string;
  /**
   * Where a brand-new task is written. "inbox" (default): the note at
   * `inboxPath`, at the top. "dailyNote": the daily note for the task's
   * day, under `plannerHeading` — same as an existing daily-note task
   * moved to another day.
   */
  newTaskDestination: (typeof newTaskDestinations)[number];
  /**
   * Template for a brand-new task's text (everything after the checkbox).
   * Supports 3 placeholders: {task}, {time} (HH:mm - HH:mm), and {date}
   * (YYYY-MM-DD). Must include {date} or the task won't have a scheduled
   * date and will be invisible to the calendar. Only used when
   * `newTaskDestination` is "inbox" — a daily-note task's day already
   * comes from the note itself, so it doesn't need a repeated date.
   */
  newTaskFormat: string;
  sortTasksInPlanAfterEdit: boolean;
  firstDayOfWeek: (typeof firstDaysOfWeek)[number];
  multiDayRange: "full-week" | "work-week" | "3-days";
  timelineColumns: TimelineColumns;
}

export const defaultSettings: DayPlannerSettings = {
  snapStepMinutes: 10,
  progressIndicator: "mini-timeline",
  showTaskNotification: false,
  zoomLevel: 2,
  startHour: 6,
  timelineDateFormat: defaultDayFormat,
  centerNeedle: false,
  plannerHeading: "Day planner",
  plannerHeadingLevel: 1,
  timestampFormat: "HH:mm",
  hourFormat: "H",
  extendDurationUntilNext: false,
  defaultDurationMinutes: 30,
  minimalDurationMinutes: 10,
  showUncheduledTasks: true,
  showNow: true,
  showNext: true,
  showCompletedTasks: true,
  showSubtasksInTaskBlocks: true,
  icals: [],
  taskStatusOnCreation: " ",
  inboxPath: "Inbox.md",
  newTaskDestination: "inbox",
  newTaskFormat: "{task} ⏰ {time} 📅 {date}",
  sortTasksInPlanAfterEdit: false,
  firstDayOfWeek: "monday",
  multiDayRange: "3-days",
  showTimelineInSidebar: true,
  timelineColumns: { planner: true, timeTracker: false },
};

export const defaultSettingsForTests = {
  ...defaultSettings,
  startHour: 0,
  zoomLevel: 1,
};
