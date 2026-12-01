<script lang="ts">
  import { STAFF_SIZE, type ViewMode } from "#lib/view-settings.js";
  import { Button, Popover, Slider, ToggleButton, ToggleGroup } from "kosui";
  import { SlidersHorizontal } from "@lucide/svelte";

  interface Props {
    staffSize: number;
    mode: ViewMode;
  }

  let { staffSize = $bindable(), mode = $bindable() }: Props = $props();

  let open = $state(false);
  let anchorEl = $state<HTMLElement>();
  // Each change lays out the whole score again, so the score follows the
  // slider only when it is released.
  let draft = $derived(staffSize);

  const percent = (size: number) =>
    `${Math.round((size / STAFF_SIZE.default) * 100)}%`;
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
  class="flex w-72 flex-col gap-4 rounded-md bg-m3-surface-container p-4 text-m3-on-surface shadow-md shadow-m3-shadow/20"
>
  <label class="flex flex-col gap-2 text-sm">
    Staff size
    <Slider
      bind:value={draft}
      min={STAFF_SIZE.min}
      max={STAFF_SIZE.max}
      step={STAFF_SIZE.step}
      format={percent}
      onchange={() => (staffSize = draft)}
    />
  </label>
  <ToggleGroup bind:value={mode} aria-label="Layout">
    <ToggleButton value="pages">Pages</ToggleButton>
    <ToggleButton value="halves">Half pages</ToggleButton>
    <ToggleButton value="scroll">Scroll</ToggleButton>
  </ToggleGroup>
</Popover>
