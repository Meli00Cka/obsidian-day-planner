<script lang="ts">
  import { fromStore } from "svelte/store";

  import { getDateRangeContext } from "../../../context/date-range-context";
  import { getObsidianContext } from "../../../context/obsidian-context";
  import { selectRecurringShadowsForRange } from "../../../redux/index/index-selectors";
  import type { TimeBlock } from "../../../time-block-types";
  import RecurringShadowBlock from "../recurring-shadow-block.svelte";
  import UnscheduledTimeBlock from "../unscheduled-time-block.svelte";

  import { getColumnIndex, getSpan } from "./multi-day-row-layout";

  const { editContext, useSelector } = getObsidianContext();
  const getDisplayedAllDayTasksForMultiDayRow = fromStore(
    editContext.getDisplayedAllDayTasksForMultiDayRow,
  );

  const dateRange = fromStore(getDateRangeContext());
  const firstDayInRange = $derived(dateRange.current[0]);
  const lastDayInRange = $derived(
    dateRange.current[dateRange.current.length - 1],
  );

  const displayedAllDayTasks = $derived(
    getDisplayedAllDayTasksForMultiDayRow.current({
      start: firstDayInRange,
      end: lastDayInRange,
    }),
  );

  const recurringShadows = useSelector((state) =>
    selectRecurringShadowsForRange(state, {
      start: firstDayInRange,
      end: lastDayInRange,
    }).filter((shadow) => shadow.isAllDayEvent),
  );
</script>

<div style:--column-count={dateRange.current.length} class="multi-day-row">
  {#each displayedAllDayTasks as task (task.id)}
    <div
      style:grid-column="{getColumnIndex(task, dateRange.current)} / span {getSpan(
        task,
      )}"
      class="multi-day-row-cell"
    >
      <UnscheduledTimeBlock {task} />
    </div>
  {/each}

  {#each recurringShadows.current as shadow (shadow.id)}
    <div
      style:grid-column="{getColumnIndex(
        shadow as unknown as TimeBlock,
        dateRange.current,
      )} / span {getSpan(shadow as unknown as TimeBlock)}"
      class="multi-day-row-cell"
    >
      <RecurringShadowBlock {shadow} />
    </div>
  {/each}
</div>

<style>
  .multi-day-row {
    position: relative;

    display: grid;
    grid-auto-flow: column;
    grid-template-columns: repeat(
      var(--column-count),
      minmax(var(--cell-flex-basis), 1fr)
    );
    flex: 1 0 0;
    align-self: flex-start;
  }

  .multi-day-row-cell {
    /* Prevents non-wrapping shadow text (white-space: nowrap +
       ellipsis, in recurring-shadow-block.svelte) from forcing this
       grid item wider than its assigned column span. */
    min-width: 0;
  }
</style>
