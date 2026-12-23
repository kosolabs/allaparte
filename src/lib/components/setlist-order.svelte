<script lang="ts">
  import OfflineStatus from "#lib/components/offline-status.svelte";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Setlist } from "#lib/setlists.js";
  import { resolve } from "$app/paths";
  import { List } from "kosui";
  import NoteMark from "./note-mark.svelte";
  import SetlistRow from "./setlist-row.svelte";

  interface Props {
    setlist: Setlist;
    /** The entry on screen, if it was opened from this setlist. */
    currentId?: string;
  }

  const { setlist, currentId }: Props = $props();

  const { id: ensemble, library } = getEnsembleSession();
</script>

<List aria-label={setlist.name}>
  {#each setlist.entries as entry (entry.id)}
    {@const marked = entry.id === currentId}
    <SetlistRow
      {setlist}
      {entry}
      href={resolve("/e/[ensemble]/setlists/[setlist]/[entry]", {
        ensemble,
        setlist: setlist.id,
        entry: entry.id,
      })}
      aria-current={marked ? "page" : undefined}
      class={marked ? "bg-m3-secondary-container" : undefined}
    >
      {#snippet trailing()}
        {#if entry.type === "piece"}
          <NoteMark piece={library.piece(entry.pieceId)} />
          <OfflineStatus pieceId={entry.pieceId} />
        {/if}
      {/snippet}
    </SetlistRow>
  {:else}
    <li class="p-4 text-m3-on-surface-variant">
      No pieces yet. Edit the setlist to add some.
    </li>
  {/each}
</List>
