<script lang="ts">
  import { MoveHorizontal } from "lucide-svelte";

  import { getObsidianContext } from "../../context/obsidian-context";
  import type { EditableTimeBlock } from "../../time-block-types";
  import { createGestures } from "../actions/gestures";
  import { EditMode } from "../hooks/use-edit/types";

  import BlockControlButton from "./block-control-button.svelte";

  export let task: EditableTimeBlock;
  export let fromStart: boolean | undefined = false;

  const {
    editContext: {
      handlers: { handleResizerMouseDown },
    },
  } = getObsidianContext();
</script>

<BlockControlButton
  cursor="grab"
  label={fromStart ? "Change start day" : "Change due day"}
  use={[
    createGestures({
      onpanmove: () =>
        handleResizerMouseDown(
          task,
          fromStart ? EditMode.RESIZE_FROM_TOP : EditMode.RESIZE,
        ),
    }),
  ]}
>
  <MoveHorizontal class="svg-icon" />
</BlockControlButton>
