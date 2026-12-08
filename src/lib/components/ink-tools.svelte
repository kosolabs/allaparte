<script lang="ts">
  import type { Ink } from "#lib/ink.svelte.js";
  import { Button, ToggleButton, ToggleGroup, type Orientation } from "kosui";
  import {
    Eraser,
    Paintbrush,
    Pencil,
    PenLine,
    Redo2,
    Trash2,
    Undo2,
  } from "@lucide/svelte";

  interface Props {
    ink: Ink;
    orientation: Orientation;
  }

  const { ink, orientation }: Props = $props();
</script>

<ToggleGroup bind:value={ink.tool} {orientation} aria-label="Apple Pencil">
  <ToggleButton value="red" aria-label="Red pen">
    <PenLine size={18} class="text-red-600 dark:text-red-400" />
  </ToggleButton>
  <ToggleButton value="pencil" aria-label="Pencil">
    <Pencil size={18} />
  </ToggleButton>
  <ToggleButton value="white" aria-label="White-out">
    <Paintbrush size={18} />
  </ToggleButton>
  <ToggleButton value="eraser" aria-label="Eraser">
    <Eraser size={18} />
  </ToggleButton>
</ToggleGroup>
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
