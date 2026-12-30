<script lang="ts">
  import {
    SPACING,
    SPLITS,
    STAFF_SIZE,
    type PieceOnly,
    type Range,
    type Split,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import { Button, ButtonGroup, Slider, Switch, ToggleButton } from "kosui";
  import { Pin } from "@lucide/svelte";

  interface Props {
    settings: ViewSettings;
    pieceOnly?: PieceOnly;
    /** The other musicians whose ink is shown, and its color. */
    inkColors?: { id: string; name: string; color: string }[];
  }

  let { settings = $bindable(), pieceOnly, inkColors = [] }: Props = $props();

  const SPLIT_LABELS: Record<Split, string> = {
    auto: "Automatic",
    beside: "Side by side",
    stacked: "Stacked",
  };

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

{@render slider("staffSize", "Staff size", STAFF_SIZE)}
{@render slider("noteSpacing", "Note spacing", SPACING)}
{@render slider("staffSpacing", "Staff spacing", SPACING)}
<div class="flex flex-col gap-2 text-sm">
  <div class="flex items-center justify-between gap-2">
    Layout
    {@render pinFor("mode", "Layout")}
  </div>
  <ButtonGroup bind:value={settings.mode} aria-label="Layout" class="w-full">
    <ToggleButton value="pages" class="flex-1 px-1">Pages</ToggleButton>
    <ToggleButton value="halves" class="flex-1 px-1">Halves</ToggleButton>
    <ToggleButton value="scroll" class="flex-1 px-1">Scroll</ToggleButton>
  </ButtonGroup>
</div>
{#if settings.mode === "halves"}
  <div class="flex flex-col gap-2 text-sm">
    <div class="flex items-center justify-between gap-2">
      Arrangement
      {@render pinFor("split", "Arrangement")}
    </div>
    <ButtonGroup
      bind:value={settings.split}
      aria-label="Arrangement"
      class="w-full"
    >
      {#each SPLITS as split (split)}
        <ToggleButton value={split} class="flex-1 px-1">
          {SPLIT_LABELS[split]}
        </ToggleButton>
      {/each}
    </ButtonGroup>
  </div>
{/if}
{#if settings.mode !== "scroll"}
  {@render toggle("fillPages", "Fill each page")}
{/if}
{@render toggle("zoomLocked", "Lock zoom")}
{@render toggle("everyonesInk", "Everyone's ink")}
{#if settings.everyonesInk}
  <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Ink colors">
    {#each inkColors as { id, name, color } (id)}
      <li class="flex items-center gap-1.5">
        <span class="size-3 rounded-full" style:background-color={color}></span>
        {name}
      </li>
    {/each}
  </ul>
{/if}
