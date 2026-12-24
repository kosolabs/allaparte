<script lang="ts">
  import type { Ink } from "#lib/ink.svelte.js";
  import { Button, ButtonGroup, ToggleButton, type Orientation } from "kosui";
  import { Eraser, PenLine, Redo2, Trash2, Type, Undo2 } from "@lucide/svelte";

  interface Props {
    ink: Ink;
    /** Whether this device has an Apple Pencil, which the pen and eraser need. */
    pencilUsed: boolean;
    orientation: Orientation;
  }

  const { ink, pencilUsed, orientation }: Props = $props();
</script>

<ButtonGroup
  variant="tonal"
  bind:value={ink.tool}
  {orientation}
  aria-label="Tool"
>
  <ToggleButton value="pen" aria-label="Pen" disabled={!pencilUsed}>
    <PenLine size={18} />
  </ToggleButton>
  <ToggleButton value="text" aria-label="Text">
    <Type size={18} />
  </ToggleButton>
  <ToggleButton value="eraser" aria-label="Eraser" disabled={!pencilUsed}>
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
