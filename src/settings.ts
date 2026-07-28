import { defaultDayFormat } from "./constants";

export interface IcalConfig {
  name: string;
  email?: string;
  url: string;
  color: string;
}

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
   * Template for a brand-new task's text (everything after the checkbox).
   * Supports 3 placeholders: {task}, {time} (HH:mm - HH:mm), and {date}
   * (YYYY-MM-DD). Must include {date} or the task won't have a scheduled
   * date and will be invisible to the calendar.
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
