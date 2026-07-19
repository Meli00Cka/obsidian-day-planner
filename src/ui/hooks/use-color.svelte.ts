import { currentTimeSignal } from "../../global-store/current-time";
import type { TimeBlock } from "../../time-block-types";
import { getRelationToNow } from "../../util/moment";
import * as t from "../../util/time-block-utils";

export function useStylesForRelationToNow(task: TimeBlock) {
  const relationToNow = $derived.by(() => {
    if (task.isAllDayEvent) {
      return getRelationToNow(
        currentTimeSignal.current,
        task.startTime.clone().startOf("day"),
        task.startTime.clone().endOf("day"),
      );
    }

    if (t.isWithDuration(task)) {
      return getRelationToNow(
        currentTimeSignal.current,
        task.startTime,
        t.getEndTime(task),
      );
    }

    return "present";
  });

  const borderColor = $derived(
    relationToNow === "present" && !task.isAllDayEvent
      ? "var(--color-accent)"
      : "",
  );

  const backgroundColor = $derived(
    relationToNow === "past" ? "var(--background-secondary)" : "",
  );

  return {
    get backgroundColor() {
      return backgroundColor;
    },
    get borderColor() {
      return borderColor;
    },
  };
}
