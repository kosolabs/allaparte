<script lang="ts">
  import type { Json } from "#lib/json.js";
  import { FULL_SCORE, showParts } from "#lib/parts-shown.js";
  import { toReaderPresentation } from "#lib/reader-presentation.js";
  import { ScoreLayout } from "#lib/score-layout.svelte.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import type { ViewSettings } from "#lib/view-settings.js";
  import { Alert, CircularProgress } from "kosui";
  import ScoreRegion from "./score-region.svelte";

  interface Props {
    mnx: Json;
    settings: ViewSettings;
    class?: string;
  }

  const { mnx, settings, class: className }: Props = $props();

  // A piece's pages are as tall as the screen, so the preview's are too,
  // scrolling when there's less room.
  let height = $state(0);
  let content = $state<DOMRectReadOnly>();

  const width = $derived(Math.floor(content?.width ?? 0));
  const reader = $derived(
    showParts(toReaderPresentation(mnx, settings.chordSymbols), FULL_SCORE),
  );
  const score = new ScoreLayout(() => ({
    mnx: reader,
    settings,
    width,
    height,
    controlsHeight: 0,
  }));
  const colors = $derived(palette(appearance.dark));
</script>

<svelte:window bind:innerHeight={height} />

<div
  class={[
    className,
    "overflow-y-auto",
    settings.mode === "halves" && "divide-y divide-m3-outline-variant",
  ]}
  style:background-color={colors.page}
  bind:contentRect={content}
>
  {#if score.engine && score.layout}
    {#each score.regions(0) as { page, region } (`${page}:${region.y}`)}
      <ScoreRegion
        engine={score.engine}
        layout={score.layout}
        {page}
        {region}
        palette={colors}
      />
    {/each}
  {:else if score.error}
    <Alert color="error">{score.error}</Alert>
  {:else}
    <CircularProgress class="m-auto" aria-label="Loading" />
  {/if}
</div>
