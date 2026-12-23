<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { lastPlace } from "#lib/last-place.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { untrack } from "svelte";
  import EnsemblesSheet from "./ensembles-sheet.svelte";
  import LibraryButton from "./library-button.svelte";
  import LibraryPanel from "./library-panel.svelte";
  import SearchButton from "./search-button.svelte";

  const { id: ensemble, library } = getEnsembleSession();

  const place = untrack(() => lastPlace(ensemble));
  const entry = place?.setlist && library.setlists.entry(place.setlist);
  const piece = place?.pieceId ? library.piece(place.pieceId) : undefined;
  const returning = entry !== undefined || piece !== undefined;
  let browsing = $state(!returning);

  if (returning) {
    goto(
      entry
        ? resolve("/e/[ensemble]/setlists/[setlist]/[entry]", {
            ensemble,
            setlist: place!.setlist!.setlistId,
            entry: entry.id,
          })
        : resolve("/e/[ensemble]/[piece]", { ensemble, piece: piece!.id }),
      { replaceState: true, state: page.state },
    );
  }
</script>

{#if !returning}
  <div
    class="flex justify-between ps-[calc(env(safe-area-inset-left)+0.5rem)] pe-[calc(env(safe-area-inset-right)+0.5rem)] pt-[calc(env(safe-area-inset-top)+0.5rem)]"
  >
    <div class={[CONTROL_GROUP, "px-1"]}>
      <EnsemblesSheet />
      <LibraryButton onclick={() => (browsing = true)} />
    </div>
    <div class={[CONTROL_GROUP, "px-1"]}>
      <SearchButton />
    </div>
  </div>
  <LibraryPanel bind:open={browsing} />
{/if}
