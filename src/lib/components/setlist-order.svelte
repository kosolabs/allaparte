<script lang="ts">
  import OfflineStatus from "#lib/components/offline-status.svelte";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Setlist } from "#lib/setlists.js";
  import { resolve } from "$app/paths";
  import { List, ListItem } from "kosui";
  import { SET_BREAK } from "./set-break.js";

  interface Props {
    setlist: Setlist;
    /** The piece on screen, if it was opened from this setlist. */
    currentId?: string;
  }

  const { setlist, currentId }: Props = $props();

  const { id: ensemble, library } = getEnsembleSession();

  // Pieces are numbered in playing order; breaks aren't.
  const numbers = $derived.by(() => {
    let count = 0;
    return new Map(
      setlist.entries
        .filter((entry) => entry.type === "piece")
        .map((entry) => [entry.id, ++count]),
    );
  });
</script>

<List aria-label={setlist.name}>
  {#each setlist.entries as entry (entry.id)}
    {#if entry.type === "piece"}
      {@const marked = entry.pieceId === currentId}
      <ListItem
        href={resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
          ensemble,
          setlist: setlist.id,
          piece: entry.pieceId,
        })}
        supporting={entry.note}
        aria-current={marked ? "page" : undefined}
        class={marked ? "bg-m3-secondary-container" : undefined}
      >
        {#snippet leading()}
          <span class="w-6 text-right text-sm">
            {numbers.get(entry.id)}
          </span>
        {/snippet}
        {library.piece(entry.pieceId)?.title}
        {#snippet trailing()}
          <OfflineStatus pieceId={entry.pieceId} />
        {/snippet}
      </ListItem>
    {:else}
      <li class={["px-4 pt-4 pb-1", SET_BREAK]}>
        {entry.note || "Set break"}
      </li>
    {/if}
  {:else}
    <li class="p-4 text-m3-on-surface-variant">
      No pieces yet. Edit the setlist to add some.
    </li>
  {/each}
</List>
