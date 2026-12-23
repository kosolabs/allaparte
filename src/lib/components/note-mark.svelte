<script lang="ts">
  import type { Piece } from "#lib/library.js";
  import { StickyNote } from "@lucide/svelte";

  /** Marks a piece that has a note. */
  const { piece }: { piece: Piece | undefined } = $props();
</script>

{#if piece?.hasNote}
  <StickyNote
    class="size-5 text-m3-primary"
    role="img"
    aria-label="Has a note"
  />
{/if}
