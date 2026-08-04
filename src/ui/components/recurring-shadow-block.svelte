<script lang="ts">
  import type { RecurringShadow } from "../../redux/index/index-selectors";
  import type { TimeBlock } from "../../time-block-types";
  import { toRenderableMarkdown } from "../../util/time-block-utils";

  import TimeBlockBase from "./time-block-base.svelte";

  const { shadow }: { shadow: RecurringShadow } = $props();

  const { listItem } = $derived(toRenderableMarkdown(shadow));
</script>

<div class="recurring-shadow">
  <TimeBlockBase task={shadow as unknown as TimeBlock}>
    <div class="recurring-shadow-text">{listItem}</div>
  </TimeBlockBase>
</div>

<style>
  /* Dimmed and desaturated so a shadow reads as "not real yet" at a
     glance, without needing to inspect it closely. */
  .recurring-shadow {
    opacity: 0.55;
    filter: grayscale(40%);
  }

  .recurring-shadow-text {
    overflow: hidden;

    padding: var(--time-block-content-padding);

    font-family: var(--planner-time-block-font-family, var(--font-interface));
    font-size: var(--planner-time-block-font-size, var(--font-ui-small));
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
