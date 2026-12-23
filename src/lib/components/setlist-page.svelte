<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { SetlistPlace } from "#lib/setlists.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { untrack } from "svelte";
  import Piece from "./piece.svelte";
  import SetBreakPage from "./set-break-page.svelte";

  const { place }: { place: SetlistPlace } = $props();

  const { id: ensemble, library } = getEnsembleSession();

  // Kept as it was opened, so that taking a piece out of the setlist doesn't
  // take it off the screen of someone playing it.
  const entry = untrack(() => library.setlists.entry(place));
  if (!entry)
    goto(resolve("/e/[ensemble]", { ensemble }), { replaceState: true });
</script>

{#if entry?.type === "piece"}
  <Piece id={entry.pieceId} {place} />
{:else if entry}
  <SetBreakPage {place} />
{/if}
