<script lang="ts">
  import { CopyPlus } from "lucide-svelte";

  import { getObsidianContext } from "../../context/obsidian-context";
  import type { RecurringShadow } from "../../redux/index/index-selectors";
  import type { TimeBlock } from "../../time-block-types";
  import { toRenderableMarkdown } from "../../util/time-block-utils";

  import BlockControls from "./block-controls.svelte";
  import ControlButton from "./control-button.svelte";
  import TimeBlockBase from "./time-block-base.svelte";

  const { shadow }: { shadow: RecurringShadow } = $props();

  // Shadows render as plain text (below), not through Obsidian's own
  // markdown renderer — unlike a real task, where the same `- [ ]`
  // prefix becomes an actual clickable checkbox element. Rendered as
  // plain text, that prefix would just show up as literal characters,
  // so it's always stripped here regardless of the shadow's own
  // `status` — a display-only override, the real `shadow` object
  // (status included) still goes to `materializeShadow` unchanged.
  const { listItem } = $derived(
    toRenderableMarkdown({ ...shadow, status: undefined }),
  );

  const { materializeShadow } = getObsidianContext();
</script>

<div class="recurring-shadow">
  <TimeBlockBase task={shadow as unknown as TimeBlock}>
    <div class="recurring-shadow-text">{listItem}</div>

    {#snippet blockEndDecoration()}
      <BlockControls>
        <ControlButton
          label="Make an instance"
          onclick={() => materializeShadow(shadow)}
        >
          {#snippet icon()}
            <CopyPlus class="svg-icon" />
          {/snippet}
        </ControlButton>
      </BlockControls>
    {/snippet}
  </TimeBlockBase>
</div>

<style>
  /* Dimmed and desaturated so a shadow reads as "not real yet" at a
     glance, without needing to inspect it closely. The "Make an
     instance" button lives in TimeBlockBase's own blockEndDecoration
     slot (same mechanism the clock-in/out buttons use), so it's laid
     out as a normal grid column rather than needing its own absolutely
     positioned wrapper — this component doesn't sit inside anything
     that establishes a new positioning context, which matters for the
     hourly-timeline case where PositionedTimeBlock's own absolute
     placement depends on a *specific* ancestor being the containing
     block. */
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
