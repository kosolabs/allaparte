<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import type { Snippet } from "svelte";

  interface Props {
    shown?: boolean;
    /** Its height, measured even while hidden: pages keep it clear. */
    height?: number;
    leading: Snippet;
    /** What sits in the middle, gone while the toolbar hides. */
    center: Snippet;
    trailing: Snippet;
  }

  let {
    shown = true,
    height = $bindable(0),
    leading,
    center,
    trailing,
  }: Props = $props();
</script>

<div
  class="ps-[calc(env(safe-area-inset-left)+0.5rem)] pe-[calc(env(safe-area-inset-right)+0.5rem)] pt-[calc(env(safe-area-inset-top)+0.5rem)]"
  bind:clientHeight={height}
>
  <div
    role="toolbar"
    aria-label="Piece"
    class={[
      "grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2",
      !shown && "invisible",
    ]}
  >
    <div class={[CONTROL_GROUP, "justify-self-start px-1"]}>
      {@render leading()}
    </div>
    <!-- Unmounted, so that a pedal's page turn closes what it opened -->
    {#if shown}{@render center()}{/if}
    <div class={[CONTROL_GROUP, "col-start-3 justify-self-end px-1"]}>
      {@render trailing()}
    </div>
  </div>
</div>
