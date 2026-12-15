<script lang="ts">
  import type { Ink } from "#lib/ink.svelte.js";
  import { Button, ButtonGroup, ToggleButton, type Orientation } from "kosui";
  import { Eraser, PenLine, Redo2, Trash2, Undo2 } from "@lucide/svelte";

  interface Props {
    ink: Ink;
    orientation: Orientation;
  }

  const { ink, orientation }: Props = $props();
</script>

<ButtonGroup
  variant="tonal"
  bind:value={ink.tool}
  {orientation}
  aria-label="Apple Pencil"
>
  <ToggleButton value="pen" aria-label="Pen">
    <PenLine size={18} />
  </ToggleButton>
  <ToggleButton value="eraser" aria-label="Eraser">
    <Eraser size={18} />
  </ToggleButton>
</ButtonGroup>
<Button
  icon={Undo2}
  aria-label="Undo"
  variant="plain"
  disabled={!ink.canUndo}
  onclick={() => ink.undo()}
/>
<Button
  icon={Redo2}
  aria-label="Redo"
  variant="plain"
  disabled={!ink.canRedo}
  onclick={() => ink.redo()}
/>
<Button
  icon={Trash2}
  aria-label="Clear my ink"
  variant="plain"
  disabled={ink.groups.length === 0}
  onclick={() => ink.clear()}
/>
