<script lang="ts">
  import { isOnDevice } from "#lib/room.js";
  import { CloudDownload } from "@lucide/svelte";

  /** Marks a piece whose score isn't on the device, so it won't open offline. */
  const { pieceId }: { pieceId: string } = $props();
</script>

{#if !isOnDevice(pieceId)}
  <CloudDownload
    class="size-5 text-m3-on-surface-variant"
    role="img"
    aria-label="Not on this device yet"
  />
{/if}
