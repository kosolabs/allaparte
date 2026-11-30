<script lang="ts">
  import { STAFF_SIZE } from "#lib/staff-size.js";
  import { Button, Popover, Slider } from "kosui";
  import { SlidersHorizontal } from "@lucide/svelte";

  interface Props {
    staffSize: number;
  }

  let { staffSize = $bindable() }: Props = $props();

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
  class="w-64 rounded-md bg-m3-surface-container p-4 text-m3-on-surface shadow-md shadow-m3-shadow/20"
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
</Popover>
