<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { noteTitle, type Entry, type Setlist } from "#lib/setlists.js";
  import { StickyNote } from "@lucide/svelte";
  import { ListItem } from "kosui";
  import type { ComponentProps } from "svelte";

  import PieceFacts from "./piece-facts.svelte";

  interface Props extends Omit<
    ComponentProps<typeof ListItem>,
    "children" | "leading" | "supporting"
  > {
    setlist: Setlist;
    entry: Entry;
  }

  const { setlist, entry, ...rest }: Props = $props();

  const { library } = getEnsembleSession();

  const piece = $derived(
    entry.type === "piece" ? library.piece(entry.pieceId) : undefined,
  );
  // Pieces are numbered in playing order; notes aren't.
  const number = $derived(
    setlist.entries
      .filter(({ type }) => type === "piece")
      .findIndex(({ id }) => id === entry.id) + 1,
  );
</script>

{#snippet facts()}
  {#if piece}<PieceFacts {piece} />{/if}
{/snippet}

<ListItem {...rest} supporting={piece && facts}>
  {#snippet leading()}
    <span class="flex w-6 justify-end text-sm">
      {#if entry.type === "piece"}
        {number}
      {:else}
        <StickyNote class="text-m3-primary" size={20} aria-label="Note" />
      {/if}
    </span>
  {/snippet}
  {#if entry.type === "piece"}
    {piece?.title}
  {:else}
    <span class="text-m3-primary">{noteTitle(entry.note)}</span>
  {/if}
</ListItem>
