<script lang="ts">
  import type { PieceOnly, ViewSettings } from "#lib/view-settings.js";
  import { Button, Popover } from "kosui";
  import { SlidersHorizontal } from "@lucide/svelte";
  import ViewSettingsControls from "./view-settings-controls.svelte";

  interface Props {
    settings: ViewSettings;
    pieceOnly?: PieceOnly;
    /** The other musicians whose ink is shown, and its color. */
    inkColors?: { id: string; name: string; color: string }[];
  }

  let { settings = $bindable(), pieceOnly, inkColors }: Props = $props();

  let open = $state(false);
  let anchorEl = $state<HTMLElement>();
</script>

<Button
  bind:el={anchorEl}
  icon={SlidersHorizontal}
  aria-label="View settings"
  aria-expanded={open}
  variant="plain"
  onclick={() => (open = !open)}
/>
<Popover
  bind:open
  {anchorEl}
  placement="bottom-end"
  role="dialog"
  aria-label="View settings"
  class="flex max-h-[calc(100dvh-2rem)] w-72 flex-col gap-4 overflow-y-auto rounded-md bg-m3-surface-container p-4 text-m3-on-surface shadow-md shadow-m3-shadow/20"
>
  <ViewSettingsControls bind:settings {pieceOnly} {inkColors} />
</Popover>
