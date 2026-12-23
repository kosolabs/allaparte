<script lang="ts">
  import type { Piece } from "#lib/library.js";
  import { keySignature } from "#lib/opening.js";
  import NoteValue from "./note-value.svelte";

  interface Props {
    piece: Piece;
    /** What else to say about it, last. */
    also?: string;
  }

  /** The line under a piece's title in a list. */
  const { piece, also }: Props = $props();

  const opening = $derived(piece.opening ?? {});
  const facts = $derived(
    [
      piece.composer,
      opening.tempo && tempo,
      opening.time && `${opening.time.count}/${opening.time.unit}`,
      opening.fifths !== undefined && keySignature(opening.fifths),
      also,
    ].filter((fact) => !!fact),
  );
</script>

{#snippet tempo()}
  {#if opening.tempo}
    <span class="whitespace-nowrap"
      ><NoteValue value={opening.tempo.value} /> = {Math.round(
        opening.tempo.bpm,
      )}</span
    >
  {/if}
{/snippet}

{#each facts as fact, index (index)}
  {index
    ? " · "
    : ""}{#if typeof fact === "string"}{fact}{:else if fact}{@render fact()}{/if}
{/each}
