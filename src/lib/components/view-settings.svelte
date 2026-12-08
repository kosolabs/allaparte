<script lang="ts">
  import {
    SPACING,
    STAFF_SIZE,
    type PieceOnly,
    type Range,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import {
    Button,
    Popover,
    Slider,
    Switch,
    ToggleButton,
    ToggleGroup,
  } from "kosui";
  import { Pin, SlidersHorizontal } from "@lucide/svelte";
  import ChordSymbolSettings from "./chord-symbol-settings.svelte";

  interface Props {
    settings: ViewSettings;
    pieceOnly?: PieceOnly;
    /** The other musicians whose ink is shown, and its color. */
    inkColors?: { id: string; name: string; color: string }[];
  }

  let { settings = $bindable(), pieceOnly, inkColors = [] }: Props = $props();

  let open = $state(false);
  let anchorEl = $state<HTMLElement>();

  const sliderProps = ({ min, max, step, default: base }: Range) => ({
    min,
    max,
    step,
    format: (value: number) => `${Math.round((value / base) * 100)}%`,
  });
</script>

{#snippet pinFor(key: keyof ViewSettings, label: string)}
  {#if pieceOnly}
    {@const pinned = pieceOnly.has(key)}
    <Button
      icon={Pin}
      size="xs"
      variant={pinned ? "tonal" : "plain"}
      tooltip="This piece only"
      aria-label="{label}: this piece only"
      aria-pressed={pinned}
      class={pinned ? undefined : "opacity-40"}
      onclick={() => pieceOnly.set(key, !pinned)}
    />
  {/if}
{/snippet}

{#snippet slider(
  key: "staffSize" | "noteSpacing" | "staffSpacing",
  label: string,
  range: Range,
)}
  <div class="flex flex-col gap-2 text-sm">
    <div class="flex items-center justify-between gap-2">
      {label}
      {@render pinFor(key, label)}
    </div>
    <Slider
      bind:value={settings[key]}
      aria-label={label}
      {...sliderProps(range)}
    />
  </div>
{/snippet}

{#snippet toggle(
  key: "fillPages" | "zoomLocked" | "everyonesInk",
  label: string,
)}
  <div class="flex items-center gap-2 text-sm">
    <label class="flex flex-1 items-center justify-between gap-2">
      {label}
      <Switch bind:checked={settings[key]} />
    </label>
    {@render pinFor(key, label)}
  </div>
{/snippet}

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
  {@render slider("staffSize", "Staff size", STAFF_SIZE)}
  {@render slider("noteSpacing", "Note spacing", SPACING)}
  {@render slider("staffSpacing", "Staff spacing", SPACING)}
  <div class="flex flex-col gap-2 text-sm">
    <div class="flex items-center justify-between gap-2">
      Layout
      {@render pinFor("mode", "Layout")}
    </div>
    <ToggleGroup bind:value={settings.mode} aria-label="Layout">
      <ToggleButton value="pages">Pages</ToggleButton>
      <ToggleButton value="halves">Half pages</ToggleButton>
      <ToggleButton value="scroll">Scroll</ToggleButton>
    </ToggleGroup>
  </div>
  {#if settings.mode !== "scroll"}
    {@render toggle("fillPages", "Fill each page")}
  {/if}
  {@render toggle("zoomLocked", "Lock zoom")}
  {@render toggle("everyonesInk", "Everyone's ink")}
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
  <ChordSymbolSettings bind:style={settings.chordSymbols}>
    {#snippet pin()}
      {@render pinFor("chordSymbols", "Chord symbols")}
    {/snippet}
  </ChordSymbolSettings>
</Popover>
