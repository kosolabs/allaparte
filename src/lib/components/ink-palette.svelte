<script lang="ts">
  import type { Ink } from "#lib/ink.svelte.js";
  import {
    FLOATING_TOOLBAR_SNAPS,
    FloatingToolbar,
    type FloatingToolbarPlace,
  } from "kosui";
  import InkTools from "./ink-tools.svelte";

  interface Props {
    ink: Ink;
  }

  const { ink }: Props = $props();

  const PLACE_KEY = "allaparte.inkPalette";
  // Along the top it would cover the piece's bar.
  const SNAPS = FLOATING_TOOLBAR_SNAPS.filter(({ y }) => y > 0);

  let place = $state<FloatingToolbarPlace>(
    JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") ?? { x: 0.5, y: 1 },
  );

  function moved(to: FloatingToolbarPlace) {
    place = to;
    localStorage.setItem(PLACE_KEY, JSON.stringify(to));
  }
</script>

<FloatingToolbar
  aria-label="Ink"
  orientation="auto"
  snaps={SNAPS}
  bind:place={() => place, moved}
>
  {#snippet children(orientation)}
    <InkTools {ink} {orientation} />
  {/snippet}
</FloatingToolbar>
