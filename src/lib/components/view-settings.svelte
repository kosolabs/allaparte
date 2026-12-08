<script lang="ts">
  import {
    SPACING,
    STAFF_SIZE,
    type Range,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import { appearance } from "#lib/theme.svelte.js";
  import {
    Button,
    Popover,
    Slider,
    Switch,
    ToggleButton,
    ToggleGroup,
  } from "kosui";
  import { SlidersHorizontal } from "@lucide/svelte";

  interface Props {
    settings: ViewSettings;
    /** The other musicians whose ink is shown, and its color. */
    inkColors?: { id: string; name: string; color: string }[];
  }

  let { settings = $bindable(), inkColors = [] }: Props = $props();

  let open = $state(false);
  let anchorEl = $state<HTMLElement>();

  const sliderProps = ({ min, max, step, default: base }: Range) => ({
    min,
    max,
    step,
    format: (value: number) => `${Math.round((value / base) * 100)}%`,
  });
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
    <Slider bind:value={settings.staffSize} {...sliderProps(STAFF_SIZE)} />
  </label>
  <label class="flex flex-col gap-2 text-sm">
    Note spacing
    <Slider bind:value={settings.noteSpacing} {...sliderProps(SPACING)} />
  </label>
  <label class="flex flex-col gap-2 text-sm">
    Staff spacing
    <Slider bind:value={settings.staffSpacing} {...sliderProps(SPACING)} />
  </label>
  <ToggleGroup bind:value={settings.mode} aria-label="Layout">
    <ToggleButton value="pages">Pages</ToggleButton>
    <ToggleButton value="halves">Half pages</ToggleButton>
    <ToggleButton value="scroll">Scroll</ToggleButton>
  </ToggleGroup>
  {#if settings.mode !== "scroll"}
    <label class="flex items-center justify-between gap-2 text-sm">
      Fill each page
      <Switch bind:checked={settings.fillPages} />
    </label>
  {/if}
  <ToggleGroup bind:value={appearance.theme} aria-label="Theme">
    <ToggleButton value="light">Light</ToggleButton>
    <ToggleButton value="dark">Dark</ToggleButton>
    <ToggleButton value="system">System</ToggleButton>
  </ToggleGroup>
  <label class="flex items-center justify-between gap-2 text-sm">
    Lock zoom
    <Switch bind:checked={settings.zoomLocked} />
  </label>
  <label class="flex items-center justify-between gap-2 text-sm">
    Everyone's ink
    <Switch bind:checked={settings.everyonesInk} />
  </label>
  {#if settings.everyonesInk}
    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Ink colors">
      {#each inkColors as { id, name, color } (id)}
        <li class="flex items-center gap-1.5">
          <span class="size-3 rounded-full" style:background-color={color}
          ></span>
          {name}
        </li>
      {/each}
    </ul>
  {/if}
</Popover>
