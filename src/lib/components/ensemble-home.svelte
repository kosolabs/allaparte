<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { lastPlace } from "#lib/last-place.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { untrack } from "svelte";
  import EnsemblesSheet from "./ensembles-sheet.svelte";
  import LibraryPanel from "./library-panel.svelte";
  import SearchButton from "./search-button.svelte";
  import TitleButton from "./title-button.svelte";

  const { id: ensemble, name, library } = getEnsembleSession();

  const place = untrack(() => lastPlace(ensemble));
  const returning = place !== undefined && library.piece(place.pieceId);
  let browsing = $state(!returning);

  if (returning) {
    const { pieceId: piece, setlistId: setlist } = place;
    goto(
      setlist
        ? resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
            ensemble,
            setlist,
            piece,
          })
        : resolve("/e/[ensemble]/[piece]", { ensemble, piece }),
      { replaceState: true },
    );
  }
</script>

{#if !returning}
  <div
    class="grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2 ps-[calc(env(safe-area-inset-left)+0.5rem)] pe-[calc(env(safe-area-inset-right)+0.5rem)] pt-[calc(env(safe-area-inset-top)+0.5rem)]"
  >
    <div class="flex"><EnsemblesSheet /></div>
    <div class="flex min-w-0">
      <TitleButton title={name} onclick={() => (browsing = true)} />
    </div>
    <div class={[CONTROL_GROUP, "justify-self-end px-1"]}>
      <SearchButton />
    </div>
  </div>
  <LibraryPanel bind:open={browsing} />
{/if}
