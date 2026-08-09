<script lang="ts">
  import type { Moment } from "moment";
  import { get } from "svelte/store";
  import { isNotVoid } from "typed-assert";

  import { getObsidianContext } from "../../context/obsidian-context";
  import { currentTimeSignal, isToday } from "../../global-store/current-time";
  import { getVisibleHours, snap } from "../../global-store/derived-settings";
  import { getHorizontalPlacing } from "../../overlap/horizontal-placing";
  import { computeOverlap } from "../../overlap/overlap";
  import { selectLogEntriesForDay } from "../../redux";
  import { selectRecurringShadowsForRange } from "../../redux/index/index-selectors";
  import type {
    TimeBlock,
    WithDuration,
    WithPlacing,
  } from "../../time-block-types";
  import {
    getPointerOffsetY,
    isTouchEvent,
    offsetYToMinutes,
  } from "../../util/dom";
  import { minutesToMomentOfDay } from "../../util/moment";
  import { getBlockProps, getDayKey } from "../../util/time-block-utils";
  import { createGestures } from "../actions/gestures";

  import Column from "./column.svelte";
  import LocalTimeBlock from "./local-time-block.svelte";
  import Needle from "./needle.svelte";
  import PositionedTimeBlock from "./positioned-time-block.svelte";
  import RecurringShadowBlock from "./recurring-shadow-block.svelte";
  import UnscheduledTimeBlock from "./unscheduled-time-block.svelte";

  const {
    day,
    isUnderCursor = false,
  }: { day: Moment; isUnderCursor?: boolean } = $props();

  const {
    settings,
    editContext: {
      confirmEdit,
      handlers: { handleContainerMouseDown },
      getDisplayedTasksForTimeline,
      editOperation,
    },
    pointerDateTime,
    settingsSignal,
    useSelector,
  } = getObsidianContext();

  const displayedTasksForTimeline = $derived(getDisplayedTasksForTimeline(day));
  const dayKey = $derived(getDayKey(day));

  const recurringShadows = useSelector((state) =>
    selectRecurringShadowsForRange(state, {
      start: day.clone().startOf("day"),
      end: day.clone().endOf("day"),
    }).filter((shadow) => !shadow.isAllDayEvent),
  );

  // A real task's own placing (computed in use-edit-context.ts) only
  // ever accounts for other real tasks — it has no idea a shadow might
  // occupy the same time. Left alone, that means a same-time shadow
  // renders at its default full width right on top of the real task,
  // blocking it from being clicked or dragged. Recomputing placement
  // for both together, as a single overlap group, is what makes them
  // split the row side by side instead. This only affects rendering —
  // shadows never enter `baselineTimeBlocks`, so none of this touches
  // drag/resize behavior for real tasks.
  const combinedOverlap = $derived(
    computeOverlap([
      ...$displayedTasksForTimeline.withTime,
      ...recurringShadows.current,
    ]),
  );

  const logEntriesForDay = useSelector((state) =>
    selectLogEntriesForDay(state, dayKey, currentTimeSignal.current),
  );

  let el: HTMLElement | undefined = $state();

  function updatePointerDateTime(event: MouseEvent | TouchEvent) {
    isNotVoid(el);

    const newOffsetY = snap(getPointerOffsetY(el, event), $settings);
    const minutesSinceMidnight = offsetYToMinutes(
      newOffsetY,
      settingsSignal.current.zoomLevel,
      settingsSignal.current.startHour,
    );
    const dateTime = minutesToMomentOfDay(
      minutesSinceMidnight,
      window.moment(day),
    );
    const previousDateTime = get(pointerDateTime).dateTime;

    if (!dateTime.isSame(previousDateTime, "minute")) {
      pointerDateTime.set({ dateTime, type: "dateTime" });
    }
  }

  function handleContainerPointerDown(event: MouseEvent | TouchEvent) {
    updatePointerDateTime(event);
    handleContainerMouseDown();
  }

  function handleContainerPointerMove(event: MouseEvent | TouchEvent) {
    if (get(editOperation)) {
      updatePointerDateTime(event);
    }
  }

  const timelineGestures = createGestures({
    onlongpress: (event) => {
      if (event.target !== el) {
        return;
      }

      handleContainerPointerDown(event);
    },
    onpanmove: handleContainerPointerMove,
    onpanend: confirmEdit,
    options: { mouseSupport: false },
  });
</script>

{#if $settings.timelineColumns.planner}
  <Column visibleHours={getVisibleHours($settings)}>
    {#if $isToday(day)}
      <Needle autoScrollBlocked={isUnderCursor} />
    {/if}

    <div
      bind:this={el}
      class="tasks absolute-stretch-x"
      onpointerdown={(event) => {
        if (isTouchEvent(event) || event.target !== el) {
          return;
        }

        handleContainerPointerDown(event);
      }}
      onpointermove={handleContainerPointerMove}
      onpointerup={confirmEdit}
      use:timelineGestures
    >
      {#each $displayedTasksForTimeline.withTime as task (task.id)}
        <PositionedTimeBlock
          task={{
            ...task,
            placing: getHorizontalPlacing(combinedOverlap.get(task.id)),
          }}
        >
          <UnscheduledTimeBlock {task}>
            {#snippet bottomDecoration()}
              {getBlockProps(task)}
            {/snippet}
          </UnscheduledTimeBlock>
        </PositionedTimeBlock>
      {/each}

      {#each recurringShadows.current as shadow (shadow.id)}
        <PositionedTimeBlock
          task={{
            ...shadow,
            placing: getHorizontalPlacing(combinedOverlap.get(shadow.id)),
          } as unknown as WithPlacing<WithDuration<TimeBlock>>}
        >
          <RecurringShadowBlock {shadow} />
        </PositionedTimeBlock>
      {/each}
    </div>
  </Column>
{/if}

{#if $settings.timelineColumns.timeTracker}
  <Column visibleHours={getVisibleHours($settings)}>
    {#if $isToday(day)}
      <Needle autoScrollBlocked={isUnderCursor} />
    {/if}

    <div class="tasks absolute-stretch-x">
      {#each logEntriesForDay.current as task (task.id)}
        <PositionedTimeBlock {task}>
          <LocalTimeBlock {task}>
            {#snippet bottomDecoration()}
              {getBlockProps(task)}
            {/snippet}
          </LocalTimeBlock>
        </PositionedTimeBlock>
      {/each}
    </div>
  </Column>
{/if}

<style>
  .tasks {
    top: 0;
    bottom: 0;

    display: flex;
    flex-direction: column;

    margin-inline: var(--size-4-2);
  }

  .tasks :global(.planner-sticky-block-content) {
    position: sticky;
    top: 0;
    max-height: 100%;
  }
</style>
